<?php

namespace App\Http\Controllers;

use App\Models\DayClosure;
use App\Models\Expense;
use App\Models\Product;
use App\Models\Sale;
use App\Support\Audit;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SaleController extends Controller
{
    private const RUBRIQUES = ['DEJEUNER', 'PETIT_DEJEUNER', 'DEGUE'];

    public function products(Request $request)
    {
        return Product::where('active', true)
            ->when($request->rubrique, fn ($q, $r) => $q->where('rubrique', $r))
            ->orderBy('name')->get();
    }

    public function index(Request $request)
    {
        $day = $request->date('date') ?? today();
        return Sale::with(['items', 'client:id,name', 'cashier:id,name'])
            ->whereDate('sold_at', $day)
            ->when($request->rubrique, fn ($q, $r) => $q->where('rubrique', $r))
            ->latest('sold_at')->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'rubrique' => ['required', Rule::in(self::RUBRIQUES)],
            'method' => ['required', Rule::in(['ESPECES', 'ORANGE_MONEY', 'WAVE', 'CARTE', 'CREDIT'])],
            'client_id' => 'required_if:method,CREDIT|nullable|exists:clients,id',
            'discount' => 'nullable|integer|min:0',
            'discount_reason' => 'required_with:discount|nullable|string|max:200',
            'items' => 'required|array|min:1|max:50',
            'items.*.product_id' => 'required|exists:products,id',
            'items.*.quantity' => 'required|integer|min:1|max:999',
        ]);

        $this->ensureDayOpen($data['rubrique'], today()->toDateString());

        // Plafond de remise pour les caissiers.
        $discount = (int) ($data['discount'] ?? 0);
        abort_if($discount > 0 && $request->user()->role === 'CAISSIER' && $discount > 5000, 403, 'Remise supérieure au plafond autorisé');

        // Les prix viennent toujours du catalogue, jamais du navigateur.
        $products = Product::whereIn('id', array_column($data['items'], 'product_id'))->get()->keyBy('id');
        $lines = array_map(fn ($i) => [
            'label' => $products[$i['product_id']]->name,
            'quantity' => $i['quantity'],
            'unit_price' => $products[$i['product_id']]->price,
        ], $data['items']);

        $sale = DB::transaction(function () use ($data, $lines, $discount, $request) {
            $sale = Sale::create([
                'number' => 'V-'.now()->format('Ymd-His').'-'.random_int(100, 999),
                'rubrique' => $data['rubrique'],
                'sold_at' => now(),
                'method' => $data['method'],
                'total' => Money::saleTotal($lines, $discount),
                'discount' => $discount,
                'discount_reason' => $data['discount_reason'] ?? null,
                'client_id' => $data['client_id'] ?? null,
                'cashier_id' => $request->user()->id,
            ]);
            $sale->items()->createMany($lines);
            return $sale;
        });

        Audit::log('create', $sale);
        return response()->json($sale->load('items'), 201);
    }

    /** Aperçu de la clôture : total théorique des espèces. */
    public function closurePreview(Request $request)
    {
        $data = $request->validate(['rubrique' => ['required', Rule::in(self::RUBRIQUES)], 'opening_float' => 'required|integer|min:0']);
        return $this->closureFigures($data['rubrique'], (int) $data['opening_float'], 0);
    }

    public function close(Request $request)
    {
        $data = $request->validate([
            'rubrique' => ['required', Rule::in(self::RUBRIQUES)],
            'opening_float' => 'required|integer|min:0',
            'counted' => 'required|integer|min:0',
            'justification' => 'nullable|string|max:300',
        ]);
        $this->ensureDayOpen($data['rubrique'], today()->toDateString());
        $f = $this->closureFigures($data['rubrique'], (int) $data['opening_float'], (int) $data['counted']);
        abort_if($f['gap'] !== 0 && empty($data['justification']), 422, "Justification obligatoire en cas d'écart");

        $closure = DayClosure::create([
            'day' => today(), 'rubrique' => $data['rubrique'], 'opening_float' => $data['opening_float'],
            'expected' => $f['expected'], 'counted' => $data['counted'], 'gap' => $f['gap'],
            'justification' => $data['justification'] ?? null, 'closed_by' => $request->user()->id,
        ]);
        Audit::log('close_day', $closure);
        return response()->json($closure, 201);
    }

    /** Réouverture : Gérant ou plus, motif obligatoire, tracée. */
    public function reopen(Request $request, DayClosure $closure)
    {
        $data = $request->validate(['reason' => 'required|string|min:5|max:300']);
        Audit::log('reopen_day', $closure, $closure->toArray(), ['reason' => $data['reason']]);
        $closure->delete();
        return response()->noContent();
    }

    private function closureFigures(string $rubrique, int $openingFloat, int $counted): array
    {
        $cashSales = (int) Sale::whereDate('sold_at', today())->where('rubrique', $rubrique)->where('method', 'ESPECES')->sum('total');
        $cashExpenses = $rubrique === 'DEJEUNER'
            ? (int) Expense::whereDate('spent_on', today())->where('method', 'ESPECES')->whereIn('status', ['VALIDEE', 'PAYEE'])->sum('amount')
            : 0; // les dépenses en espèces sont imputées à la caisse principale (déjeuner)
        $byMethod = Sale::whereDate('sold_at', today())->where('rubrique', $rubrique)
            ->selectRaw('method, SUM(total) as total')->groupBy('method')->pluck('total', 'method');
        return Money::cashGap($openingFloat, $cashSales, $cashExpenses, $counted) + ['cash_sales' => $cashSales, 'cash_expenses' => $cashExpenses, 'by_method' => $byMethod];
    }

    private function ensureDayOpen(string $rubrique, string $day): void
    {
        abort_if(DayClosure::whereDate('day', $day)->where('rubrique', $rubrique)->exists(), 423, 'Journée clôturée pour cette rubrique');
    }
}
