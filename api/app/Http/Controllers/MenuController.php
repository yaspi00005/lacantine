<?php

namespace App\Http\Controllers;

use App\Models\MenuEntry;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class MenuController extends Controller
{
    /** Page publique, sans connexion : uniquement les menus publiés, aucune donnée financière ou personnelle. */
    public function public(Request $request)
    {
        $day = $request->date('date') ?? today();
        abort_if($day->diffInDays(today(), true) > 31, 422);
        $service = in_array($request->service, ['DEJEUNER', 'PETIT_DEJEUNER'], true) ? $request->service : 'DEJEUNER';

        $base = MenuEntry::where('published', true)->where('service', $service);
        $specials = (clone $base)->whereDate('menu_date', $day)->get();
        // Un menu ponctuel du jour remplace le menu récurrent de la même section.
        $sections = $specials->pluck('section')->unique();
        $recurring = (clone $base)->whereNull('menu_date')->where('weekday', $day->dayOfWeek)
            ->whereNotIn('section', $sections)->get();

        return [
            'restaurant' => config('app.name'),
            'date' => $day->toDateString(),
            'service' => $service,
            'items' => $specials->concat($recurring)
                ->map(fn ($m) => $m->only(['id', 'name', 'description', 'allergens', 'price', 'section', 'sold_out']) + ['kind' => $m->menu_date ? 'PONCTUEL' : 'RECURRENT'])
                ->values(),
        ];
    }

    public function index(Request $request)
    {
        $start = Carbon::parse($request->input('week', today()->startOfWeek()));
        return MenuEntry::where(fn ($q) => $q->whereNull('menu_date')->orWhereBetween('menu_date', [$start, $start->copy()->addDays(6)]))
            ->orderBy('weekday')->orderBy('menu_date')->get();
    }

    public function store(Request $request)
    {
        $entry = MenuEntry::create($this->validated($request));
        Audit::log('create', $entry);
        return response()->json($entry, 201);
    }

    public function update(Request $request, MenuEntry $menu)
    {
        $before = $menu->toArray();
        $menu->update($this->validated($request, true));
        Audit::log('update', $menu, $before);
        return $menu;
    }

    public function destroy(MenuEntry $menu)
    {
        Audit::log('delete', $menu, $menu->toArray(), []);
        $menu->delete();
        return response()->noContent();
    }

    private function validated(Request $request, bool $partial = false): array
    {
        $req = $partial ? 'sometimes' : 'required';
        return $request->validate([
            'name' => "$req|string|max:120",
            'description' => 'nullable|string|max:255',
            'allergens' => 'nullable|string|max:120',
            'price' => "$req|integer|min:0",
            'section' => [$req, Rule::in(['PLATS', 'BOISSONS_DESSERTS'])],
            'service' => ['sometimes', Rule::in(['DEJEUNER', 'PETIT_DEJEUNER', 'DEGUE'])],
            'weekday' => 'nullable|integer|between:0,6|required_without:menu_date',
            'menu_date' => 'nullable|date|required_without:weekday',
            'published' => 'boolean',
            'sold_out' => 'boolean',
        ]);
    }
}
