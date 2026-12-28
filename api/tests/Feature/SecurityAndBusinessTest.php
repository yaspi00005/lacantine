<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Event;
use App\Models\MenuEntry;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class SecurityAndBusinessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        \App\Models\Setting::put('app_mode', 'RESTAURANT');
    }

    private function user(string $role, array $extra = []): User
    {
        return User::create(['name' => $role, 'email' => strtolower($role).'@test.local', 'password' => 'MotDePasse-Solide-2026', 'role' => $role] + $extra);
    }

    public function test_account_locks_after_five_failed_logins(): void
    {
        $this->user('GERANT');
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['email' => 'gerant@test.local', 'password' => 'faux'])->assertStatus(422);
        }
        $this->postJson('/api/login', ['email' => 'gerant@test.local', 'password' => 'MotDePasse-Solide-2026'])
            ->assertStatus(422)->assertJsonPath('errors.email.0', 'Compte bloqué temporairement. Réessayez plus tard.');
    }

    public function test_two_factor_login_requires_valid_code(): void
    {
        $g2fa = new Google2FA();
        $secret = $g2fa->generateSecretKey();
        $u = $this->user('COMPTABLE');
        $u->forceFill(['totp_secret' => $secret, 'totp_enabled' => true])->save();
        $this->withHeader('Origin', 'http://localhost'); // requêtes de l'application web (domaine « stateful »)

        $this->postJson('/api/login', ['email' => $u->email, 'password' => 'MotDePasse-Solide-2026'])->assertJson(['mfa_required' => true]);
        $this->getJson('/api/me')->assertStatus(401); // pas encore connecté
        $this->postJson('/api/login/mfa', ['code' => '000000'])->assertStatus(422);
        $this->postJson('/api/login/mfa', ['code' => $g2fa->getCurrentOtp($secret)])->assertOk()->assertJsonPath('user.role', 'COMPTABLE');
    }

    public function test_role_based_access_is_enforced_server_side(): void
    {
        $caissier = $this->user('CAISSIER');
        $this->actingAs($caissier)->getJson('/api/users')->assertForbidden();
        $this->actingAs($caissier)->getJson('/api/dashboard')->assertForbidden();
    }

    public function test_api_requires_login(): void
    {
        $this->getJson('/api/sales')->assertUnauthorized();
    }

    public function test_sale_prices_come_from_catalog_not_from_client(): void
    {
        $p = Product::create(['name' => 'Riz au gras', 'price' => 1500, 'rubrique' => 'DEJEUNER']);
        $this->actingAs($this->user('CAISSIER'))->postJson('/api/sales', [
            'rubrique' => 'DEJEUNER', 'method' => 'ESPECES',
            'items' => [['product_id' => $p->id, 'quantity' => 2, 'unit_price' => 1]],
        ])->assertCreated()->assertJsonPath('total', 3000);
    }

    public function test_closed_day_refuses_new_sales(): void
    {
        $caissier = $this->user('CAISSIER');
        $p = Product::create(['name' => 'Dégué', 'price' => 500, 'rubrique' => 'DEGUE']);
        $this->actingAs($caissier)->postJson('/api/closures', ['rubrique' => 'DEGUE', 'opening_float' => 0, 'counted' => 0])->assertCreated();
        $this->actingAs($caissier)->postJson('/api/sales', ['rubrique' => 'DEGUE', 'method' => 'ESPECES', 'items' => [['product_id' => $p->id, 'quantity' => 1]]])->assertStatus(423);
    }

    public function test_whatsapp_reminder_returns_prefilled_link_and_is_rate_limited(): void
    {
        $client = Client::create(['name' => 'ONG Z', 'phone' => '+221 77 000 00 00', 'whatsapp_consent' => true]);
        $e = Event::create(['number' => 'DEV-1', 'client_id' => $client->id, 'type' => 'FORFAIT', 'event_date' => now()->subDays(9), 'covers' => 10, 'price_per_person' => 5000, 'status' => 'FACTURE']);
        $gerant = $this->user('GERANT');

        $this->actingAs($gerant)->postJson('/api/unpaid/remind', ['kind' => 'event', 'id' => $e->id])
            ->assertOk()->assertJsonPath('whatsapp_url', fn ($url) => str_starts_with($url, 'https://wa.me/221770000000?text='));
        $this->actingAs($gerant)->postJson('/api/unpaid/remind', ['kind' => 'event', 'id' => $e->id])->assertStatus(429);
    }

    public function test_public_menu_shows_only_published_entries_without_login(): void
    {
        MenuEntry::create(['name' => 'Poulet yassa', 'price' => 2000, 'section' => 'PLATS', 'weekday' => now()->dayOfWeek, 'published' => true]);
        MenuEntry::create(['name' => 'Brouillon', 'price' => 1000, 'section' => 'PLATS', 'weekday' => now()->dayOfWeek, 'published' => false]);
        MenuEntry::create(['name' => 'Spécial', 'price' => 3000, 'section' => 'BOISSONS_DESSERTS', 'menu_date' => today(), 'published' => true]);

        $this->getJson('/api/public/menu')->assertOk()->assertJsonCount(2, 'items')->assertJsonMissing(['name' => 'Brouillon']);
    }

    public function test_cashier_cannot_create_sensitive_expense_and_audit_is_written(): void
    {
        $this->actingAs($this->user('ACHATS'))->postJson('/api/expenses', [
            'category' => 'SALAIRE', 'supplier' => 'X', 'amount' => 1000, 'spent_on' => today()->toDateString(), 'method' => 'ESPECES',
        ])->assertForbidden();

        $this->actingAs($this->user('COMPTABLE'))->postJson('/api/expenses', [
            'category' => 'LOYER', 'supplier' => 'SCI', 'amount' => 300000, 'spent_on' => today()->toDateString(), 'method' => 'VIREMENT',
        ])->assertCreated();
        $this->assertDatabaseHas('audit_logs', ['action' => 'create', 'entity' => 'Expense']);
    }
}
