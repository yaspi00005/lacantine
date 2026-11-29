<?php

namespace Tests\Unit;

use App\Support\Money;
use PHPUnit\Framework\TestCase;

class MoneyTest extends TestCase
{
    public function test_sale_total_is_quantity_times_price_minus_discount(): void
    {
        $this->assertSame(4000, Money::saleTotal([['quantity' => 2, 'unit_price' => 1500], ['quantity' => 2, 'unit_price' => 500]]));
        $this->assertSame(3500, Money::saleTotal([['quantity' => 2, 'unit_price' => 2000]], 500));
        $this->assertSame(0, Money::saleTotal([['quantity' => 1, 'unit_price' => 100]], 500));
    }

    public function test_event_total_matches_mockup(): void
    {
        // Maquette : 80 × 7 500 + 40 000 + 15 000 + 30 000 − 25 000 = 660 000
        $options = [['label' => 'Matériel', 'amount' => 40000], ['label' => 'Transport', 'amount' => 15000], ['label' => 'Service', 'amount' => 30000]];
        $this->assertSame(660000, Money::eventTotal(80, 7500, $options, 25000));
        $this->assertSame(['amount' => 433000, 'rate' => 65.6], Money::margin(660000, 227000));
    }

    public function test_fixed_charges_daily_share(): void
    {
        $this->assertSame(10000, Money::dailyShare(300000, 2026, 11)); // novembre = 30 jours
        $this->assertSame(10000, Money::dailyShare(310000, 2026, 12));
    }

    public function test_cash_gap(): void
    {
        $this->assertSame(['expected' => 95000, 'gap' => -2500], Money::cashGap(20000, 100000, 25000, 92500));
    }

    public function test_age_buckets(): void
    {
        $now = new \DateTimeImmutable('2026-11-29');
        $this->assertSame('0-7 j', Money::ageBucket(new \DateTimeImmutable('2026-11-25'), $now));
        $this->assertSame('8-30 j', Money::ageBucket(new \DateTimeImmutable('2026-11-10'), $now));
        $this->assertSame('+30 j', Money::ageBucket(new \DateTimeImmutable('2026-10-01'), $now));
    }

    public function test_whatsapp_link(): void
    {
        $this->assertSame('https://wa.me/221770000000?text=Bonjour%20%C3%A0%20vous', Money::whatsappLink('+221 77 000 00 00', 'Bonjour à vous'));
        $this->expectException(\InvalidArgumentException::class);
        Money::whatsappLink('123', 'x');
    }
}
