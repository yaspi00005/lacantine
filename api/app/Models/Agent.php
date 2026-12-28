<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Agent extends Model
{
    protected $fillable = ['matricule', 'first_name', 'last_name', 'phone', 'department', 'active'];
    protected $hidden = ['pin_hash', 'qr_token'];
    protected $casts = ['active' => 'boolean', 'pin_locked_until' => 'datetime'];
    protected $appends = ['name', 'has_pin'];

    protected static function booted(): void
    {
        static::creating(fn (Agent $a) => $a->qr_token ??= Str::random(40));
    }

    public function movements() { return $this->hasMany(TicketMovement::class); }
    public function getNameAttribute(): string { return trim("$this->first_name $this->last_name"); }
    public function getHasPinAttribute(): bool { return (bool) $this->pin_hash; }
    public function balance(): int { return (int) $this->movements()->sum('quantity'); }
}
