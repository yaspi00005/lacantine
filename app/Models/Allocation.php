<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Allocation extends Model
{
    protected $fillable = ['period', 'tickets_per_agent', 'ticket_value', 'agents_count', 'created_by', 'closed_at'];
    protected $casts = ['closed_at' => 'datetime'];
}
