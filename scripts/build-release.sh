#!/usr/bin/env bash
# Prépare un paquet prêt à téléverser sur cPanel : release/resto.zip
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci
npm run build -w web
rm -rf release && mkdir -p release
rsync -a --exclude node_modules --exclude .env --exclude 'storage/logs/*' --exclude 'database/database.sqlite' --exclude tests api/ release/resto/
(cd release/resto && composer install --no-dev --optimize-autoloader --no-interaction)
(cd release && zip -qr resto.zip resto)
echo "Paquet prêt : release/resto.zip"
