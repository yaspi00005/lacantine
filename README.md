# Gestion Restaurant & Cantine

Application web (et mobile via PWA) de gestion d'un restaurant / cantine : ventes du jour (déjeuner, petit-déjeuner, dégué), traiteur (pause café, déjeuner, forfait, cocktail), dépenses (achats jour, traiteur, extra, loyer, prêt, salaires, extra service), impayés avec relance WhatsApp, menus publics, rapports, utilisateurs et journal d'audit.

## Architecture

| Dossier | Rôle | Technologie |
| --- | --- | --- |
| `api/` | API sécurisée + sert l'application web | PHP 8.2+, Laravel 11, Sanctum (session + CSRF), MySQL |
| `web/` | Application web responsive, installable sur téléphone (PWA) | React 18, TypeScript, Vite |
| `docs/` | Maquettes HTML, déploiement cPanel, sécurité | — |
| `mobile/` | Plan des applications iOS / Android | React Native (Expo), phase 2 |

Le build de `web/` est copié dans `api/public/` : une seule adresse (ex. `https://app.monrestaurant.com`), sans problème de CORS, compatible avec un hébergement **cPanel** mutualisé.

## Démarrer en local

Prérequis : PHP 8.2+, Composer, Node 20+.

```bash
cd api && composer install && cp .env.example .env && php artisan key:generate
```

Dans `api/.env`, pour le local : `APP_ENV=local`, `APP_DEBUG=true`, `DB_CONNECTION=sqlite`, `SESSION_SECURE_COOKIE=false`, `SESSION_DOMAIN=null`, `SANCTUM_STATEFUL_DOMAINS=localhost:8000,localhost:5173`. Puis :

```bash
touch database/database.sqlite && php artisan migrate --seed
```

```bash
php artisan serve
```

Dans un second terminal, à la racine :

```bash
npm install && npm run dev:web
```

Ouvrir http://localhost:5173. Le mot de passe du compte propriétaire est affiché par `migrate --seed` ; la double authentification est demandée à la première connexion.

## Tests

```bash
cd api && php artisan test
```

```bash
npm run build -w web
```

Les tests couvrent les calculs métier (total vente, total et marge traiteur, prorata des charges fixes, écart de caisse, ancienneté des impayés, lien WhatsApp) et la sécurité (blocage après 5 échecs, 2FA, contrôle des rôles côté serveur, prix imposés par le catalogue, journée clôturée, limite de relance, menu public).

## Déploiement

Par Git sur LWS (recommandé) : [docs/DEPLOIEMENT-GIT-LWS.md](docs/DEPLOIEMENT-GIT-LWS.md). Par fichier zip : [docs/DEPLOIEMENT-CPANEL.md](docs/DEPLOIEMENT-CPANEL.md). Mesures de sécurité : [docs/SECURITE.md](docs/SECURITE.md).

## Charte

Vert `#17633F` (foncé `#0E4229`, clair `#E3EFE7`), fond `#F4F6F3`, texte `#14201A`, alerte `#8A4B00` sur `#FCEFD6`. Titres et chiffres en Space Grotesk 600, texte en Inter. Variables dans `web/src/styles.css`.
