<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Models\Event;
use App\Models\Payment;
use App\Models\Reminder;
use App\Models\Sale;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;

class UnpaidController extends Controller
{
    /** Rapport des impayés : ventes à crédit + prestations traiteur réalisées ou facturées non soldées. */
    public function index()
    {
        return $this->rows()->sortByDesc('days')->values();
    }

    public function rows(): Collection
    {
        $sales = Sale::with('client:id,name,phone,whatsapp_consent')->withSum('payments', 'amount')
            ->where('method', 'CREDIT')->get()
            ->map(fn (Sale $s) => $this->row('sale', $s->id, $s->number, $s->client, $s->sold_at, $s->total - (int) $s->payments_sum_amount, $s->reminders()->latest()->value('created_at')));

        $events = Event::with('client:id,name,phone,whatsapp_consent')->withSum('payments', 'amount')
            ->whereIn('status', ['REALISE', 'FACTURE'])->get()
            ->map(fn (Event $e) => $this->row('event', $e->id, $e->number, $e->client, $e->event_date, $e->total() - $e->deposit - (int) $e->payments_sum_amount, $e->reminders()->latest()->value('created_at')));

        return $sales->concat($events)->filter(fn ($r) => $r['due'] > 0);
    }

    private function row(string $kind, int $id, string $number, ?Client $client, $since, int $due, $lastReminder): array
    {
        return [
            'kind' => $kind, 'id' => $id, 'number' => $number, 'client' => $client,
            'date' => $since?->toDateString(), 'due' => $due,
            'days' => (int) $since?->diffInDays(now()), 'bucket' => Money::ageBucket($since),
            'last_reminder' => $lastReminder,
            // à relancer aujourd'hui : J+3, J+7, J+15, puis chaque semaine au-delà
            'remind_today' => in_array((int) $since?->diffInDays(now()), [3, 7, 15], true) || ((int) $since?->diffInDays(now()) > 15 && (int) $since->diffInDays(now()) % 7 === 1),
        ];
    }

    /**
     * Prépare la relance WhatsApp : renvoie le lien wa.me pré-rempli et trace la relance.
     * L'envoi réel est fait par l'utilisateur depuis son téléphone (solution gratuite).
     */
    public function remind(Request $request)
    {
        $data = $request->validate([
            'kind' => ['required', Rule::in(['sale', 'event'])],
            'id' => 'required|integer',
            'message' => 'nullable|string|max:1000',
        ]);
        $model = $data['kind'] === 'sale' ? Sale::findOrFail($data['id']) : Event::findOrFail($data['id']);
        $client = $model->client;
        abort_unless($client?->phone, 422, "Le client n'a pas de numéro WhatsApp");
        abort_unless($client->whatsapp_consent, 422, "Le client n'a pas donné son accord pour les relances WhatsApp");
        abort_if($model->reminders()->where('created_at', '>', now()->subDay())->exists(), 429, 'Une relance a déjà été faite pour cette commande dans les dernières 24 h');

        $row = $this->rows()->first(fn ($r) => $r['kind'] === $data['kind'] && $r['id'] === $model->id);
        abort_unless($row, 422, 'Cette commande est soldée');

        $message = $data['message'] ?? sprintf(
            "Bonjour %s, la commande %s du %s d'un montant de %s reste à régler. Merci de procéder au paiement par Wave, Orange Money ou virement. Cordialement, %s.",
            $client->name, $row['number'], date('d/m/Y', strtotime($row['date'])), Money::fcfa($row['due']), config('app.name')
        );

        $reminder = Reminder::create([
            'client_id' => $client->id, 'user_id' => $request->user()->id, 'message' => $message,
            $data['kind'] === 'sale' ? 'sale_id' : 'event_id' => $model->id,
        ]);
        Audit::log('reminder', $reminder);

        return ['whatsapp_url' => Money::whatsappLink($client->phone, $message), 'message' => $message];
    }

    public function pay(Request $request)
    {
        $data = $request->validate([
            'kind' => ['required', Rule::in(['sale', 'event'])],
            'id' => 'required|integer',
            'amount' => 'required|integer|min:1',
            'method' => ['required', Rule::in(['ESPECES', 'ORANGE_MONEY', 'WAVE', 'CARTE', 'VIREMENT'])],
        ]);
        $payment = Payment::create([
            'amount' => $data['amount'], 'method' => $data['method'], 'paid_at' => now(), 'user_id' => $request->user()->id,
            $data['kind'] === 'sale' ? 'sale_id' : 'event_id' => $data['id'],
        ]);
        if ($data['kind'] === 'event') {
            $e = Event::withSum('payments', 'amount')->findOrFail($data['id']);
            if ($e->status === 'FACTURE' && $e->total() - $e->deposit - (int) $e->payments_sum_amount <= 0) {
                $e->update(['status' => 'SOLDE']);
            }
        }
        Audit::log('payment', $payment);
        return response()->json($payment, 201);
    }
}
