<?php

namespace App\Http\Controllers\Tickets;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\Allocation;
use App\Models\Partner;
use App\Models\PartnerStatement;
use App\Models\TicketMovement;
use App\Support\Audit;
use Illuminate\Http\Request;

/** Relevés de fin de mois par restaurant partenaire, et tableau de bord du mode Tickets. */
class StatementController extends Controller
{
    public function index(Request $request)
    {
        $period = Tickets::period($request->period);
        $paid = PartnerStatement::where('period', $period)->get()->keyBy('partner_id');
        $rows = Partner::orderBy('name')->get()->map(fn ($p) => ['partner' => $p->only('id', 'name', 'contact', 'phone')] + Tickets::totals(Tickets::meals($period, $p->id)) + ['statement' => $paid[$p->id] ?? null])
            ->filter(fn ($r) => $r['tickets'] > 0 || $r['statement'])->values();
        return ['period' => $period, 'closed' => $period < now()->format('Y-m'), 'rows' => $rows, 'totals' => Tickets::totals(Tickets::meals($period))];
    }

    public function show(Request $request, Partner $partner)
    {
        $period = Tickets::period($request->period);
        $meals = Tickets::meals($period, $partner->id);
        return ['partner' => $partner, 'period' => $period, 'totals' => Tickets::totals($meals),
            'statement' => PartnerStatement::where(['partner_id' => $partner->id, 'period' => $period])->first(),
            'meals' => (clone $meals)->where('type', 'MEAL')->whereDoesntHave('cancellation')->with('agent:id,first_name,last_name,matricule,department')->orderBy('created_at')->get()];
    }

    /** Règlement après la fin du mois : le montant est figé au moment du paiement. */
    public function pay(Request $request, Partner $partner)
    {
        $data = $request->validate(['period' => 'required|date_format:Y-m', 'payment_ref' => 'nullable|string|max:120']);
        abort_unless($data['period'] < now()->format('Y-m'), 422, 'Le relevé se règle après la fin du mois.');
        abort_if(PartnerStatement::where(['partner_id' => $partner->id, 'period' => $data['period']])->whereNotNull('paid_at')->exists(), 409, 'Relevé déjà réglé.');
        $t = Tickets::totals(Tickets::meals($data['period'], $partner->id));
        $s = PartnerStatement::updateOrCreate(['partner_id' => $partner->id, 'period' => $data['period']], $t + ['paid_at' => now(), 'payment_ref' => $data['payment_ref'] ?? null, 'paid_by' => $request->user()->id]);
        Audit::log('statement_paid', $s);
        return $s;
    }

    public function dashboard()
    {
        $period = now()->format('Y-m');
        $month = Tickets::meals($period);
        $alloc = Allocation::where('period', $period)->first();
        $distributed = $alloc ? (int) TicketMovement::where('allocation_id', $alloc->id)->where('type', 'CREDIT')->sum('quantity') : 0;
        $consumed = Tickets::totals($month);
        $prev = now()->subMonth()->format('Y-m');
        $prevDue = Partner::get()->map(fn ($p) => ['partner' => $p->name, 'id' => $p->id] + Tickets::totals(Tickets::meals($prev, $p->id)))
            ->filter(fn ($r) => $r['tickets'] > 0 && ! PartnerStatement::where(['partner_id' => $r['id'], 'period' => $prev])->whereNotNull('paid_at')->exists())->values();
        return [
            'period' => $period,
            'agents' => Agent::where('active', true)->count(),
            'without_pin' => Agent::where('active', true)->whereNull('pin_hash')->count(),
            'allocation' => $alloc,
            'distributed' => $distributed,
            'consumed' => $consumed,
            'balance_total' => (int) TicketMovement::sum('quantity'),
            'by_partner' => Partner::get()->map(fn ($p) => ['name' => $p->name] + Tickets::totals(Tickets::meals($period, $p->id)))->filter(fn ($r) => $r['tickets'] > 0)->sortByDesc('tickets')->values(),
            'previous_due' => ['period' => $prev, 'rows' => $prevDue, 'amount' => $prevDue->sum('amount')],
            'recent' => (clone $month)->where('type', 'MEAL')->with(['agent:id,first_name,last_name', 'partner:id,name'])->latest('id')->limit(8)->get(),
        ];
    }
}
