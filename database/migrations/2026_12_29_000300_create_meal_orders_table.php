<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Commandes de repas passées par les agents (tickets réservés jusqu'au service).
        Schema::create('meal_orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('agent_id')->constrained();
            $t->foreignId('partner_id')->constrained();
            $t->date('for_date');
            $t->unsignedTinyInteger('quantity');
            $t->string('note', 200)->nullable();
            $t->enum('status', ['PENDING', 'SERVED', 'CANCELLED'])->default('PENDING');
            $t->foreignId('meal_id')->nullable()->constrained('ticket_movements');
            $t->timestamps();
            $t->index(['partner_id', 'for_date', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('meal_orders');
    }
};
