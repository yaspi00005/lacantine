<?php

namespace App\Http\Controllers\Tickets;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\Allocation;
use App\Models\TicketMovement;
use App\Support\AppMode;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AllocationController extends Controller
{
    public function index()
    {
        return Allocation::orderByDesc('period')->get()->map(fn ($a) => $a->toArray() + [
            'distributed' => (int) TicketMovement::where('allocation_id', $a->id)->where('type', 'CREDIT')->sum('quantity'),
            'expired' => (int) -TicketMovement::where('allocation_id', $a->id)->where('type', 'EXPIRE')->sum('quantity'),
        ]);
    }

    public function preview()
    {
        $r = AppMode::ticketRules();
        $n = Agent::where('active', true)->count();
        return ['period' => now()->format('Y-m'), 'exists' => Allocation::where('period', now()->format('Y-m'))->exists(),
            'agents' => $n, 'tickets_per_agent' => $r['monthly_allocation'], 'ticket_value' => $r['ticket_value'],
            'total_tickets' => $n * $r['monthly_allocation'], 'total_amount' => $n * $r['monthly_allocation'] * $r['ticket_value'], 'leftover' => $r['leftover']];
    }

    /** Dotation du mois en un clic : clôture la précédente (expiration du reste si la règle le prévoit), puis crédite chaque agent actif. */
    public function store(Request $request)
    {
        $period = now()->format('Y-m');
        $r = AppMode::ticketRules();
        abort_if($r['ticket_value'] < 1 || $r['monthly_allocation'] < 1, 422, 'Renseignez la valeur du ticket et la dotation dans les paramètres.');

        $alloc = DB::transaction(function () use ($period, $r, $request) {
            abort_if(Allocation::where('period', $period)->lockForUpdate()->exists(), 409, 'La dotation de ce mois a déjà été faite.');
            $value = Tickets::value();
            if ($prev = Allocation::whereNull('closed_at')->orderByDesc('period')->first()) {
                if ($r['leftover'] === 'EXPIRE') {
                    TicketMovement::selectRaw('agent_id, SUM(quantity) as b')->groupBy('agent_id')->havingRaw('SUM(quantity) > 0')->get()
                        ->each(fn ($row) => TicketMovement::create(['agent_id' => $row->agent_id, 'type' => 'EXPIRE', 'quantity' => -$row->b, 'ticket_value' => $value, 'allocation_id' => $prev->id, 'user_id' => $request->user()->id, 'note' => "Fin de période $prev->period"]));
                }
                $prev->update(['closed_at' => now()]);
            }
            $agents = Agent::where('active', true)->pluck('id');
            abort_if($agents->isEmpty(), 422, 'Aucun agent actif à doter.');
            $alloc = Allocation::create(['period' => $period, 'tickets_per_agent' => $r['monthly_allocation'], 'ticket_value' => $r['ticket_value'], 'agents_count' => $agents->count(), 'created_by' => $request->user()->id]);
            $now = now();
            TicketMovement::insert($agents->map(fn ($id) => ['agent_id' => $id, 'type' => 'CREDIT', 'quantity' => $r['monthly_allocation'], 'ticket_value' => $r['ticket_value'], 'allocation_id' => $alloc->id, 'user_id' => $request->user()->id, 'created_at' => $now, 'updated_at' => $now])->all());
            return $alloc;
        });
        Audit::log('allocation', $alloc);
        return response()->json($alloc, 201);
    }
}
