<?php

namespace Tests\Feature;

use App\Models\Agent;
use App\Models\Partner;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AgentPortalTest extends TestCase
{
    use RefreshDatabase;

    private Agent $awa;
    private Partner $partner;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['app_mode' => 'TICKETS', 'ticket_value' => 1000, 'monthly_allocation' => 10, 'leftover' => 'REPORT', 'transfer_allowed' => '1'] as $k => $v) Setting::put($k, $v);
        $g = User::create(['name' => 'G', 'email' => 'g@x.com', 'password' => 'MotDePasse-Solide-2026', 'role' => 'GERANT']);
        $this->partner = Partner::create(['name' => 'Resto A']);
        $this->awa = Agent::create(['matricule' => 'M1', 'first_name' => 'Awa', 'last_name' => 'Diop', 'phone' => '+221 77 123 45 67']);
        $this->awa->forceFill(['pin_hash' => Hash::make('2580')])->save();
        Agent::create(['matricule' => 'M2', 'first_name' => 'Moussa', 'last_name' => 'Kane']);
        $this->actingAs($g)->postJson('/api/tickets/allocations')->assertCreated();
        auth()->forgetGuards();
        $this->withHeader('Referer', 'http://localhost/'); // requête SPA (session Sanctum)
    }

    public function test_login_order_served_by_partner_and_transfer(): void
    {
        $this->postJson('/api/agent/me')->assertStatus(405);
        $this->getJson('/api/agent/me')->assertUnauthorized();
        $this->postJson('/api/agent/login', ['login' => 'M1', 'pin' => '0000'])->assertStatus(422);
        $this->postJson('/api/agent/login', ['login' => 'M1', 'pin' => '2580'])->assertOk()->assertJson(['available' => 10, 'transfer_allowed' => true]);

        $order = $this->postJson('/api/agent/orders', ['partner_id' => $this->partner->id, 'for_date' => today()->toDateString(), 'quantity' => 3, 'pin' => '2580'])->assertCreated()->json('id');
        $this->getJson('/api/agent/me')->assertJson(['balance' => 10, 'reserved' => 3, 'available' => 7]);
        $this->postJson('/api/agent/orders', ['partner_id' => $this->partner->id, 'for_date' => today()->addDays(3)->toDateString(), 'quantity' => 1, 'pin' => '2580'])->assertStatus(422);

        $this->getJson('/api/agent/colleague?matricule=M2')->assertJson(['name' => 'Moussa Kane']);
        $this->postJson('/api/agent/transfer', ['matricule' => 'M2', 'quantity' => 8, 'pin' => '2580'])->assertStatus(422); // 7 disponibles
        $this->postJson('/api/agent/transfer', ['matricule' => 'M2', 'quantity' => 2, 'pin' => '2580'])->assertCreated()->assertJson(['available' => 5]);
        $this->postJson('/api/agent/logout')->assertNoContent();
        $this->getJson('/api/agent/me')->assertUnauthorized();
        $this->postJson('/api/agent/login', ['login' => '77 123 45 67', 'pin' => '2580'])->assertOk(); // par téléphone
        $this->postJson('/api/agent/logout');

        $resto = User::create(['name' => 'R', 'email' => 'r@x.com', 'password' => 'MotDePasse-Solide-2026', 'role' => 'PARTENAIRE', 'partner_id' => $this->partner->id]);
        $this->actingAs($resto)->getJson('/api/tickets/orders')->assertJsonPath('orders.0.quantity', 3);
        $this->actingAs($resto)->postJson("/api/tickets/orders/$order/serve")->assertOk()->assertJson(['status' => 'SERVED']);
        $this->actingAs($resto)->postJson("/api/tickets/orders/$order/serve")->assertStatus(409);
        $this->assertSame(5, $this->awa->balance());
        $this->assertSame(12, Agent::where('matricule', 'M2')->first()->balance());
    }

    public function test_pin_lock_and_pin_change(): void
    {
        for ($i = 0; $i < 5; $i++) $this->postJson('/api/agent/login', ['login' => 'M1', 'pin' => '0000']);
        $this->postJson('/api/agent/login', ['login' => 'M1', 'pin' => '2580'])->assertStatus(422)->assertJsonPath('errors.pin.0', "Trop d'essais : réessayez dans 15 minutes.");
        $this->awa->forceFill(['pin_locked_until' => null])->save();
        $this->postJson('/api/agent/login', ['login' => 'M1', 'pin' => '2580'])->assertOk();
        $this->postJson('/api/agent/pin', ['current' => '2580', 'new' => '1234'])->assertStatus(422); // trop simple
        $this->postJson('/api/agent/pin', ['current' => '2580', 'new' => '7391'])->assertNoContent();
        $this->assertTrue(Hash::check('7391', $this->awa->fresh()->pin_hash));
        Setting::put('transfer_allowed', '0');
        $this->postJson('/api/agent/transfer', ['matricule' => 'M2', 'quantity' => 1, 'pin' => '7391'])->assertForbidden();
    }
}
