<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Event extends Model
{
    protected $guarded = ['id'];
    protected $casts = ["options" => "array", "event_date" => "date"];
    public function client() { return $this->belongsTo(Client::class); }
    public function expenses() { return $this->hasMany(Expense::class); }
    public function payments() { return $this->hasMany(Payment::class); }
    public function reminders() { return $this->hasMany(Reminder::class); }
    public function total(): int { return \App\Support\Money::eventTotal($this->covers, $this->price_per_person, $this->options ?? [], $this->discount); }
}
