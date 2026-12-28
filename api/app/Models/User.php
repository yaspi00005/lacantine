<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use Notifiable;

    protected $fillable = ['name', 'email', 'password', 'role', 'active', 'partner_id'];

    protected $hidden = ['password', 'remember_token', 'totp_secret'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',          // bcrypt/argon selon config/hashing.php
            'totp_secret' => 'encrypted',    // secret 2FA chiffré en base
            'totp_enabled' => 'boolean',
            'active' => 'boolean',
            'locked_until' => 'datetime',
        ];
    }

    public function hasRole(string ...$roles): bool
    {
        return $this->role === 'SUPER_ADMIN' || in_array($this->role, $roles, true);
    }
}
