<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Sale extends Model
{
    protected $guarded = ['id'];
    protected $casts = ["sold_at" => "datetime"];
    public function items() { return $this->hasMany(SaleItem::class); }
    public function payments() { return $this->hasMany(Payment::class); }
    public function client() { return $this->belongsTo(Client::class); }
    public function cashier() { return $this->belongsTo(User::class, "cashier_id"); }
    public function reminders() { return $this->hasMany(Reminder::class); }
}
