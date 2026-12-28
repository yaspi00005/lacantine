<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MenuEntry extends Model
{
    protected $guarded = ['id'];
    protected $casts = ["menu_date" => "date", "published" => "boolean", "sold_out" => "boolean"];
}
