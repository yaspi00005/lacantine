<?php

namespace App\Http\Controllers\Tickets;

use App\Models\Allocation;
use App\Models\TicketMovement;
use App\Support\AppMode;
use Illuminate\Database\Eloquent\Builder;

/** Règles communes du mode Tickets. */
final class Tickets
{
    /** Valeur d'un ticket à l'instant : celle de la dernière dotation, sinon celle des paramètres. */
    public static function value(): int
    {
        return (int) (Allocation::orderByDesc('period')->value('ticket_value') ?? AppMode::ticketRules()['ticket_value']);
    }

    /** Repas (et annulations) d'une période, éventuellement d'un partenaire. */
    public static function meals(string $period, ?int $partnerId = null): Builder
    {
        $from = $period.'-01 00:00:00';
        $to = date('Y-m-t 23:59:59', strtotime($from));
        return TicketMovement::query()->whereIn('type', ['MEAL', 'CANCEL'])->whereBetween('created_at', [$from, $to])
            ->when($partnerId, fn ($q) => $q->where('partner_id', $partnerId));
    }

    /** Tickets et montant consommés (repas − annulations). */
    public static function totals(Builder $meals): array
    {
        $r = (clone $meals)->selectRaw('-SUM(quantity) as tickets, -SUM(quantity * ticket_value) as amount')->first();
        return ['tickets' => (int) $r->tickets, 'amount' => (int) $r->amount];
    }

    public static function period(?string $p): string
    {
        return preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', (string) $p) ? $p : now()->format('Y-m');
    }
}
