<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Client;
use App\Models\Product;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class AdminController extends Controller
{
    public function users()
    {
        return User::orderBy('name')->get(['id', 'name', 'email', 'role', 'active', 'totp_enabled', 'locked_until']);
    }

    public function storeUser(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|email|unique:users,email',
            // Rôles proposés selon le mode de l'installation.
            'role' => ['required', Rule::in(\App\Support\AppMode::current() === 'TICKETS' ? ['GERANT', 'AUDITEUR'] : ['GERANT', 'COMPTABLE', 'CAISSIER', 'ACHATS', 'AUDITEUR'])],
            'password' => ['required', Password::min(12)->mixedCase()->numbers()->uncompromised()],
        ]);
        $user = User::create($data);
        Audit::log('create', $user, null, $user->only('name', 'email', 'role'));
        return response()->json($user->only('id', 'name', 'email', 'role'), 201);
    }

    public function updateUser(Request $request, User $user)
    {
        abort_if($user->role === 'SUPER_ADMIN' && $user->id !== $request->user()->id, 403);
        $data = $request->validate([
            'role' => ['sometimes', Rule::in(\App\Support\AppMode::current() === 'TICKETS' ? ['GERANT', 'AUDITEUR'] : ['GERANT', 'COMPTABLE', 'CAISSIER', 'ACHATS', 'AUDITEUR'])],
            'active' => 'sometimes|boolean',
            'unlock' => 'sometimes|boolean',
        ]);
        $before = $user->only('role', 'active');
        if ($request->boolean('unlock')) {
            $user->forceFill(['locked_until' => null, 'failed_logins' => 0]);
        }
        $user->fill(collect($data)->except('unlock')->all())->save();
        if (isset($data['active']) && ! $data['active']) {
            \DB::table('sessions')->where('user_id', $user->id)->delete(); // déconnexion à distance
        }
        Audit::log('update', $user, $before, $user->only('role', 'active'));
        return $user->only('id', 'name', 'email', 'role', 'active');
    }

    public function audit(Request $request)
    {
        return AuditLog::with('user:id,name')
            ->when($request->action, fn ($q, $a) => $q->where('action', $a))
            ->latest('created_at')->paginate(100);
    }

    public function clients(Request $request)
    {
        return Client::when($request->q, fn ($q, $s) => $q->where('name', 'like', '%'.addcslashes($s, '%_').'%'))->orderBy('name')->limit(50)->get();
    }

    public function storeClient(Request $request)
    {
        $client = Client::create($request->validate([
            'name' => 'required|string|max:150',
            'phone' => 'nullable|string|max:30|regex:/^[+0-9 ]+$/',
            'whatsapp_consent' => 'boolean',
        ]));
        Audit::log('create', $client);
        return response()->json($client, 201);
    }

    public function storeProduct(Request $request)
    {
        $product = Product::create($request->validate([
            'name' => 'required|string|max:120',
            'price' => 'required|integer|min:0',
            'rubrique' => ['required', Rule::in(['DEJEUNER', 'PETIT_DEJEUNER', 'DEGUE'])],
        ]));
        Audit::log('create', $product);
        return response()->json($product, 201);
    }
}
