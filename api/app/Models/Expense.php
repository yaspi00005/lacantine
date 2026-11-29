<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Expense extends Model
{
    protected $guarded = ['id'];
    protected $casts = ["spent_on" => "date"];
    protected $hidden = ["receipt_path"];
    protected $appends = ["has_receipt"];
    public function getHasReceiptAttribute(): bool { return $this->receipt_path !== null; }
    public function event() { return $this->belongsTo(Event::class); }
    public function author() { return $this->belongsTo(User::class, "author_id"); }
}
