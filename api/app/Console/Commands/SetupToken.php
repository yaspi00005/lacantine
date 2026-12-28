<?php

namespace App\Console\Commands;

use App\Models\Setting;
use App\Support\AppMode;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class SetupToken extends Command
{
    protected $signature = 'app:setup-token';
    protected $description = "Génère le jeton demandé par l'assistant de première utilisation";

    public function handle(): int
    {
        if (AppMode::configured()) {
            $this->error('Application déjà configurée : aucun jeton nécessaire.');
            return self::FAILURE;
        }
        $token = strtoupper(implode('-', str_split(Str::random(12), 4)));
        Setting::put('setup_token_hash', Hash::make($token));
        $this->info("Jeton d'installation : $token");
        $this->line("Ouvrez le site et saisissez ce jeton dans l'assistant. Il n'est valable qu'une fois.");
        return self::SUCCESS;
    }
}
