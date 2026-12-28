<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\ExpenseController;
use App\Http\Controllers\MenuController;
use App\Http\Controllers\SaleController;
use App\Http\Controllers\SetupController;
use App\Http\Controllers\Tickets;
use App\Http\Controllers\UnpaidController;
use Illuminate\Support\Facades\Route;

// --- Public (sans connexion) ---
Route::get('/setup', [SetupController::class, 'status'])->middleware('throttle:60,1');
Route::post('/setup', [SetupController::class, 'store'])->middleware('throttle:5,1');
Route::get('/public/menu', [MenuController::class, 'public'])->middleware(['throttle:60,1', 'mode:RESTAURANT']);

Route::middleware('throttle:login')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/login/mfa', [AuthController::class, 'mfa']);
});

// Espace agent (mode Tickets) : connexion par matricule + PIN, session distincte.
Route::middleware('mode:TICKETS')->prefix('agent')->group(function () {
    Route::post('/login', [Tickets\AgentPortalController::class, 'login'])->middleware('throttle:10,1');
    Route::middleware('agent')->group(function () {
        Route::get('/me', [Tickets\AgentPortalController::class, 'me']);
        Route::post('/logout', [Tickets\AgentPortalController::class, 'logout']);
        Route::post('/orders', [Tickets\AgentPortalController::class, 'order'])->middleware('throttle:20,1');
        Route::post('/orders/{order}/cancel', [Tickets\AgentPortalController::class, 'cancelOrder']);
        Route::get('/colleague', [Tickets\AgentPortalController::class, 'colleague'])->middleware('throttle:30,1');
        Route::post('/transfer', [Tickets\AgentPortalController::class, 'transfer'])->middleware('throttle:10,1');
        Route::post('/pin', [Tickets\AgentPortalController::class, 'changePin'])->middleware('throttle:10,1');
    });
});

