<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PartnerStatement extends Model
{
    protected $fillable = ['partner_id', 'period', 'tickets', 'amount', 'paid_at', 'payment_ref', 'paid_by'];
    protected $casts = ['paid_at' => 'datetime'];
}
