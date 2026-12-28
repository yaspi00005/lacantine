<?php

use App\Models\Expense;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

/** Génère en brouillon les charges fixes du mois (loyer, prêt, salaires) à partir du mois précédent. */
Artisan::command('charges:generate', function () {
    $prev = now()->subMonth()->format('Y-m');
    $current = now()->format('Y-m');
    $n = 0;
    Expense::where('spent_on', 'like', "$prev%")->whereIn('category', ['LOYER', 'PRET', 'SALAIRE'])
        ->whereNotIn('status', ['REJETEE', 'ANNULEE'])->get()
        ->each(function (Expense $e) use ($current, &$n) {
            $exists = Expense::where('spent_on', 'like', "$current%")->where('category', $e->category)->where('supplier', $e->supplier)->exists();
            if (! $exists) {
                $copy = $e->replicate(['receipt_path']);
                $copy->status = 'BROUILLON';
                $copy->spent_on = now()->startOfMonth();
                $copy->save();
                $n++;
            }
        });
    $this->info("$n charge(s) fixe(s) générée(s) pour $current.");
})->purpose('Générer les charges fixes du mois');

Schedule::command('charges:generate')->monthlyOn(1, '06:00');
