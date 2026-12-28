<?php

namespace Tests\Feature;

use App\Models\Agent;
use App\Models\Partner;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class TicketsTest extends TestCase
{
    use RefreshDatabase;

    private User $gestion;
    private User $resto;
    private Partner $partner;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-10 12:00:00');
        foreach (['app_mode' => 'TICKETS', 'ticket_value' => 1000, 'monthly_allocation' => 20, 'leftover' => 'EXPIRE'] as $k => $v) Setting::put($k, $v);
        $this->gestion = User::create(['name' => 'G', 'email' => 'g@x.com', 'password' => 'MotDePasse-Solide-2026', 'role' => 'GERANT']);
        $this->partner = Partner::create(['name' => 'Resto A']);
        $this->resto = User::create(['name' => 'R', 'email' => 'r@x.com', 'password' => 'MotDePasse-Solide-2026', 'role' => 'PARTENAIRE', 'partner_id' => $this->partner->id]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function agentWithPin(): array
    {
        $a = Agent::create(['first_name' => 'Awa', 'last_name' => 'Diop']);
        $pin = $this->actingAs($this->gestion)->postJson('/api/tickets/agents/pins', ['ids' => [$a->id]])->json('0.pin');
        return [$a->fresh(), $pin];
    }

    public function test_allocation_meal_with_pin_and_statement(): void
    {
        [$a, $pin] = $this->agentWithPin();
        $this->actingAs($this->gestion)->postJson('/api/tickets/allocations')->assertCreated();
        $this->actingAs($this->gestion)->postJson('/api/tickets/allocations')->assertStatus(409); // une seule par mois
        $this->assertSame(20, $a->balance());

        $this->actingAs($this->resto)->postJson('/api/tickets/scan', ['token' => $a->qr_token])->assertJson(['name' => 'Awa Diop', 'balance' => 20]);
        $this->actingAs($this->resto)->postJson('/api/tickets/meals', ['token' => $a->qr_token, 'quantity' => 2, 'pin' => $pin === '0000' ? '1111' : '0000'])->assertStatus(422);
        $this->actingAs($this->resto)->postJson('/api/tickets/meals', ['token' => $a->qr_token, 'quantity' => 2, 'pin' => $pin])->assertCreated()->assertJson(['balance' => 18]);
        $this->actingAs($this->resto)->postJson('/api/tickets/meals', ['token' => $a->qr_token, 'quantity' => 10, 'pin' => $pin])->assertCreated();
        $this->actingAs($this->resto)->postJson('/api/tickets/meals', ['token' => $a->qr_token, 'quantity' => 9, 'pin' => $pin])->assertStatus(422); // solde 8

        $this->actingAs($this->gestion)->getJson('/api/tickets/statements?period=2026-11')->assertJsonPath('rows.0.tickets', 12)->assertJsonPath('rows.0.amount', 12000);
        $this->actingAs($this->gestion)->postJson("/api/tickets/statements/{$this->partner->id}/pay", ['period' => '2026-11'])->assertStatus(422); // mois non terminé

        Carbon::setTestNow('2026-12-02 09:00:00');
        $this->actingAs($this->gestion)->postJson("/api/tickets/statements/{$this->partner->id}/pay", ['period' => '2026-11', 'payment_ref' => 'VIR-1'])->assertSuccessful()->assertJson(['amount' => 12000]);
        $this->actingAs($this->gestion)->postJson('/api/tickets/allocations')->assertCreated();
        $this->assertSame(20, $a->balance()); // reste de novembre expiré, nouvelle dotation
    }

    public function test_pin_lock_cancel_rules_and_roles(): void
    {
        [$a, $pin] = $this->agentWithPin();
        $this->actingAs($this->gestion)->postJson('/api/tickets/allocations')->assertCreated();
        $wrong = $pin === '0000' ? '1111' : '0000';
        for ($i = 0; $i < 5; $i++) $this->actingAs($this->resto)->postJson('/api/tickets/meals', ['token' => $a->qr_token, 'quantity' => 1, 'pin' => $wrong]);
        $this->actingAs($this->resto)->postJson('/api/tickets/meals', ['token' => $a->qr_token, 'quantity' => 1, 'pin' => $pin])->assertStatus(423);
        $this->actingAs($this->gestion)->postJson('/api/tickets/agents/pins', ['ids' => [$a->id]]); // le gestionnaire débloque
        $pin = $this->actingAs($this->gestion)->postJson('/api/tickets/agents/pins', ['ids' => [$a->id]])->json('0.pin');

        $meal = $this->actingAs($this->resto)->postJson('/api/tickets/meals', ['token' => $a->qr_token, 'quantity' => 1, 'pin' => $pin])->json('meal.id');
        $other = User::create(['name' => 'B', 'email' => 'b@x.com', 'password' => 'MotDePasse-Solide-2026', 'role' => 'PARTENAIRE', 'partner_id' => Partner::create(['name' => 'Resto B'])->id]);
        $this->actingAs($other)->postJson("/api/tickets/meals/$meal/cancel")->assertNotFound();
        $this->actingAs($this->resto)->postJson("/api/tickets/meals/$meal/cancel")->assertCreated();
        $this->actingAs($this->resto)->postJson("/api/tickets/meals/$meal/cancel")->assertStatus(409);
        $this->assertSame(20, $a->balance());

        $this->actingAs($this->gestion)->postJson('/api/tickets/meals', ['token' => $a->qr_token, 'quantity' => 1, 'pin' => $pin])->assertForbidden();
        $this->actingAs($this->resto)->getJson('/api/tickets/agents')->assertForbidden();
        Setting::put('app_mode', 'RESTAURANT');
        $this->actingAs($this->gestion)->getJson('/api/tickets/agents')->assertNotFound();
    }

    public function test_csv_import_updates_by_matricule(): void
    {
        $csv = "matricule;prenom;nom;telephone;service\nM1;Awa;Diop;77000;RH\nM2;Moussa;Kane;;Compta\n";
        $file = \Illuminate\Http\UploadedFile::fake()->createWithContent('agents.csv', $csv);
        $this->actingAs($this->gestion)->post('/api/tickets/agents/import', ['file' => $file], ['Accept' => 'application/json'])->assertJson(['created' => 2, 'updated' => 0]);
        $file = \Illuminate\Http\UploadedFile::fake()->createWithContent('agents.csv', "M1;Awa;Ndiaye;77000;RH\n");
        $this->actingAs($this->gestion)->post('/api/tickets/agents/import', ['file' => $file], ['Accept' => 'application/json'])->assertJson(['created' => 0, 'updated' => 1]);
        $this->assertSame('Ndiaye', Agent::where('matricule', 'M1')->value('last_name'));
    }
}
