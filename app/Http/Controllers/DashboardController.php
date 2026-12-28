<?php

namespace App\Http\Controllers;

use App\Models\DayClosure;
use App\Models\Event;
use App\Models\Expense;
use App\Models\Sale;
use App\Support\Money;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __invoke(Request $request, UnpaidController $unpaid)
    {
        $period = in_array($request->period, ['day', 'week', 'month'], true) ? $request->period : 'day';
        [$from, $to] = match ($period) {
            'day' => [today(), today()->endOfDay()],
            'week' => [today()->startOfWeek(), today()->endOfWeek()],
            'month' => [today()->startOfMonth(), today()->endOfMonth()],
        };
        $days = $from->diffInDays($to) + 1;

        $byRubrique = Sale::whereBetween('sold_at', [$from, $to])->selectRaw('rubrique, SUM(total) as total')->groupBy('rubrique')->pluck('total', 'rubrique')->map(fn ($v) => (int) $v);
        // Le CA traiteur est compté à la date de prestation.
        $traiteur = Event::whereBetween('event_date', [$from->toDateString(), $to->toDateString()])->whereIn('status', ['REALISE', 'FACTURE', 'SOLDE'])->get()->sum(fn ($e) => $e->total());
        $revenue = $byRubrique->sum() + $traiteur;

        $variable = (int) Expense::whereDate('spent_on', '>=', $from->toDateString())->whereDate('spent_on', '<=', $to->toDateString())
            ->whereNotIn('category', ['LOYER', 'PRET', 'SALAIRE'])->whereIn('status', ['VALIDEE', 'PAYEE'])->sum('amount');
        // Loyer, prêt et salaires du mois, au prorata des jours de la période.
        $monthlyFixed = (int) Expense::where('spent_on', 'like', today()->format('Y-m').'%')->whereIn('category', ['LOYER', 'PRET', 'SALAIRE'])->whereNotIn('status', ['REJETEE', 'ANNULEE'])->sum('amount');
        $fixed = Money::dailyShare($monthlyFixed, today()->year, today()->month) * $days;

        // 7 derniers jours (CA et dépenses par jour) pour le graphique et les courbes de tendance.
        $series = collect(range(6, 0))->map(function ($i) {
            $d = today()->subDays($i);
            $ds = $d->toDateString();
            $rev = (int) Sale::whereBetween('sold_at', [$d, $d->copy()->endOfDay()])->sum('total')
                + Event::whereDate('event_date', $ds)->whereIn('status', ['REALISE', 'FACTURE', 'SOLDE'])->get()->sum(fn ($e) => $e->total());
            $exp = (int) Expense::whereDate('spent_on', $ds)->whereNotIn('category', ['LOYER', 'PRET', 'SALAIRE'])->whereIn('status', ['VALIDEE', 'PAYEE'])->sum('amount')
                + Money::dailyShare((int) Expense::where('spent_on', 'like', $d->format('Y-m').'%')->whereIn('category', ['LOYER', 'PRET', 'SALAIRE'])->whereNotIn('status', ['REJETEE', 'ANNULEE'])->sum('amount'), $d->year, $d->month);
            return ['date' => $ds, 'revenue' => $rev, 'expenses' => $exp];
        });

        // CA de la période précédente de même durée, pour l'évolution affichée.
        $pFrom = $from->copy()->subDays($days);
        $pTo = $from->copy()->subSecond();
        $prevRevenue = (int) Sale::whereBetween('sold_at', [$pFrom, $pTo])->sum('total')
            + Event::whereBetween('event_date', [$pFrom->toDateString(), $pTo->toDateString()])->whereIn('status', ['REALISE', 'FACTURE', 'SOLDE'])->get()->sum(fn ($e) => $e->total());

        $rows = $unpaid->rows();
        $lastGap = DayClosure::where('gap', '!=', 0)->whereNull('justification')->latest('day')->first();

        return [
            'period' => $period,
            'revenue' => $revenue,
            'by_rubrique' => $byRubrique->put('TRAITEUR', $traiteur),
            'expenses' => $variable + $fixed,
            'fixed_share' => $fixed,
            'prev_revenue' => $prevRevenue,
            'series' => $series,
            'margin' => Money::margin($revenue, $variable + $fixed),
            'unpaid_total' => $rows->sum('due'),
            'unpaid_to_remind' => $rows->where('remind_today', true)->values(),
            'alerts' => array_values(array_filter([
                ($n = Expense::where('status', 'SOUMISE')->count()) ? ['tag' => 'Validation', 'text' => "$n dépense(s) soumise(s) attendent votre validation."] : null,
                $lastGap ? ['tag' => 'Caisse', 'text' => "Écart de caisse du {$lastGap->day->format('d/m')} : ".Money::fcfa($lastGap->gap).' à justifier.'] : null,
                ...Event::whereBetween('event_date', [today(), today()->addDays(3)])->where('status', 'CONFIRME')->get()
                    ->map(fn ($e) => ['tag' => 'J-'.today()->diffInDays($e->event_date), 'text' => "Prestation traiteur {$e->number} : {$e->covers} couverts le {$e->event_date->format('d/m')}."])->all(),
            ])),
        ];
    }
}
