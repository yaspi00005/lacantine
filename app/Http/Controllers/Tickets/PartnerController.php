<?php

namespace App\Http\Controllers\Tickets;

use App\Http\Controllers\Controller;
use App\Models\Partner;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;

class PartnerController extends Controller
{
    public function index()
    {
        $period = now()->format('Y-m');
        return Partner::with('users:id,name,email,partner_id,active')->orderBy('name')->get()
            ->map(fn ($p) => $p->toArray() + ['month' => Tickets::totals(Tickets::meals($period, $p->id))]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120', 'address' => 'nullable|string|max:200', 'phone' => 'nullable|string|max:30', 'contact' => 'nullable|string|max:120',
            'account_name' => 'required_with:account_email|nullable|string|max:100',
            'account_email' => 'nullable|email|unique:users,email',
            'account_password' => ['required_with:account_email', 'nullable', Password::min(12)->mixedCase()->numbers()],
        ]);
        $partner = DB::transaction(function () use ($data) {
            $p = Partner::create($data);
            if (! empty($data['account_email'])) {
                User::create(['name' => $data['account_name'], 'email' => $data['account_email'], 'password' => $data['account_password'], 'role' => 'PARTENAIRE', 'partner_id' => $p->id]);
            }
            return $p;
        });
        Audit::log('create', $partner);
        return response()->json($partner->load('users:id,name,email,partner_id,active'), 201);
    }

    public function update(Request $request, Partner $partner)
    {
        $before = $partner->toArray();
        $partner->update($request->validate(['name' => 'sometimes|string|max:120', 'address' => 'nullable|string|max:200', 'phone' => 'nullable|string|max:30', 'contact' => 'nullable|string|max:120', 'active' => 'sometimes|boolean']));
        if ($request->has('active')) User::where('partner_id', $partner->id)->update(['active' => $partner->active]);
        Audit::log('update', $partner, $before);
        return $partner;
    }
}
