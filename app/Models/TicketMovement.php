<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Mouvement de tickets : jamais modifié ni supprimé, une erreur se corrige par un mouvement inverse. */
class TicketMovement extends Model
{
    protected $fillable = ['agent_id', 'type', 'quantity', 'ticket_value', 'allocation_id', 'partner_id', 'meal_id', 'user_id', 'note'];

    public function agent() { return $this->belongsTo(Agent::class); }
    public function partner() { return $this->belongsTo(Partner::class); }
    public function cancellation() { return $this->hasOne(TicketMovement::class, 'meal_id'); }
}
