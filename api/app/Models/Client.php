<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Client extends Model
{
    protected $guarded = ['id'];
    protected $casts = ["whatsapp_consent" => "boolean"];
    public function sales() { return $this->hasMany(Sale::class); }
    public function events() { return $this->hasMany(Event::class); }
}
