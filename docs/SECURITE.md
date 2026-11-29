# Sécurité : ce qui est en place

| Exigence du cahier des charges | Mise en œuvre | Fichier |
| --- | --- | --- |
| Mots de passe hachés, jamais en clair | bcrypt (12 tours), 12 caractères minimum, majuscules + chiffres, refus des mots de passe déjà divulgués | `app/Models/User.php`, `AdminController.php` |
| Blocage après échecs | 5 essais → compte bloqué 15 min ; limite de 10 tentatives / min par IP et e-mail ; message identique pour ne pas révéler les comptes | `AuthController.php`, `AppServiceProvider.php` |
| Double authentification | TOTP (Google / Microsoft Authenticator), obligatoire pour Propriétaire, Gérant, Comptable ; secret chiffré en base | `AuthController.php`, `web/src/pages/MfaSetup.tsx` |
| Session | Cookie httpOnly, Secure, SameSite=Strict, chiffré ; expiration après 15 min d'inactivité ; régénérée à la connexion ; désactiver un compte le déconnecte partout | `.env.example`, `AdminController.php` |
| CSRF | Jeton XSRF de Laravel Sanctum sur toutes les requêtes d'écriture | `bootstrap/app.php`, `web/src/api.ts` |
| Contrôle d'accès par rôle | Middleware `role:` sur chaque route, vérifié côté serveur ; salaires, prêt et loyer réservés au Comptable et au Propriétaire | `routes/api.php`, `RequireRole.php` |
| Intégrité des montants | Prix toujours lus dans le catalogue ; journée verrouillée après clôture ; transitions de statut contrôlées ; pas d'auto-validation des dépenses | `SaleController.php`, `ExpenseController.php`, `EventController.php` |
| Injections SQL / XSS | Requêtes paramétrées (Eloquent), validation de toutes les entrées, React échappe l'affichage, CSP stricte | contrôleurs, `SecurityHeaders.php` |
| En-têtes HTTP | CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy ; HTTPS forcé | `SecurityHeaders.php`, `public/.htaccess` |
| Justificatifs | Type (JPG, PNG, WEBP, PDF) et taille (5 Mo) contrôlés ; stockés hors du dossier public ; téléchargement via route authentifiée | `ExpenseController.php` |
| Journal d'audit | Connexions, échecs, créations, modifications, statuts, relances, réouvertures : qui, quoi, avant / après, IP ; aucune route de modification ou de suppression | `app/Support/Audit.php` |
| Relances WhatsApp | Consentement du client obligatoire, une relance max par commande et par 24 h, tracée | `UnpaidController.php` |
| Page publique | Lecture seule, menus publiés uniquement, aucune donnée financière ou personnelle, limite de requêtes | `MenuController.php` |
| Dépendances | `composer audit` et `npm audit` en CI, Dependabot hebdomadaire | `.github/` |

## Avant la mise en production

- [ ] Test d'intrusion par un tiers (exigence du cahier des charges).
- [ ] Vérifier que la racine du sous-domaine pointe sur `resto/public` et que `https://app…/.env` renvoie 403 ou 404.
- [ ] Activer la 2FA sur le compte cPanel lui-même.
- [ ] Sauvegardes quotidiennes activées et restauration testée.
