<?php

use Illuminate\Support\Facades\Route;

// L'application React (build copié dans public/) gère toutes les autres URL.
Route::get('/{any?}', fn () => response()->file(public_path('index.html')))
    ->where('any', '^(?!api|sanctum|up).*$');
