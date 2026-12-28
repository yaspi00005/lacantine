#!/usr/bin/env bash
# Étapes après chaque mise à jour du code sur le serveur.
set -euo pipefail
cd "$(dirname "$0")"
PHP="${PHP_BIN:-php}"
if [ ! -f .env ]; then echo "Fichier .env manquant : copiez .env.example en .env et remplissez-le." >&2; exit 1; fi
$PHP artisan down --retry=15 || true
$PHP artisan migrate --force
$PHP artisan config:cache
$PHP artisan route:cache
$PHP artisan view:cache
$PHP artisan up
echo "Déploiement terminé."
