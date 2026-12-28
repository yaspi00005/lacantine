<?php

namespace Database\Seeders;

use App\Models\Client;
use App\Models\MenuEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Données de démonstration (développement) : installation en mode Restaurant.
        // En production, une installation neuve se configure avec l'assistant (php artisan app:setup-token).
        Setting::put('app_mode', 'RESTAURANT');
        Setting::put('org_name', Setting::get('org_name', 'Mon Restaurant'));
        // Compte propriétaire : le mot de passe est affiché une seule fois, à changer et 2FA à activer.
        $password = env('ADMIN_PASSWORD') ?: Str::password(16);
        User::firstOrCreate(['email' => env('ADMIN_EMAIL', 'admin@exemple.com')], [
            'name' => 'Propriétaire', 'role' => 'SUPER_ADMIN', 'password' => $password,
        ]);
        $this->command?->warn("Super-admin créé. Mot de passe : $password (à noter et changer)");

        foreach ([
            ['Riz au gras', 1500, 'DEJEUNER'], ['Poulet yassa', 2000, 'DEJEUNER'], ['Poisson braisé', 2500, 'DEJEUNER'],
            ['Jus de bissap', 500, 'DEJEUNER'], ['Eau minérale', 300, 'DEJEUNER'], ['Salade de fruits', 700, 'DEJEUNER'],
            ['Café + pain beurre', 600, 'PETIT_DEJEUNER'], ['Omelette complète', 1000, 'PETIT_DEJEUNER'],
            ['Dégué petit', 300, 'DEGUE'], ['Dégué moyen', 500, 'DEGUE'], ['Dégué litre', 1500, 'DEGUE'],
        ] as [$name, $price, $rubrique]) {
            Product::firstOrCreate(['name' => $name, 'rubrique' => $rubrique], ['price' => $price]);
        }

        Client::firstOrCreate(['name' => 'Société Exemple SARL'], ['phone' => '+221770000000', 'whatsapp_consent' => true]);

        MenuEntry::firstOrCreate(['name' => 'Poulet yassa', 'weekday' => 1], [
            'description' => 'Riz blanc, oignons citronnés', 'allergens' => 'Moutarde', 'price' => 2000,
            'section' => 'PLATS', 'published' => true,
        ]);
    }
}
