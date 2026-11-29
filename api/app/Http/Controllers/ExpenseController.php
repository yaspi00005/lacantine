<?php

namespace App\Http\Controllers;

use App\Models\Expense;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ExpenseController extends Controller
{
    public const CATEGORIES = ['ACHAT_JOUR', 'ACHAT_TRAITEUR', 'ACHAT_EXTRA', 'LOYER', 'PRET', 'SALAIRE', 'EXTRA_SERVICE'];
    private const SENSITIVE = ['LOYER', 'PRET', 'SALAIRE'];
    private const EXTRA_THRESHOLD = 50000; // au-delà, un achat extra exige la validation du gérant

    public function index(Request $request)
    {
        $user = $request->user();
        return Expense::with('author:id,name', 'event:id,number')
            // salaires, prêt et loyer : visibles par Super-admin et Comptable uniquement
            ->when(! $user->hasRole('COMPTABLE'), fn ($q) => $q->whereNotIn('category', self::SENSITIVE))
            ->when($request->category, fn ($q, $c) => $q->where('category', $c))
            ->when($request->status, fn ($q, $s) => $q->where('status', $s))
            ->when($request->month, fn ($q, $m) => $q->where('spent_on', 'like', $m.'%'))
            ->latest('spent_on')->paginate(50);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'supplier' => 'required|string|max:150',
            'amount' => 'required|integer|min:1',
            'spent_on' => 'required|date|before_or_equal:today',
            'method' => ['required', Rule::in(['ESPECES', 'ORANGE_MONEY', 'WAVE', 'CARTE', 'VIREMENT'])],
            'note' => 'nullable|string|max:1000',
            'event_id' => 'required_if:category,ACHAT_TRAITEUR|nullable|exists:events,id',
            'submit' => 'boolean',
            // Justificatif : type et taille contrôlés côté serveur.
            'receipt' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:5120',
        ]);
        $user = $request->user();
        abort_if(in_array($data['category'], self::SENSITIVE, true) && ! $user->hasRole('COMPTABLE'), 403, 'Catégorie réservée à la comptabilité');

        $path = $request->file('receipt')?->store('receipts', 'local'); // disque privé storage/app/private
        unset($data['receipt'], $data['submit']);
        $expense = Expense::create($data + [
            'status' => $request->boolean('submit') ? 'SOUMISE' : 'BROUILLON',
            'receipt_path' => $path,
            'author_id' => $user->id,
        ]);
        Audit::log('create', $expense);
        return response()->json($expense, 201);
    }

    /** Brouillon → Soumise → Validée → Payée ; Rejetée / Annulée avec motif. Jamais de suppression. */
    public function status(Request $request, Expense $expense)
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(['SOUMISE', 'VALIDEE', 'PAYEE', 'REJETEE', 'ANNULEE'])],
            'reason' => 'required_if:status,REJETEE,ANNULEE|nullable|string|max:300',
        ]);
        $user = $request->user();
        $allowed = [
            'BROUILLON' => ['SOUMISE', 'ANNULEE'],
            'SOUMISE' => ['VALIDEE', 'REJETEE'],
            'VALIDEE' => ['PAYEE', 'ANNULEE'],
        ][$expense->status] ?? [];
        abort_unless(in_array($data['status'], $allowed, true), 422, 'Transition non autorisée');

        if (in_array($data['status'], ['VALIDEE', 'REJETEE'], true)) {
            abort_unless($user->hasRole('GERANT', 'COMPTABLE'), 403, 'Validation réservée au gérant ou au comptable');
            abort_if($expense->author_id === $user->id && ! $user->hasRole(), 403, 'Vous ne pouvez pas valider votre propre dépense');
            abort_if($expense->category === 'ACHAT_EXTRA' && $expense->amount > self::EXTRA_THRESHOLD && ! $user->hasRole('GERANT'), 403, 'Validation du gérant requise au-delà du seuil');
        }

        $before = $expense->only('status');
        $expense->update(['status' => $data['status'], 'reject_reason' => $data['reason'] ?? $expense->reject_reason]);
        Audit::log('status', $expense, $before, $expense->only('status', 'reject_reason'));
        return $expense;
    }

    /** Le justificatif n'est jamais public : il passe par cette route authentifiée. */
    public function receipt(Request $request, Expense $expense)
    {
        abort_unless($expense->receipt_path && Storage::disk('local')->exists($expense->receipt_path), 404);
        abort_if(in_array($expense->category, self::SENSITIVE, true) && ! $request->user()->hasRole('COMPTABLE'), 403);
        return Storage::disk('local')->download($expense->receipt_path);
    }
}
