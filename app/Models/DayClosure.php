<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DayClosure extends Model
{
    protected $guarded = ['id'];
    protected $casts = ["day" => "date"];
}
