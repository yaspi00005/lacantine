<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use PragmaRX\Google2FA\Google2FA;

class AuthController extends Controller
{
    private const MAX_ATTEMPTS = 5;
    private const LOCK_MINUTES = 15;

    /** Étape 1 : identifiants. Si la 2FA est active, on ne connecte pas encore. */
    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('email', $data['email'])->first();

        if ($user?->locked_until?->isFuture()) {
            throw ValidationException::withMessages(['email' => 'Compte bloqué temporairement. Réessayez plus tard.']);
        }
        if (! $user || ! $user->active || ! Hash::check($data['password'], $user->password)) {
            if ($user) {
                $user->failed_logins++;
                if ($user->failed_logins >= self::MAX_ATTEMPTS) {
                    $user->locked_until = now()->addMinutes(self::LOCK_MINUTES);
                    $user->failed_logins = 0;
                }
                $user->save();
            }
            Audit::log('login_failed', 'User', null, ['email' => $data['email']]);
            throw ValidationException::withMessages(['email' => 'Identifiants incorrects.']); // message identique : pas d'énumération
        }

        $user->forceFill(['failed_logins' => 0, 'locked_until' => null])->save();

        if ($user->totp_enabled) {
            $request->session()->put('mfa_user', ['id' => $user->id, 'exp' => now()->addMinutes(5)->timestamp]);
            return ['mfa_required' => true];
        }
        // Rôles sensibles : la 2FA doit être configurée dès la première connexion.
        return $this->finish($request, $user);
    }

    /** Étape 2 : code TOTP à 6 chiffres. */
    public function mfa(Request $request, Google2FA $g2fa)
    {
        $data = $request->validate(['code' => 'required|digits:6']);
        $pending = $request->session()->get('mfa_user');
        abort_unless($pending && $pending['exp'] > now()->timestamp, 401, 'Session expirée, reconnectez-vous.');

        $user = User::findOrFail($pending['id']);
        if (! $g2fa->verifyKey($user->totp_secret, $data['code'], 1)) {
            Audit::log('mfa_failed', $user, null, []);
            throw ValidationException::withMessages(['code' => 'Code incorrect.']);
        }
        $request->session()->forget('mfa_user');
        return $this->finish($request, $user);
    }

    private function finish(Request $request, User $user)
    {
        Auth::login($user);
        $request->session()->regenerate(); // protection contre la fixation de session
        Audit::log('login', $user, null, ['ua' => substr((string) $request->userAgent(), 0, 200)]);
        return $this->me($request);
    }

    public function me(Request $request)
    {
        $u = $request->user();
        return [
            'user' => $u->only(['id', 'name', 'email', 'role', 'totp_enabled']) + ['partner' => $u->partner_id ? \App\Models\Partner::find($u->partner_id)?->only('id', 'name') : null],
            'mfa_setup_required' => in_array($u->role, ['SUPER_ADMIN', 'GERANT', 'COMPTABLE'], true) && ! $u->totp_enabled,
            // Compteurs du menu (pastilles), seulement pour les rôles qui voient ces écrans.
            'app' => \App\Support\AppMode::public(),
            'badges' => \App\Support\AppMode::current() === 'RESTAURANT' && $u->hasRole('GERANT', 'COMPTABLE', 'AUDITEUR') ? [
                'unpaid' => app(UnpaidController::class)->rows()->where('remind_today', true)->count(),
                'expenses' => \App\Models\Expense::where('status', 'SOUMISE')->count(),
                'events' => \App\Models\Event::whereBetween('event_date', [today(), today()->addDays(7)])->where('status', 'CONFIRME')->count(),
            ] : null,
        ];
    }

    public function logout(Request $request)
    {
        Audit::log('logout', $request->user(), null, []);
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        return response()->noContent();
    }

    public function mfaSetup(Request $request, Google2FA $g2fa)
    {
        $user = $request->user();
        abort_if($user->totp_enabled, 409, '2FA déjà activée');
        $secret = $g2fa->generateSecretKey(32);
        $request->session()->put('mfa_setup_secret', $secret);
        return [
            'secret' => $secret,
            'otpauth_url' => $g2fa->getQRCodeUrl(config('app.name'), $user->email, $secret),
        ];
    }

    public function mfaEnable(Request $request, Google2FA $g2fa)
    {
        $data = $request->validate(['code' => 'required|digits:6']);
        $secret = $request->session()->pull('mfa_setup_secret');
        abort_unless($secret, 400, 'Recommencez la configuration');
        if (! $g2fa->verifyKey($secret, $data['code'], 1)) {
            throw ValidationException::withMessages(['code' => 'Code incorrect.']);
        }
        $user = $request->user();
        $user->forceFill(['totp_secret' => $secret, 'totp_enabled' => true])->save();
        Audit::log('mfa_enabled', $user, null, []);
        return $this->me($request);
    }
}
