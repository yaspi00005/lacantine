# Déploiement sur cPanel

Cible : un sous-domaine, par exemple `app.monrestaurant.com`, avec PHP 8.2 ou plus et MySQL.

## 1. Préparer le paquet

Sur GitHub, chaque push sur `main` lance l'intégration continue qui produit l'artefact **resto-cpanel** (`resto.zip`) : tests passés, application web compilée, dépendances PHP de production incluses.

Sans GitHub, sur un ordinateur avec PHP, Composer et Node :

```bash
./scripts/build-release.sh
```

## 2. Dans cPanel

1. **Sélecteur de version PHP** : choisir PHP 8.2 ou 8.3, extensions `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, `bcmath` activées.
2. **Bases de données MySQL** : créer la base `cpaneluser_resto` et un utilisateur dédié avec un mot de passe long, puis lui donner tous les privilèges sur cette base uniquement.
3. **Gestionnaire de fichiers** : téléverser `resto.zip` dans le dossier personnel (par exemple `/home/cpaneluser/`), puis l'extraire. On obtient `/home/cpaneluser/resto/`. Ne pas le mettre dans `public_html`.
4. **Domaines / Sous-domaines** : créer `app.monrestaurant.com` avec comme racine du document `/home/cpaneluser/resto/public`. Ainsi le code, le `.env` et les justificatifs restent hors de portée du web.
5. **SSL/TLS Status** : lancer AutoSSL pour le sous-domaine (certificat HTTPS gratuit).
6. Copier `resto/.env.example` en `resto/.env` et renseigner : `APP_URL`, `SESSION_DOMAIN`, `SANCTUM_STATEFUL_DOMAINS` (le sous-domaine), `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `ADMIN_EMAIL`. Laisser `APP_ENV=production` et `APP_DEBUG=false`.
7. **Terminal** (ou « Exécuter une commande » selon l'hébergeur) :

```bash
cd ~/resto && php artisan key:generate --force && php artisan migrate --force --seed
```

Noter le mot de passe affiché pour le compte propriétaire.

```bash
php artisan config:cache && php artisan route:cache
```

8. Droits des dossiers : `storage/` et `bootstrap/cache/` en 755, `.env` en 600.
9. **Tâches Cron** : ajouter une tâche toutes les minutes :

```bash
cd /home/cpaneluser/resto && php artisan schedule:run >> /dev/null 2>&1
```

Elle génère chaque 1er du mois les charges fixes (loyer, prêt, salaires) en brouillon.

10. **Sauvegardes** : activer la sauvegarde quotidienne de cPanel (fichiers + base). Télécharger une copie hors serveur chaque semaine et tester une restauration chaque mois.

## 3. Mise à jour

Téléverser le nouveau paquet, remplacer le dossier en conservant `.env` et `storage/`, puis :

```bash
cd ~/resto && php artisan migrate --force && php artisan config:cache && php artisan route:cache
```

## 4. Mobile

L'application s'installe sur iPhone (Safari → Partager → « Sur l'écran d'accueil ») et Android (Chrome → « Installer l'application »). Les applications App Store / Google Play sont prévues en phase 2 (voir `mobile/README.md`).