// --- Connecté (session Sanctum + jeton CSRF) ---
Route::middleware(['auth:sanctum', 'role'])->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/mfa/setup', [AuthController::class, 'mfaSetup']);
    Route::post('/mfa/enable', [AuthController::class, 'mfaEnable']);
    Route::get('/settings', [SetupController::class, 'settings'])->middleware('role:SUPER_ADMIN');
    Route::put('/settings', [SetupController::class, 'updateSettings'])->middleware('role:SUPER_ADMIN');

    // --- Mode Restaurant uniquement ---
    Route::middleware('mode:RESTAURANT')->group(function () {

        Route::get('/dashboard', DashboardController::class)->middleware('role:GERANT,COMPTABLE,AUDITEUR');

        // Ventes du jour
        Route::get('/products', [SaleController::class, 'products']);
        Route::get('/sales', [SaleController::class, 'index'])->middleware('role:CAISSIER,GERANT,COMPTABLE,AUDITEUR');
        Route::post('/sales', [SaleController::class, 'store'])->middleware('role:CAISSIER,GERANT');
        Route::get('/closures/preview', [SaleController::class, 'closurePreview'])->middleware('role:CAISSIER,GERANT');
        Route::post('/closures', [SaleController::class, 'close'])->middleware('role:CAISSIER,GERANT');
        Route::post('/closures/{closure}/reopen', [SaleController::class, 'reopen'])->middleware('role:GERANT');

        // Traiteur
        Route::get('/events', [EventController::class, 'index'])->middleware('role:GERANT,COMPTABLE,AUDITEUR');
        Route::get('/events/{event}', [EventController::class, 'show'])->middleware('role:GERANT,COMPTABLE,AUDITEUR');
        Route::post('/events', [EventController::class, 'store'])->middleware('role:GERANT');
        Route::put('/events/{event}', [EventController::class, 'update'])->middleware('role:GERANT');
        Route::post('/events/{event}/status', [EventController::class, 'status'])->middleware('role:GERANT');

        // Dépenses
        Route::get('/expenses', [ExpenseController::class, 'index'])->middleware('role:ACHATS,GERANT,COMPTABLE,AUDITEUR');
        Route::post('/expenses', [ExpenseController::class, 'store'])->middleware('role:ACHATS,GERANT,COMPTABLE');
        Route::post('/expenses/{expense}/status', [ExpenseController::class, 'status'])->middleware('role:ACHATS,GERANT,COMPTABLE');
        Route::get('/expenses/{expense}/receipt', [ExpenseController::class, 'receipt'])->middleware('role:ACHATS,GERANT,COMPTABLE,AUDITEUR');

        // Impayés et relances WhatsApp
        Route::get('/unpaid', [UnpaidController::class, 'index'])->middleware('role:GERANT,COMPTABLE,AUDITEUR');
        Route::post('/unpaid/remind', [UnpaidController::class, 'remind'])->middleware(['role:GERANT,COMPTABLE', 'throttle:30,1']);
        Route::post('/unpaid/pay', [UnpaidController::class, 'pay'])->middleware('role:GERANT,COMPTABLE,CAISSIER');

        // Menus (administration)
        Route::get('/menus', [MenuController::class, 'index'])->middleware('role:GERANT');
        Route::post('/menus', [MenuController::class, 'store'])->middleware('role:GERANT');
        Route::put('/menus/{menu}', [MenuController::class, 'update'])->middleware('role:GERANT');
        Route::delete('/menus/{menu}', [MenuController::class, 'destroy'])->middleware('role:GERANT');

        // Clients, catalogue
        Route::get('/clients', [AdminController::class, 'clients']);
        Route::post('/clients', [AdminController::class, 'storeClient'])->middleware('role:GERANT,COMPTABLE,CAISSIER');
        Route::post('/products', [AdminController::class, 'storeProduct'])->middleware('role:GERANT');
    });

    // --- Mode Tickets uniquement ---
    Route::middleware('mode:TICKETS')->prefix('tickets')->group(function () {
        Route::middleware('role:GERANT,AUDITEUR')->group(function () {
            Route::get('/dashboard', [Tickets\StatementController::class, 'dashboard']);
            Route::get('/agents', [Tickets\AgentController::class, 'index']);
            Route::get('/agents/{agent}', [Tickets\AgentController::class, 'history']);
            Route::get('/allocations', [Tickets\AllocationController::class, 'index']);
            Route::get('/allocations/preview', [Tickets\AllocationController::class, 'preview']);
            Route::get('/partners', [Tickets\PartnerController::class, 'index']);
            Route::get('/statements', [Tickets\StatementController::class, 'index']);
            Route::get('/statements/{partner}', [Tickets\StatementController::class, 'show']);
        });
        Route::middleware('role:GERANT')->group(function () {
            Route::post('/agents', [Tickets\AgentController::class, 'store']);
            Route::put('/agents/{agent}', [Tickets\AgentController::class, 'update']);
            Route::post('/agents/import', [Tickets\AgentController::class, 'import']);
            Route::post('/agents/pins', [Tickets\AgentController::class, 'pins']);
            Route::post('/agents/cards', [Tickets\AgentController::class, 'cards']);
            Route::post('/agents/{agent}/qr', [Tickets\AgentController::class, 'renewQr']);
            Route::post('/agents/{agent}/correction', [Tickets\AgentController::class, 'correct']);
            Route::post('/allocations', [Tickets\AllocationController::class, 'store']);
            Route::post('/partners', [Tickets\PartnerController::class, 'store']);
            Route::put('/partners/{partner}', [Tickets\PartnerController::class, 'update']);
            Route::post('/statements/{partner}/pay', [Tickets\StatementController::class, 'pay']);
        });
        // Restaurant partenaire : validation des repas (PIN limité en essais).
        Route::middleware('role:PARTENAIRE')->group(function () {
            Route::post('/scan', [Tickets\MealController::class, 'scan'])->middleware('throttle:60,1');
            Route::post('/meals', [Tickets\MealController::class, 'store'])->middleware('throttle:30,1');
            Route::get('/meals', [Tickets\MealController::class, 'index']);
            Route::post('/meals/{meal}/cancel', [Tickets\MealController::class, 'cancel']);
            Route::get('/orders', [Tickets\MealController::class, 'orders']);
            Route::post('/orders/{order}/serve', [Tickets\MealController::class, 'serve']);
            Route::post('/orders/{order}/refuse', [Tickets\MealController::class, 'refuse']);
        });
    });

    // Administration
    Route::middleware('role:SUPER_ADMIN')->group(function () {
        Route::get('/users', [AdminController::class, 'users']);
        Route::post('/users', [AdminController::class, 'storeUser']);
        Route::patch('/users/{user}', [AdminController::class, 'updateUser']);
    });
    Route::get('/audit', [AdminController::class, 'audit'])->middleware('role:AUDITEUR');
});
