<?php

namespace App\Support;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;

/** Journal d'audit en écriture seule : aucune route ne le modifie ni ne le supprime. */
final class Audit
{
    public static function log(string $action, Model|string $entity, ?array $before = null, ?array $after = null): void
    {
        AuditLog::create([
            'user_id' => auth()->id(),
            'action' => $action,
            'entity' => is_string($entity) ? $entity : class_basename($entity),
            'entity_id' => is_string($entity) ? null : $entity->getKey(),
            'before' => $before,
            'after' => $after ?? (is_string($entity) ? null : $entity->attributesToArray()),
            'ip' => request()->ip(),
        ]);
    }
}
