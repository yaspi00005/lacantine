# Applications mobiles (phase 2)

**Aujourd'hui** : l'application web est une PWA. Elle s'installe sur l'écran d'accueil d'un iPhone ou d'un Android, s'ouvre en plein écran, et ses écrans sont prévus pour le tactile (boutons de 44 px minimum, appareil photo pour les reçus).

**Phase 2** : applications natives App Store et Google Play avec React Native (Expo), qui réutiliseront la même API.

- Authentification : jetons Sanctum dédiés aux appareils mobiles, stockés dans le trousseau sécurisé (Keychain / Keystore), déverrouillage par Face ID ou empreinte.
- Mode hors-ligne pour la saisie des ventes, avec synchronisation au retour du réseau.
- Comptes nécessaires : Apple Developer (99 $/an), Google Play Console (25 $ une fois).
