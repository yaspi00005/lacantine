<?php

namespace App\Support;

use App\Models\Setting;

/** Mode de l'installation, choisi une seule fois à la première utilisation : RESTAURANT ou TICKETS. */
final class AppMode
{
    public const RESTAURANT = 'RESTAURANT';
    public const TICKETS = 'TICKETS';

    public static function current(): ?string
    {
        return Setting::get('app_mode');
    }

    public static function configured(): bool
    {
        return in_array(self::current(), [self::RESTAURANT, self::TICKETS], true);
    }

    /** Règles des tickets (mode TICKETS), fixées dans la configuration. */
    public static function ticketRules(): array
    {
        return [
            'ticket_value' => (int) Setting::get('ticket_value', 0),
            'monthly_allocation' => (int) Setting::get('monthly_allocation', 0),
            'leftover' => Setting::get('leftover', 'EXPIRE'),
            'transfer_allowed' => Setting::get('transfer_allowed', '0') === '1',
        ];
    }

    public static function public(): array
    {
        return ['configured' => self::configured(), 'mode' => self::current(), 'name' => Setting::get('org_name', 'Mon Restaurant')];
    }
}
