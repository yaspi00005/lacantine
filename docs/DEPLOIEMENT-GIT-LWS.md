# Déploiement par Git sur LWS (cPanel)

## Principe

| Branche | Contenu | Qui l'utilise |
| --- | --- | --- |
| `main` | Code source (vous et les développeurs) | GitHub, ordinateur |
| `production` | Code prêt à tourner : application web compilée + dépendances PHP incluses | Le serveur LWS |

À chaque envoi sur `main`, GitHub lance les tests. S'ils passent, il met à jour la branche `production` automatiquement. Le serveur ne fait que récupérer cette branche : pas besoin de Node ni de Composer chez LWS.

## Installation (une seule fois)

### 1. Clé de déploiement (le dépôt est privé)

Dans cPanel → **Terminal** (ou en SSH) :

```bash
ssh-keygen -t ed25519 -N "" -C "lws-lacantine" -f ~/.ssh/github_lacantine
```

```bash
printf "Host github.com\n  IdentityFile ~/.ssh/github_lacantine\n  IdentitiesOnly yes\n" >> ~/.ssh/config && chmod 600 ~/.ssh/config
```

```bash
cat ~/.ssh/github_lacantine.pub
```

Copiez la ligne affichée. Sur GitHub : dépôt **lacantine** → **Settings** → **Deploy keys** → **Add deploy key**, collez-la, laissez « Allow write access » **décoché**.

### 2. Récupérer l'application

```bash
git clone -b production git@github.com:yaspi00005/lacantine.git ~/resto
```

Le dépôt apparaît ensuite dans cPanel → **Git Version Control** (sinon : **Create** → décocher « Clone a Repository » → chemin `/home/VOTRE_UTILISATEUR/resto`).

### 3. Sous-domaine, SSL, base de données

1. **Sous-domaines** : créer `lacantine.gescoflex.com` (domaine `gescoflex.com`) avec comme racine `resto/public`. Si le sous-domaine existe déjà, modifiez sa racine.
2. **SSL/TLS** (ou Let's Encrypt chez LWS) : activer le certificat pour ce sous-domaine.
3. **Bases de données MySQL** : créer la base et un utilisateur dédié avec tous les droits sur cette base.
4. **Sélecteur PHP** : PHP 8.3 ou plus.

### 4. Configuration

```bash
cd ~/resto && cp .env.example .env && chmod 600 .env
```

Modifiez `.env` (Gestionnaire de fichiers → Modifier) : `APP_URL`, `SESSION_DOMAIN`, `SANCTUM_STATEFUL_DOMAINS` (déjà réglés sur `lacantine.gescoflex.com` dans .env.example), `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `ADMIN_EMAIL`. Puis :

```bash
php artisan key:generate --force && php artisan migrate --force && php artisan app:setup-token
```

Notez le **jeton d'installation** affiché. Ouvrez ensuite le site : l'assistant de première utilisation demande ce jeton, puis le choix de l'usage (**Gérer un restaurant** ou **Gérer des tickets restaurant**, définitif), la structure et le compte propriétaire.

Une installation déjà en service passe automatiquement en mode Restaurant lors de la mise à jour : aucun assistant ne s'affiche.

```bash
bash deploy.sh
```

### 5. Tâche planifiée

cPanel → **Tâches Cron** → toutes les minutes :

```bash
cd ~/resto && php artisan schedule:run >> /dev/null 2>&1
```

## Mettre à jour le site

1. Envoyez vos modifications sur `main` et attendez que l'onglet **Actions** de GitHub soit vert.
2. cPanel → **Git Version Control** → **Manage** → onglet **Pull or Deploy** → **Update from Remote**, puis **Deploy HEAD Commit**. Ce bouton lance `deploy.sh` : migrations de la base, mise en cache, site remis en ligne.

Ou en une commande dans le Terminal :

```bash
cd ~/resto && git pull && bash deploy.sh
```

Le fichier `.env` et les justificatifs (`storage/`) ne sont jamais écrasés par une mise à jour.

## En cas de problème

- `php` introuvable ou mauvaise version dans le Terminal : utilisez le chemin complet donné par LWS (ex. `/usr/local/bin/php83`) et lancez `PHP_BIN=/usr/local/bin/php83 bash deploy.sh`.
- `Permission denied (publickey)` au clonage : la clé de déploiement n'est pas ajoutée sur GitHub, ou `~/.ssh/config` est absent.
- Page blanche ou erreur 500 : consultez `~/resto/storage/logs/laravel.log`.
