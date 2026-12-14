# Appli Android MaCuve

Une seule appli pour les clients **et** les livreurs : elle ouvre le site en ligne (`https://macuve.montransfert.me`) dans une vraie appli Android, avec l'icône MaCuve, un écran de démarrage, la position GPS et un écran « Pas de connexion ». Tout ce qui change sur le site (prix, pages, paiement) est donc aussitôt dans l'appli, sans republier sur Google Play.

- Client : commande, paiement Airtel Money (l'invite arrive sur le téléphone comme sur le site), suivi du camion, compte.
- Livreur : menu « Espace livreur », disponibilité et position GPS, commandes proposées.
- Les liens « Itinéraire » et les numéros de téléphone ouvrent Google Maps et le téléphone.

Technique : [Capacitor](https://capacitorjs.com) 9. Le réglage principal est dans `capacitor.config.json` (`server.url` = adresse du site, `appId` = identifiant Google Play, **définitif une fois publié**). L'appli se reconnaît sur le site grâce à `MaCuveApp` dans l'identifiant du navigateur (User-Agent).

## Obtenir l'APK de test (sans rien installer)

GitHub compile l'appli à chaque modification du dossier `mobile/` :

1. Sur GitHub, dépôt `macuve`, onglet **Actions**, ouvrir la dernière exécution « Appli Android ».
2. En bas, section **Artifacts**, télécharger `macuve-apk-test` (un .zip contenant `app-debug.apk`).
3. Envoyer `app-debug.apk` sur le téléphone (WhatsApp, câble, Drive), l'ouvrir et autoriser « Installer des applis inconnues ».

On peut aussi relancer la compilation à la main : **Actions > Appli Android > Run workflow**.

## Publier sur Google Play

1. Créer un compte développeur sur [play.google.com/console](https://play.google.com/console) (25 $, une seule fois), de préférence en tant qu'**organisation** Montransfert (numéro D-U-N-S demandé ; Google le fournit gratuitement).
2. Créer la clé de signature (une seule fois, à garder précieusement, par exemple sur une clé USB et dans un coffre-fort de mots de passe). Sur un PC avec Java :
   ```
   keytool -genkeypair -v -keystore macuve-upload.jks -alias macuve -keyalg RSA -keysize 2048 -validity 10000
   ```
3. Dans GitHub, **Settings > Secrets and variables > Actions > New repository secret**, ajouter :

   | Secret | Valeur |
   | --- | --- |
   | `MACUVE_KEYSTORE_BASE64` | le fichier `macuve-upload.jks` encodé en base64 (`certutil -encode` sous Windows, en gardant seulement les lignes entre BEGIN et END) |
   | `MACUVE_KEYSTORE_PASSWORD` | le mot de passe du fichier |
   | `MACUVE_KEY_ALIAS` | `macuve` |
   | `MACUVE_KEY_PASSWORD` | le mot de passe de la clé (souvent le même) |

4. Relancer **Actions > Appli Android > Run workflow** sur `main` : l'artifact `macuve-google-play` contient `app-release.aab`.
5. Dans la Play Console : créer l'appli « MaCuve », accepter la **signature des applis par Google Play**, envoyer le `.aab` dans **Test interne** puis **Production**. Renseigner la fiche (icône `assets/icon-only.png`, captures d'écran), la politique de confidentialité `https://macuve.montransfert.me/confidentialite`, la déclaration de position et la section « Sécurité des données ».

Pour chaque nouvelle version envoyée sur Google Play, augmenter `versionCode` (et `versionName`) dans `android/app/build.gradle`.

## Compiler sur un PC (facultatif)

Prérequis : Node.js 24 et [Android Studio](https://developer.android.com/studio).

```
cd mobile
npm ci
npx cap sync android
npx cap open android      # puis Build > Build App Bundle(s) / APK(s)
```

Pour signer en local, créer `android/app/keystore.properties` (jamais envoyé sur GitHub) :

```
storeFile=C:/chemin/vers/macuve-upload.jks
storePassword=...
keyAlias=macuve
keyPassword=...
```

Icônes et écran de démarrage : modifier les images de `assets/`, puis `npm run icons`.
