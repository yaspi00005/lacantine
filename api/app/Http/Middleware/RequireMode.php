<?php

namespace App\Http\Middleware;

use App\Support\AppMode;
use Closure;
use Illuminate\Http\Request;

/** Ferme côté serveur les fonctions qui n'appartiennent pas au mode de l'installation. Usage : ->middleware('mode:RESTAURANT') */
class RequireMode
{
    public function handle(Request $request, Closure $next, string $mode)
    {
        abort_unless(AppMode::current() === $mode, 404);
        return $next($request);
    }
}
