<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Contrôle d'accès par rôle (RBAC), vérifié côté serveur. Usage : ->middleware('role:GERANT,COMPTABLE') */
class RequireRole
{
    public function handle(Request $request, Closure $next, string ...$roles)
    {
        $user = $request->user();
        abort_if(! $user || $user->active === false, 401, 'Non connecté');
        abort_unless($roles === [] || $user->hasRole(...$roles), 403, 'Accès refusé');
        return $next($request);
    }
}
