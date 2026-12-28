<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Restaurants partenaires de l'entreprise (mode Tickets).
        Schema::create('partners', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('address')->nullable();
            $t->string('phone', 30)->nullable();
            $t->string('contact')->nullable();
            $t->boolean('active')->default(true);
            $t->timestamps();
        });

        // Rôle en texte (et non plus liste fermée) pour ajouter PARTENAIRE ; lien du compte vers son restaurant.
        Schema::table('users', function (Blueprint $t) {
            $t->string('role', 20)->default('CAISSIER')->change();
            $t->foreignId('partner_id')->nullable()->constrained();
        });

        // Agents (personnel bénéficiaire) : QR personnel + PIN haché.
        Schema::create('agents', function (Blueprint $t) {
            $t->id();
            $t->string('matricule', 40)->nullable()->unique();
            $t->string('first_name', 80);
            $t->string('last_name', 80);
            $t->string('phone', 30)->nullable();
            $t->string('department', 80)->nullable();
            $t->boolean('active')->default(true);
            $t->string('qr_token', 64)->unique();
            $t->string('pin_hash')->nullable();
            $t->unsignedTinyInteger('pin_failures')->default(0);
            $t->timestamp('pin_locked_until')->nullable();
            $t->timestamps();
        });

        // Dotation mensuelle : une seule par mois.
        Schema::create('allocations', function (Blueprint $t) {
            $t->id();
            $t->string('period', 7)->unique(); // AAAA-MM
            $t->unsignedSmallInteger('tickets_per_agent');
            $t->unsignedInteger('ticket_value');
            $t->unsignedInteger('agents_count');
            $t->foreignId('created_by')->constrained('users');
            $t->timestamp('closed_at')->nullable();
            $t->timestamps();
        });

        // Registre unique des mouvements : le solde d'un agent est la somme de ses quantités.
        Schema::create('ticket_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('agent_id')->constrained();
            $t->enum('type', ['CREDIT', 'MEAL', 'CANCEL', 'EXPIRE', 'TRANSFER_IN', 'TRANSFER_OUT', 'CORRECTION']);
            $t->integer('quantity');           // + crédit, − débit
            $t->unsignedInteger('ticket_value'); // valeur unitaire au moment du mouvement
            $t->foreignId('allocation_id')->nullable()->constrained();
            $t->foreignId('partner_id')->nullable()->constrained();
            $t->foreignId('meal_id')->nullable()->constrained('ticket_movements'); // annulation : repas visé
            $t->foreignId('user_id')->nullable()->constrained();
            $t->string('note')->nullable();
            $t->timestamps();
            $t->index(['agent_id', 'type']);
            $t->index(['partner_id', 'created_at']);
        });

        // Relevé mensuel par partenaire (réglé après la fin du mois).
        Schema::create('partner_statements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('partner_id')->constrained();
            $t->string('period', 7);
            $t->unsignedInteger('tickets');
            $t->unsignedInteger('amount');
            $t->timestamp('paid_at')->nullable();
            $t->string('payment_ref')->nullable();
            $t->foreignId('paid_by')->nullable()->constrained('users');
            $t->timestamps();
            $t->unique(['partner_id', 'period']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('partner_statements');
        Schema::dropIfExists('ticket_movements');
        Schema::dropIfExists('allocations');
        Schema::dropIfExists('agents');
        Schema::table('users', fn (Blueprint $t) => $t->dropConstrainedForeignId('partner_id'));
        Schema::dropIfExists('partners');
    }
};
