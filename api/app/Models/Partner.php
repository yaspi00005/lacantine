<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Partner extends Model
{
    protected $fillable = ['name', 'address', 'phone', 'contact', 'active'];
    protected $casts = ['active' => 'boolean'];

    public function users() { return $this->hasMany(User::class); }
}
