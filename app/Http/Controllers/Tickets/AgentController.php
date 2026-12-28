<?php

namespace App\Http\Controllers\Tickets;

use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\TicketMovement;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AgentController extends Controller
{
    public function index(Request $request)
    {
        $balances = TicketMovement::selectRaw('agent_id, SUM(quantity) as b')->groupBy('agent_id')->pluck('b', 'agent_id');
        return Agent::orderBy('last_name')->orderBy('first_name')
            ->when($request->q, fn ($q, $s) => $q->where(fn ($w) => $w->where('last_name', 'like', "%$s%")->orWhere('first_name', 'like', "%$s%")->orWhere('matricule', 'like', "%$s%")))
            ->get()->map(fn ($a) => $a->toArray() + ['balance' => (int) ($balances[$a->id] ?? 0), 'locked' => $a->pin_locked_until?->isFuture() ?? false]);
    }

    private function rules(?Agent $a = null): array
    {
        return [
            'matricule' => ['nullable', 'string', 'max:40', Rule::unique('agents')->ignore($a)],
            'first_name' => 'required|string|max:80',
            'last_name' => 'required|string|max:80',
            'phone' => 'nullable|string|max:30',
            'department' => 'nullable|string|max:80',
            'active' => 'sometimes|boolean',
        ];
    }

    public function store(Request $request)
    {
        $agent = Agent::create($request->validate($this->rules()));
        Audit::log('create', $agent);
        return response()->json($agent, 201);
    }

    public function update(Request $request, Agent $agent)
    {
        $before = $agent->toArray();
        $agent->update($request->validate($this->rules($agent)));
        Audit::log('update', $agent, $before);
        return $agent;
    }

    /** Import CSV (export Excel « CSV ») : matricule;prenom;nom;telephone;service — mise à jour par matricule. */
    public function import(Request $request)
    {
        $request->validate(['file' => 'required|file|mimes:csv,txt|max:2048']);
        $lines = preg_split('/\r\n|\r|\n/', trim(preg_replace('/^\xEF\xBB\xBF/', '', $request->file('file')->get())));
        $sep = substr_count($lines[0] ?? '', ';') >= substr_count($lines[0] ?? '', ',') ? ';' : ',';
        $created = $updated = 0;
        $errors = [];
        DB::transaction(function () use ($lines, $sep, &$created, &$updated, &$errors) {
            foreach ($lines as $i => $line) {
                $c = array_map(fn ($v) => trim($v, " \t\""), str_getcsv($line, $sep));
                if ($i === 0 && preg_match('/matricule|nom/i', $line)) continue; // ligne d'en-tête
                if (count($c) < 3 || $c[1] === '' || $c[2] === '') { if (trim($line) !== '') $errors[] = 'Ligne '.($i + 1).' incomplète'; continue; }
                $data = ['first_name' => mb_substr($c[1], 0, 80), 'last_name' => mb_substr($c[2], 0, 80), 'phone' => $c[3] ?? null, 'department' => $c[4] ?? null];
                $agent = $c[0] !== '' ? Agent::where('matricule', $c[0])->first() : null;
                if ($agent) { $agent->update($data); $updated++; }
                else { Agent::create($data + ['matricule' => $c[0] ?: null]); $created++; }
            }
        });
        Audit::log('import', 'Agent', null, compact('created', 'updated'));
        return compact('created', 'updated', 'errors');
    }

    /** Génère un PIN à 4 chiffres, affiché une seule fois (à remettre à l'agent) ; débloque le compte. */
    public function pins(Request $request)
    {
        $data = $request->validate(['ids' => 'required|array|max:1000', 'ids.*' => 'integer|exists:agents,id']);
        $out = Agent::whereIn('id', $data['ids'])->get()->map(function (Agent $a) {
            $pin = str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT);
            $a->forceFill(['pin_hash' => Hash::make($pin), 'pin_failures' => 0, 'pin_locked_until' => null])->save();
            return ['id' => $a->id, 'name' => $a->name, 'matricule' => $a->matricule, 'pin' => $pin];
        });
        Audit::log('pin_reset', 'Agent', null, ['ids' => $data['ids']]);
        return $out;
    }

    /** Cartes à imprimer : nom + QR personnel. */
    public function cards(Request $request)
    {
        $ids = $request->validate(['ids' => 'required|array|max:1000', 'ids.*' => 'integer'])['ids'];
        return Agent::whereIn('id', $ids)->get()->map(fn ($a) => ['id' => $a->id, 'name' => $a->name, 'matricule' => $a->matricule, 'department' => $a->department, 'qr' => $a->qr_token]);
    }

    /** Carte perdue : nouveau QR, l'ancien ne fonctionne plus. */
    public function renewQr(Agent $agent)
    {
        $agent->forceFill(['qr_token' => Str::random(40)])->save();
        Audit::log('qr_renew', $agent, null, ['id' => $agent->id]);
        return ['qr' => $agent->qr_token];
    }

    public function history(Agent $agent)
    {
        return ['agent' => $agent, 'balance' => $agent->balance(), 'movements' => $agent->movements()->with('partner:id,name')->latest('id')->limit(200)->get()];
    }

    /** Correction manuelle par le gestionnaire (motif obligatoire). */
    public function correct(Request $request, Agent $agent)
    {
        $data = $request->validate(['quantity' => 'required|integer|not_in:0|between:-100,100', 'note' => 'required|string|max:255']);
        abort_if($agent->balance() + $data['quantity'] < 0, 422, 'Le solde ne peut pas devenir négatif.');
        $m = TicketMovement::create(['agent_id' => $agent->id, 'type' => 'CORRECTION', 'quantity' => $data['quantity'], 'ticket_value' => Tickets::value(), 'user_id' => $request->user()->id, 'note' => $data['note']]);
        Audit::log('correction', $m);
        return response()->json(['balance' => $agent->balance()], 201);
    }
}
