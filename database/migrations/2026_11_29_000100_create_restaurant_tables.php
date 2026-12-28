<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Tous les montants sont des entiers en FCFA.
return new class extends Migration
{
    public function up(): void
    {
        $rubriques = ['DEJEUNER', 'PETIT_DEJEUNER', 'DEGUE'];
        $methods = ['ESPECES', 'ORANGE_MONEY', 'WAVE', 'CARTE', 'VIREMENT', 'CREDIT'];

        Schema::create('clients', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('phone', 30)->nullable();
            $t->boolean('whatsapp_consent')->default(false);
            $t->timestamps();
        });

        Schema::create('products', function (Blueprint $t) use ($rubriques) {
            $t->id();
            $t->string('name');
            $t->unsignedInteger('price');
            $t->enum('rubrique', $rubriques);
            $t->boolean('active')->default(true);
            $t->timestamps();
        });

        Schema::create('sales', function (Blueprint $t) use ($rubriques, $methods) {
            $t->id();
            $t->string('number')->unique();
            $t->enum('rubrique', $rubriques);
            $t->dateTime('sold_at');
            $t->enum('method', $methods);
            $t->unsignedInteger('total');
            $t->unsignedInteger('discount')->default(0);
            $t->string('discount_reason')->nullable();
            $t->foreignId('client_id')->nullable()->constrained();
            $t->foreignId('cashier_id')->constrained('users');
            $t->timestamps();
            $t->index('sold_at');
        });

        Schema::create('sale_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_id')->constrained()->cascadeOnDelete();
            $t->string('label');
            $t->unsignedInteger('quantity');
            $t->unsignedInteger('unit_price');
        });

        Schema::create('day_closures', function (Blueprint $t) use ($rubriques) {
            $t->id();
            $t->date('day');
            $t->enum('rubrique', $rubriques);
            $t->unsignedInteger('opening_float');
            $t->integer('expected');
            $t->integer('counted');
            $t->integer('gap');
            $t->string('justification')->nullable();
            $t->foreignId('closed_by')->constrained('users');
            $t->timestamps();
            $t->unique(['day', 'rubrique']);
        });

        Schema::create('events', function (Blueprint $t) {
            $t->id();
            $t->string('number')->unique();
            $t->foreignId('client_id')->constrained();
            $t->enum('type', ['PAUSE_CAFE', 'DEJEUNER', 'FORFAIT', 'COCKTAIL']);
            $t->date('event_date');
            $t->unsignedInteger('covers');
            $t->unsignedInteger('price_per_person');
            $t->json('options')->nullable(); // [{label, amount}]
            $t->unsignedInteger('discount')->default(0);
            $t->string('discount_reason')->nullable();
            $t->unsignedInteger('deposit')->default(0);
            $t->enum('status', ['DEVIS', 'CONFIRME', 'REALISE', 'FACTURE', 'SOLDE', 'ANNULE'])->default('DEVIS');
            $t->timestamps();
        });

        Schema::create('payments', function (Blueprint $t) use ($methods) {
            $t->id();
            $t->unsignedInteger('amount');
            $t->enum('method', $methods);
            $t->dateTime('paid_at');
            $t->foreignId('sale_id')->nullable()->constrained();
            $t->foreignId('event_id')->nullable()->constrained();
            $t->foreignId('user_id')->constrained();
            $t->timestamps();
        });

        Schema::create('expenses', function (Blueprint $t) use ($methods) {
            $t->id();
            $t->enum('category', ['ACHAT_JOUR', 'ACHAT_TRAITEUR', 'ACHAT_EXTRA', 'LOYER', 'PRET', 'SALAIRE', 'EXTRA_SERVICE']);
            $t->string('supplier');
            $t->unsignedInteger('amount');
            $t->date('spent_on');
            $t->enum('method', array_values(array_diff($methods, ['CREDIT'])));
            $t->enum('status', ['BROUILLON', 'SOUMISE', 'VALIDEE', 'PAYEE', 'REJETEE', 'ANNULEE'])->default('BROUILLON');
            $t->text('note')->nullable();
            $t->string('reject_reason')->nullable();
            $t->string('receipt_path')->nullable(); // disque privé, jamais public
            $t->foreignId('event_id')->nullable()->constrained();
            $t->foreignId('author_id')->constrained('users');
            $t->timestamps();
            $t->index('spent_on');
        });

        Schema::create('reminders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('client_id')->constrained();
            $t->foreignId('sale_id')->nullable()->constrained();
            $t->foreignId('event_id')->nullable()->constrained();
            $t->foreignId('user_id')->constrained();
            $t->text('message');
            $t->timestamps();
        });

        Schema::create('menu_entries', function (Blueprint $t) use ($rubriques) {
            $t->id();
            $t->string('name');
            $t->string('description')->nullable();
            $t->string('allergens')->nullable();
            $t->unsignedInteger('price');
            $t->enum('section', ['PLATS', 'BOISSONS_DESSERTS']);
            $t->enum('service', $rubriques)->default('DEJEUNER');
            $t->unsignedTinyInteger('weekday')->nullable(); // 0 = dimanche : menu récurrent
            $t->date('menu_date')->nullable();               // menu ponctuel
            $t->boolean('published')->default(false);
            $t->boolean('sold_out')->default(false);
            $t->timestamps();
        });

        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained();
            $t->string('action', 60);
            $t->string('entity', 60);
            $t->unsignedBigInteger('entity_id')->nullable();
            $t->json('before')->nullable();
            $t->json('after')->nullable();
            $t->string('ip', 45)->nullable();
            $t->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        foreach (['audit_logs', 'menu_entries', 'reminders', 'expenses', 'payments', 'events', 'day_closures', 'sale_items', 'sales', 'products', 'clients'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
