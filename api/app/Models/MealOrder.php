<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MealOrder extends Model
{
    protected $fillable = ['agent_id', 'partner_id', 'for_date', 'quantity', 'note', 'status', 'meal_id'];
    protected $casts = ['for_date' => 'date:Y-m-d'];

    public function agent() { return $this->belongsTo(Agent::class); }
    public function partner() { return $this->belongsTo(Partner::class); }
}
