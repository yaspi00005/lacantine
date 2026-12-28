<?php

namespace App\Http\Controllers\Tickets;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\PartnerStatement;
use App\Models\TicketMovement;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Côté restaurant partenaire : scan du QR, confirmation par le PIN de l'agent, débit. */
class MealController extends Controller
{
    private function partnerId(Request $request): int
    {
        $u = $request->user();
        abort_unless($u->role === 'PARTENAIRE' && $u->partner_id, 403, 'Réservé aux restaurants partenaires.');
        return $u->partner_id;
    }

    private function agent(string $token): Agent
    {
        $agent = Agent::where('qr_token', $token)->first();
        abort_unless($agent && $agent->active, 404, 'Carte inconnue ou désactivée.');
        return $agent;
    }

    public function scan(Request $request)
    {
        $this->partnerId($request);
        $agent = $this->agent((string) $request->validate(['token' => 'required|string|max:64'])['token']);
        return ['name' => $agent->name, 'department' => $agent->department, 'balance' => $agent->available(), 'has_pin' => $agent->has_pin, 'locked' => $agent->pin_locked_until?->isFuture() ?? false];
    }

    public function store(Request $request)
    {
        $pid = $this->partnerId($request);
        $data = $request->validate(['token' => 'required|string|max:64', 'quantity' => 'required|integer|min:1|max:10', 'pin' => 'required|digits:4']);

        $result = DB::transaction(function () use ($data, $pid, $request) {
            $agent = Agent::whereKey($this->agent($data['token'])->id)->lockForUpdate()->first(); // évite le double débit
            if ($err = $agent->checkPin($data['pin'])) return ['error' => $err, 'status' => $agent->pin_locked_until?->isFuture() ? 423 : 422];
            $available = $agent->available();
            abort_if($available < $data['quantity'], 422, "Solde insuffisant ($available ticket(s) disponible(s)).");
            $balance = $agent->balance();
            $m = TicketMovement::create(['agent_id' => $agent->id, 'type' => 'MEAL', 'quantity' => -$data['quantity'], 'ticket_value' => Tickets::value(), 'partner_id' => $pid, 'user_id' => $request->user()->id]);
            return ['meal' => $m, 'agent' => $agent->name, 'balance' => $balance - $data['quantity']];
        });
        if (isset($result['error'])) abort($result['status'], $result['error']);
        Audit::log('meal', $result['meal']);
        return response()->json($result, 201);
    }

    /** Repas du partenaire connecté pour un mois. */
    public function index(Request $request)
    {
        $pid = $this->partnerId($request);
        $period = Tickets::period($request->period);
        $meals = Tickets::meals($period, $pid);
        return ['period' => $period, 'totals' => Tickets::totals($meals),
            'statement' => PartnerStatement::where(['partner_id' => $pid, 'period' => $period])->first(),
            'meals' => (clone $meals)->where('type', 'MEAL')->with(['agent:id,first_name,last_name,matricule', 'cancellation:id,meal_id'])->latest('id')->limit(500)->get()];
    }

    /** Annulation d'une erreur de saisie, le jour même, par le restaurant qui l'a enregistrée. */
    public function cancel(Request $request, TicketMovement $meal)
    {
        $pid = $this->partnerId($request);
        abort_unless($meal->type === 'MEAL' && $meal->partner_id === $pid, 404);
        abort_unless($meal->created_at->isToday(), 422, 'Seuls les repas du jour peuvent être annulés.');
        abort_if($meal->cancellation()->exists(), 409, 'Repas déjà annulé.');
        $c = TicketMovement::create(['agent_id' => $meal->agent_id, 'type' => 'CANCEL', 'quantity' => -$meal->quantity, 'ticket_value' => $meal->ticket_value, 'partner_id' => $pid, 'meal_id' => $meal->id, 'user_id' => $request->user()->id, 'note' => 'Annulation par le restaurant']);
        Audit::log('meal_cancel', $c);
        return response()->json($c, 201);
    }

    /** Commandes reçues par le restaurant pour une date. */
    public function orders(Request $request)
    {
        $pid = $this->partnerId($request);
        $date = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $request->date) ? $request->date : today()->toDateString();
        return ['date' => $date, 'orders' => \App\Models\MealOrder::where('partner_id', $pid)->whereDate('for_date', $date)->with('agent:id,first_name,last_name,matricule,department')->orderBy('status')->orderBy('id')->get()];
    }

    /** Commande servie : l'agent l'a confirmée par PIN en commandant, le débit est fait maintenant. */
    public function serve(Request $request, \App\Models\MealOrder $order)
    {
        $pid = $this->partnerId($request);
        abort_unless($order->partner_id === $pid, 404);
        $result = DB::transaction(function () use ($order, $pid, $request) {
            $order = \App\Models\MealOrder::whereKey($order->id)->lockForUpdate()->first();
            abort_unless($order->status === 'PENDING', 409, 'Commande déjà traitée.');
            abort_if($order->for_date->isFuture(), 422, 'Commande prévue pour un autre jour.');
            $agent = Agent::whereKey($order->agent_id)->lockForUpdate()->first();
            abort_if($agent->balance() < $order->quantity, 422, 'Solde insuffisant.');
            $m = TicketMovement::create(['agent_id' => $agent->id, 'type' => 'MEAL', 'quantity' => -$order->quantity, 'ticket_value' => Tickets::value(), 'partner_id' => $pid, 'user_id' => $request->user()->id, 'note' => "Commande n° $order->id"]);
            $order->update(['status' => 'SERVED', 'meal_id' => $m->id]);
            return $m;
        });
        Audit::log('order_served', $result);
        return $order->fresh();
    }

    public function refuse(Request $request, \App\Models\MealOrder $order)
    {
        abort_unless($order->partner_id === $this->partnerId($request) && $order->status === 'PENDING', 404);
        $order->update(['status' => 'CANCELLED']);
        Audit::log('order_cancelled', $order);
        return $order;
    }
}
