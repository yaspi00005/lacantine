<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Réglages de l'installation (mode choisi à la première utilisation, identité, règles des tickets).
        Schema::create('settings', function (Blueprint $t) {
            $t->string('key', 64)->primary();
            $t->text('value')->nullable();
            $t->timestamps();
        });
        // Installation déjà en service (des comptes existent) : elle reste en mode Restaurant, sans assistant.
        if (DB::table('users')->exists()) {
            $now = now();
            DB::table('settings')->insert([
                ['key' => 'app_mode', 'value' => 'RESTAURANT', 'created_at' => $now, 'updated_at' => $now],
                ['key' => 'org_name', 'value' => 'Mon Restaurant', 'created_at' => $now, 'updated_at' => $now],
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
    }
};
