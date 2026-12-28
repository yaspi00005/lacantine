<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class SetupTest extends TestCase
{
    use RefreshDatabase;

    private function token(): string
    {
        Artisan::call('app:setup-token');
        preg_match('/([A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})/', strtoupper(Artisan::output()), $m);
        return $m[1];
    }

    private function payload(array $extra = []): array
    {
        return array_merge([
            'mode' => 'RESTAURANT', 'org_name' => 'Chez Awa', 'owner_name' => 'Awa Diop', 'owner_email' => 'awa@exemple.com',
            'owner_password' => 'MotDePasse-Solide-2026', 'owner_password_confirmation' => 'MotDePasse-Solide-2026',
        ], $extra);
    }

    public function test_fresh_install_requires_valid_token_and_configures_once(): void
    {
        $this->getJson('/api/setup')->assertJson(['configured' => false]);
        $token = $this->token();

        $this->postJson('/api/setup', $this->payload(['setup_token' => 'FAUX-FAUX-FAUX']))->assertStatus(422);
        $this->assertFalse(User::exists());

        $this->withHeader('Origin', 'http://localhost')->postJson('/api/setup', $this->payload(['setup_token' => strtolower($token)]))->assertCreated();
        $this->assertSame('SUPER_ADMIN', User::first()->role);
        $this->getJson('/api/setup')->assertJson(['configured' => true, 'mode' => 'RESTAURANT', 'name' => 'Chez Awa']);
        $this->assertNull(Setting::get('setup_token_hash')); // jeton à usage unique

        $this->postJson('/api/setup', $this->payload(['setup_token' => $token, 'owner_email' => 'pirate@exemple.com']))->assertStatus(409);
        $this->assertSame(1, User::count());
    }

    public function test_tickets_mode_requires_ticket_rules_and_closes_restaurant_features(): void
    {
        $token = $this->token();
        $this->postJson('/api/setup', $this->payload(['setup_token' => $token, 'mode' => 'TICKETS']))
            ->assertStatus(422)->assertJsonValidationErrors(['ticket_value', 'monthly_allocation', 'leftover']);

        $this->postJson('/api/setup', $this->payload(['setup_token' => $token, 'mode' => 'TICKETS', 'ticket_value' => 1500, 'monthly_allocation' => 22, 'leftover' => 'REPORT', 'transfer_allowed' => true]))->assertCreated();

        $admin = User::first();
        $this->actingAs($admin)->getJson('/api/settings')->assertJsonPath('tickets.ticket_value', 1500)->assertJsonPath('tickets.leftover', 'REPORT');
        $this->actingAs($admin)->getJson('/api/dashboard')->assertNotFound();
        $this->actingAs($admin)->getJson('/api/sales')->assertNotFound();
        $this->getJson('/api/public/menu')->assertNotFound();
        $this->actingAs($admin)->postJson('/api/users', ['name' => 'C', 'email' => 'c@exemple.com', 'role' => 'CAISSIER', 'password' => 'MotDePasse-Solide-2026'])->assertStatus(422);
    }
}
