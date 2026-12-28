<?php

use App\Http\Middleware\RequireMode;
use App\Http\Middleware\RequireRole;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->statefulApi();               // sessions + CSRF Sanctum pour l'application web
        $middleware->trustProxies(at: '*');       // derrière le proxy de l'hébergeur (HTTPS)
        $middleware->append(SecurityHeaders::class);
        $middleware->alias(['role' => RequireRole::class, 'mode' => RequireMode::class, 'agent' => \App\Http\Middleware\AgentSession::class]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
