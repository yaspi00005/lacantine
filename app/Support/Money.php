<?php

namespace App\Support;

/** Règles de calcul métier (montants entiers en FCFA). Testées dans tests/Unit/MoneyTest.php. */
final class Money
{
    /** @param array<array{quantity:int,unit_price:int}> $lines */
    public static function saleTotal(array $lines, int $discount = 0): int
    {
        $sum = array_sum(array_map(fn ($l) => $l['quantity'] * $l['unit_price'], $lines));
        return max(0, $sum - $discount);
    }

    /** @param array<array{label:string,amount:int}> $options */
    public static function eventTotal(int $covers, int $pricePerPerson, array $options, int $discount): int
    {
        return max(0, $covers * $pricePerPerson + array_sum(array_column($options, 'amount')) - $discount);
    }

    public static function margin(int $revenue, int $costs): array
    {
        return ['amount' => $revenue - $costs, 'rate' => $revenue === 0 ? 0 : round(($revenue - $costs) / $revenue * 100, 1)];
    }

    /** Charges fixes mensuelles réparties au prorata journalier. */
    public static function dailyShare(int $monthlyTotal, int $year, int $month): int
    {
        return (int) round($monthlyTotal / (int) date('t', mktime(0, 0, 0, $month, 1, $year)));
    }

    public static function cashGap(int $openingFloat, int $cashSales, int $cashExpenses, int $counted): array
    {
        $expected = $openingFloat + $cashSales - $cashExpenses;
        return ['expected' => $expected, 'gap' => $counted - $expected];
    }

    public static function ageBucket(\DateTimeInterface $since, ?\DateTimeInterface $now = null): string
    {
        $days = (int) floor((($now ?? new \DateTimeImmutable())->getTimestamp() - $since->getTimestamp()) / 86400);
        return $days <= 7 ? '0-7 j' : ($days <= 30 ? '8-30 j' : '+30 j');
    }

    /** Lien WhatsApp pré-rempli (wa.me) : gratuit, envoyé depuis le téléphone de l'utilisateur. */
    public static function whatsappLink(string $phone, string $message): string
    {
        $digits = preg_replace('/\D/', '', $phone);
        if (strlen($digits) < 8) {
            throw new \InvalidArgumentException('Numéro WhatsApp invalide');
        }
        return 'https://wa.me/'.$digits.'?text='.rawurlencode($message);
    }

    public static function fcfa(int $n): string
    {
        return number_format($n, 0, ',', ' ').' FCFA';
    }
}
