<?php

namespace App\Http\Middleware;

use App\Models\Agent;
use Closure;
use Illuminate\Http\Request;

/** Espace agent : session distincte des comptes utilisateurs (matricule + PIN). */
class AgentSession
{
    public function handle(Request $request, Closure $next)
    {
        $agent = ($id = $request->session()->get('agent_id')) ? Agent::find($id) : null;
        if (! $agent || ! $agent->active) {
            $request->session()->forget('agent_id');
            abort(401, 'Session agent expirée.');
        }
        $request->attributes->set('agent', $agent);
        return $next($request);
    }
}
