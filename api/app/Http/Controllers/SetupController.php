<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Models\User;
use App\Support\AppMode;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/** Assistant de première utilisation : choix du mode, identité, compte propriétaire, règles des tickets. */
class SetupController extends Controller
{
    public function status()
    {
        return AppMode::public();
    }

    public function store(Request $request)
    {
        abort_if(AppMode::configured() || User::exists(), 409, 'Application déjà configurée.');

        $data = $request->validate([
            'setup_token' => 'required|string|max:64',
            'mode' => ['required', Rule::in([AppMode::RESTAURANT, AppMode::TICKETS])],
            'org_name' => 'required|string|max:120',
            'city' => 'nullable|string|max:80',
            'phone' => 'nullable|string|max:30',
            'owner_name' => 'required|string|max:100',
            'owner_email' => 'required|email|max:150',
            'owner_password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->uncompromised()],
            'ticket_value' => 'exclude_unless:mode,TICKETS|required|integer|min:100|max:100000',
            'monthly_allocation' => 'exclude_unless:mode,TICKETS|required|integer|min:1|max:100',
            'leftover' => ['exclude_unless:mode,TICKETS', 'required', Rule::in(['EXPIRE', 'REPORT'])],
            'transfer_allowed' => 'exclude_unless:mode,TICKETS|boolean',
        ]);

        // Jeton d'installation (php artisan app:setup-token) : empêche un inconnu de s'approprier une installation neuve.
        $hash = Setting::get('setup_token_hash');
        abort_unless($hash && Hash::check(strtoupper(trim($data['setup_token'])), $hash), 422, "Jeton d'installation invalide.");

        $user = DB::transaction(function () use ($data) {
            abort_if(Setting::lockForUpdate()->find('app_mode') || User::exists(), 409, 'Application déjà configurée.');
            Setting::put('app_mode', $data['mode']);
            Setting::put('org_name', $data['org_name']);
            Setting::put('city', $data['city'] ?? '');
            Setting::put('phone', $data['phone'] ?? '');
            if ($data['mode'] === AppMode::TICKETS) {
                foreach (['ticket_value', 'monthly_allocation', 'leftover'] as $k) {
                    Setting::put($k, $data[$k]);
                }
                Setting::put('transfer_allowed', (bool) ($data['transfer_allowed'] ?? false));
            }
            Setting::forget('setup_token_hash');
            return User::create(['name' => $data['owner_name'], 'email' => $data['owner_email'], 'password' => $data['owner_password'], 'role' => 'SUPER_ADMIN']);
        });

        // Connexion directe du propriétaire (navigateur) ; il active ensuite la double authentification.
        if ($request->hasSession()) {
            Auth::guard('web')->login($user);
            $request->session()->regenerate();
        }
        Audit::log('setup', 'Installation', null, ['mode' => $data['mode'], 'org_name' => $data['org_name']]);

        return response()->json(['ok' => true], 201);
    }

    /** Réglages modifiables après l'installation (le mode, lui, est définitif). */
    public function settings()
    {
        return AppMode::public() + ['city' => Setting::get('city', ''), 'phone' => Setting::get('phone', '')]
            + (AppMode::current() === AppMode::TICKETS ? ['tickets' => AppMode::ticketRules()] : []);
    }

    public function updateSettings(Request $request)
    {
        $tickets = AppMode::current() === AppMode::TICKETS;
        $data = $request->validate([
            'org_name' => 'required|string|max:120',
            'city' => 'nullable|string|max:80',
            'phone' => 'nullable|string|max:30',
        ] + ($tickets ? [
            'ticket_value' => 'required|integer|min:100|max:100000',
            'monthly_allocation' => 'required|integer|min:1|max:100',
            'leftover' => ['required', Rule::in(['EXPIRE', 'REPORT'])],
            'transfer_allowed' => 'required|boolean',
        ] : []));
        $before = $this->settings();
        foreach ($data as $k => $v) {
            Setting::put($k, $v ?? '');
        }
        Audit::log('update', 'Réglages', $before, $this->settings());
        return $this->settings();
    }
}
