<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Agent extends Model
{
    protected $fillable = ['matricule', 'first_name', 'last_name', 'phone', 'department', 'active'];
    protected $hidden = ['pin_hash', 'qr_token', 'phone_key'];
    protected $casts = ['active' => 'boolean', 'pin_locked_until' => 'datetime'];
    protected $appends = ['name', 'has_pin'];

    protected static function booted(): void
    {
        static::saving(fn (Agent $a) => $a->phone_key = self::phoneKey($a->phone));
        static::creating(fn (Agent $a) => $a->qr_token ??= Str::random(40));
    }

    public function movements() { return $this->hasMany(TicketMovement::class); }
    public function getNameAttribute(): string { return trim("$this->first_name $this->last_name"); }
    public function getHasPinAttribute(): bool { return (bool) $this->pin_hash; }
    /** 8 derniers chiffres : +221 77 123 45 67, 771234567 et 77 123 45 67 donnent la même clé. */
    public static function phoneKey(?string $phone): ?string
    {
        $d = preg_replace('/\D/', '', (string) $phone);
        return strlen($d) >= 8 ? substr($d, -8) : null;
    }

    public function balance(): int { return (int) $this->movements()->sum('quantity'); }
    /** Tickets réservés par des commandes non encore servies. */
    public function reserved(): int { return (int) MealOrder::where('agent_id', $this->id)->where('status', 'PENDING')->whereDate('for_date', '>=', today())->sum('quantity'); }
    public function available(): int { return $this->balance() - $this->reserved(); }

    /** Vérifie le PIN : 5 erreurs bloquent 15 minutes. Retourne null si correct, sinon le message d'erreur. */
    public function checkPin(string $pin): ?string
    {
        if ($this->pin_locked_until?->isFuture()) return 'Trop d\'essais : PIN bloqué 15 minutes.';
        if (! $this->pin_hash) return 'Aucun PIN défini : contactez le gestionnaire.';
        if (\Illuminate\Support\Facades\Hash::check($pin, $this->pin_hash)) {
            if ($this->pin_failures) $this->forceFill(['pin_failures' => 0])->save();
            return null;
        }
        $fails = $this->pin_failures + 1;
        $this->forceFill(['pin_failures' => $fails >= 5 ? 0 : $fails, 'pin_locked_until' => $fails >= 5 ? now()->addMinutes(15) : null])->save();
        return $fails >= 5 ? 'PIN incorrect. PIN bloqué 15 minutes.' : 'PIN incorrect ('.(5 - $fails).' essai(s) restant(s)).';
    }
}
