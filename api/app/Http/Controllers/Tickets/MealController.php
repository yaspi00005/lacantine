<?php

namespace App\Http\Controllers\Tickets;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\PartnerStatement;
use App\Models\TicketMovement;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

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
        return ['name' => $agent->name, 'department' => $agent->department, 'balance' => $agent->balance(), 'has_pin' => $agent->has_pin, 'locked' => $agent->pin_locked_until?->isFuture() ?? false];
    }

    public function store(Request $request)
    {
        $pid = $this->partnerId($request);
        $data = $request->validate(['token' => 'required|string|max:64', 'quantity' => 'required|integer|min:1|max:10', 'pin' => 'required|digits:4']);

        $result = DB::transaction(function () use ($data, $pid, $request) {
            $agent = Agent::whereKey($this->agent($data['token'])->id)->lockForUpdate()->first(); // évite le double débit
            abort_if($agent->pin_locked_until?->isFuture(), 423, 'Trop d\'essais : PIN bloqué 15 minutes.');
            abort_unless($agent->pin_hash, 422, 'Aucun PIN défini pour cet agent : contactez le gestionnaire.');
            if (! Hash::check($data['pin'], $agent->pin_hash)) {
                $fails = $agent->pin_failures + 1;
                $agent->forceFill(['pin_failures' => $fails >= 5 ? 0 : $fails, 'pin_locked_until' => $fails >= 5 ? now()->addMinutes(15) : null])->save();
                return ['error' => $fails >= 5 ? 'PIN incorrect. PIN bloqué 15 minutes.' : 'PIN incorrect ('.(5 - $fails).' essai(s) restant(s)).'];
            }
            $balance = $agent->balance();
            abort_if($balance < $data['quantity'], 422, "Solde insuffisant ($balance ticket(s)).");
            $agent->forceFill(['pin_failures' => 0])->save();
            $m = TicketMovement::create(['agent_id' => $agent->id, 'type' => 'MEAL', 'quantity' => -$data['quantity'], 'ticket_value' => Tickets::value(), 'partner_id' => $pid, 'user_id' => $request->user()->id]);
            return ['meal' => $m, 'agent' => $agent->name, 'balance' => $balance - $data['quantity']];
        });
        if (isset($result['error'])) abort(422, $result['error']);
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
}
