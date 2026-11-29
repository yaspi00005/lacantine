<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EventController extends Controller
{
    /** Cycle de vie autorisé d'une prestation traiteur. */
    private const FLOW = [
        'DEVIS' => ['CONFIRME', 'ANNULE'],
        'CONFIRME' => ['REALISE', 'ANNULE'],
        'REALISE' => ['FACTURE'],
        'FACTURE' => ['SOLDE'],
        'SOLDE' => [],
        'ANNULE' => [],
    ];

    public function index(Request $request)
    {
        return Event::with('client:id,name')
            ->when($request->type, fn ($q, $t) => $q->where('type', $t))
            ->when($request->status, fn ($q, $s) => $q->where('status', $s))
            ->orderByDesc('event_date')->paginate(30)
            ->through(fn (Event $e) => $e->setAttribute("total", $e->total()));
    }

    public function show(Event $event)
    {
        $event->load(['client', 'expenses' => fn ($q) => $q->whereNotIn('status', ['REJETEE', 'ANNULEE']), 'payments']);
        $total = $event->total();
        $purchases = (int) $event->expenses->sum('amount');
        $paid = $event->deposit + (int) $event->payments->sum('amount');
        return $event->toArray() + [
            'total' => $total,
            'purchases' => $purchases,
            'balance_due' => max(0, $total - $paid),
            'margin' => Money::margin($total, $purchases),
            'last_reminder' => $event->reminders()->with('user:id,name')->latest()->first(),
        ];
    }

    public function store(Request $request)
    {
        $event = Event::create($this->validated($request) + ['number' => 'DEV-'.now()->format('Y').'-'.str_pad((string) (Event::count() + 1), 4, '0', STR_PAD_LEFT)]);
        Audit::log('create', $event);
        return response()->json($event, 201);
    }

    public function update(Request $request, Event $event)
    {
        abort_if(in_array($event->status, ['FACTURE', 'SOLDE'], true), 423, 'Prestation facturée : modification interdite');
        $before = $event->toArray();
        $event->update($this->validated($request));
        Audit::log('update', $event, $before);
        return $event;
    }

    public function status(Request $request, Event $event)
    {
        $data = $request->validate(['status' => ['required', Rule::in(array_keys(self::FLOW))]]);
        abort_unless(in_array($data['status'], self::FLOW[$event->status], true), 422, "Passage {$event->status} → {$data['status']} non autorisé");
        $before = $event->only('status');
        $event->update(['status' => $data['status']]);
        Audit::log('status', $event, $before, $event->only('status'));
        return $event;
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'client_id' => 'required|exists:clients,id',
            'type' => ['required', Rule::in(['PAUSE_CAFE', 'DEJEUNER', 'FORFAIT', 'COCKTAIL'])],
            'event_date' => 'required|date',
            'covers' => 'required|integer|min:1|max:10000',
            'price_per_person' => 'required|integer|min:0',
            'options' => 'nullable|array|max:20',
            'options.*.label' => 'required|string|max:100',
            'options.*.amount' => 'required|integer|min:0',
            'discount' => 'nullable|integer|min:0',
            'discount_reason' => 'required_unless:discount,0,null|nullable|string|max:200',
            'deposit' => 'nullable|integer|min:0',
        ]);
    }
}
