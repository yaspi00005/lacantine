<?php

namespace App\Http\Controllers\Tickets;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\MealOrder;
use App\Models\Partner;
use App\Models\TicketMovement;
use App\Support\AppMode;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/** Espace de l'agent sur son téléphone : solde, QR, historique, commandes, cession. */
class AgentPortalController extends Controller
{
    private function agent(Request $r): Agent { return $r->attributes->get('agent'); }

    /** Vérifie le PIN sous verrou ; lève une erreur de validation si incorrect. */
    private function pin(Agent $agent, string $pin): void
    {
        if ($err = $agent->checkPin($pin)) throw ValidationException::withMessages(['pin' => $err]);
    }

    public function login(Request $request)
    {
        $data = $request->validate(['login' => 'required|string|max:40', 'pin' => 'required|digits:4']);
        $agent = Agent::where('active', true)->where('matricule', $data['login'])->first();
        if (! $agent && ($key = Agent::phoneKey($data['login']))) {
            $found = Agent::where('active', true)->where('phone_key', $key)->limit(2)->get();
            $agent = $found->count() === 1 ? $found->first() : null; // numéro partagé : refus
        }
        $err = $agent ? $agent->checkPin($data['pin']) : 'x';
        if ($err) {
            Audit::log('agent_login_failed', 'Agent', null, ['login' => $data['login']]);
            // message générique sauf blocage (n'apprend rien sur l'existence du matricule)
            throw ValidationException::withMessages(['pin' => $agent?->pin_locked_until?->isFuture() ? 'Trop d\'essais : réessayez dans 15 minutes.' : 'Identifiant ou PIN incorrect.']);
        }
        $request->session()->regenerate();
        $request->session()->put('agent_id', $agent->id);
        $request->attributes->set('agent', $agent);
        Audit::log('agent_login', 'Agent', null, ['id' => $agent->id]);
        return $this->me($request);
    }

    public function logout(Request $request)
    {
        $request->session()->forget('agent_id');
        $request->session()->regenerateToken();
        return response()->noContent();
    }

    public function me(Request $request)
    {
        $a = $this->agent($request);
        $rules = AppMode::ticketRules();
        return [
            'agent' => $a->only('id', 'name', 'matricule', 'department'),
            'org' => AppMode::public()['name'],
            'qr' => $a->qr_token,
            'balance' => $a->balance(), 'reserved' => $a->reserved(), 'available' => $a->available(),
            'ticket_value' => Tickets::value(),
            'transfer_allowed' => $rules['transfer_allowed'],
            'partners' => Partner::where('active', true)->orderBy('name')->get(['id', 'name', 'address', 'phone']),
            'orders' => MealOrder::where('agent_id', $a->id)->where('for_date', '>=', today()->subDays(7))->with('partner:id,name')->latest('id')->limit(20)->get(),
            'movements' => $a->movements()->with('partner:id,name')->latest('id')->limit(50)->get(['id', 'type', 'quantity', 'partner_id', 'note', 'created_at']),
        ];
    }

    public function order(Request $request)
    {
        $a = $this->agent($request);
        $data = $request->validate([
            'partner_id' => 'required|integer|exists:partners,id',
            'for_date' => 'required|date|after_or_equal:today|before_or_equal:'.today()->addDay()->toDateString(),
            'quantity' => 'required|integer|min:1|max:5', 'note' => 'nullable|string|max:200', 'pin' => 'required|digits:4',
        ]);
        abort_unless(Partner::whereKey($data['partner_id'])->where('active', true)->exists(), 422, 'Restaurant indisponible.');
        $order = DB::transaction(function () use ($a, $data) {
            $agent = Agent::whereKey($a->id)->lockForUpdate()->first();
            $this->pin($agent, $data['pin']);
            abort_if($agent->available() < $data['quantity'], 422, 'Solde insuffisant ('.$agent->available().' ticket(s) disponible(s)).');
            return MealOrder::create(['agent_id' => $agent->id] + collect($data)->except('pin')->all());
        });
        Audit::log('order_created', $order);
        return response()->json($order->load('partner:id,name'), 201);
    }

    public function cancelOrder(Request $request, MealOrder $order)
    {
        abort_unless($order->agent_id === $this->agent($request)->id && $order->status === 'PENDING', 404);
        $order->update(['status' => 'CANCELLED']);
        Audit::log('order_cancelled', $order);
        return $order;
    }

    /** Vérifie le destinataire avant une cession (affiche son nom). */
    public function colleague(Request $request)
    {
        abort_unless(AppMode::ticketRules()['transfer_allowed'], 403, 'La cession de tickets est désactivée.');
        $m = (string) $request->validate(['matricule' => 'required|string|max:40'])['matricule'];
        $c = Agent::where('matricule', $m)->where('active', true)->where('id', '!=', $this->agent($request)->id)->first();
        abort_unless($c, 404, 'Collègue introuvable.');
        return ['name' => $c->name, 'department' => $c->department];
    }

    public function transfer(Request $request)
    {
        abort_unless(AppMode::ticketRules()['transfer_allowed'], 403, 'La cession de tickets est désactivée.');
        $a = $this->agent($request);
        $data = $request->validate(['matricule' => 'required|string|max:40', 'quantity' => 'required|integer|min:1|max:50', 'pin' => 'required|digits:4']);
        $to = Agent::where('matricule', $data['matricule'])->where('active', true)->where('id', '!=', $a->id)->first();
        abort_unless($to, 404, 'Collègue introuvable.');
        DB::transaction(function () use ($a, $to, $data) {
            $agent = Agent::whereKey($a->id)->lockForUpdate()->first();
            $this->pin($agent, $data['pin']);
            abort_if($agent->available() < $data['quantity'], 422, 'Solde insuffisant.');
            $v = Tickets::value();
            $out = TicketMovement::create(['agent_id' => $agent->id, 'type' => 'TRANSFER_OUT', 'quantity' => -$data['quantity'], 'ticket_value' => $v, 'note' => "Cédé à $to->name"]);
            TicketMovement::create(['agent_id' => $to->id, 'type' => 'TRANSFER_IN', 'quantity' => $data['quantity'], 'ticket_value' => $v, 'note' => "Reçu de $agent->name"]);
            Audit::log('transfer', $out);
        });
        return response()->json(['available' => $a->available()], 201);
    }

    public function changePin(Request $request)
    {
        $a = $this->agent($request);
        $data = $request->validate(['current' => 'required|digits:4', 'new' => 'required|digits:4|different:current|not_in:0000,1111,1234,4321,2222,3333,4444,5555,6666,7777,8888,9999']);
        $this->pin($a, $data['current']);
        $a->forceFill(['pin_hash' => Hash::make($data['new'])])->save();
        Audit::log('agent_pin_changed', 'Agent', null, ['id' => $a->id]);
        return response()->noContent();
    }
}
