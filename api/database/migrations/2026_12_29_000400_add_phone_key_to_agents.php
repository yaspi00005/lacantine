<?php

use App\Models\Agent;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Clé de recherche du téléphone (8 derniers chiffres) pour la connexion agent.
        Schema::table('agents', fn (Blueprint $t) => $t->string('phone_key', 8)->nullable()->index());
        Agent::whereNotNull('phone')->each(fn ($a) => $a->forceFill(['phone_key' => Agent::phoneKey($a->phone)])->saveQuietly());
    }

    public function down(): void
    {
        Schema::table('agents', fn (Blueprint $t) => $t->dropColumn('phone_key'));
    }
};
