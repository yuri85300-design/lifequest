# 7GIGS PRIME iOS – 2.9.11 (candidat)
Portage natif WKWebView du jeu existant, iOS 16+, iPhone/iPad. La branche Android et le moteur ne sont pas modifiés. Le jeu HTML et le worker sont comparés au ZIP publié avant l'unique changement de chemin des illustrations HQ. Les 150 cartes VF sont copiées depuis l'APK original vérifié; les 150 illustrations HQ sont embarquées avec vérification SHA-256. Le serveur HTTP statique est limité à 127.0.0.1 et à une origine stable pour IndexedDB, localStorage, Web Workers et crypto.subtle. Aucun serveur externe nécessaire au solo. Export par feuille de partage iOS. Le bouton mise à jour ouvre GitHub; pas de remplacement OTA de code iOS.

## Compiler sur Mac
Installer Xcode, XcodeGen, Node.js et Python 3. Télécharger les deux archives publiques depuis les releases prime-v2.5.4 et prime-content-v2.9.11. Depuis la racine :
```sh
python3 ios/prepare_web.py --apk /path/7Gigs-PRIME-2.5.4.apk --published /path/prime-content-v2.9.11.zip
cd ios
xcodegen generate
open PrimeIOS.xcodeproj
```
Choisir un iPhone et son équipe Apple dans Signing & Capabilities, activer la signature automatique, puis Run. Un compte Apple gratuit permet le déploiement personnel via Xcode sous les limites Apple; TestFlight nécessite un compte développeur approprié. Ne jamais déposer de certificats, mots de passe ou profils privés sur GitHub.

## Validation et limites
Le workflow macOS vérifie le runtime publié, compile pour simulateur, teste le vrai WKWebView (stockage, Web Worker, carte VF, laboratoire et pack HQ), puis compile un binaire iPhone non signé. L'IPA non signé n'est pas installable directement. Validation réelle sur iPhone, persistance après redémarrage, duels complets, performance et import de sauvegardes Android restent à effectuer. Le candidat 3.0 n'est pas intégré. Le multijoueur et l'apprentissage en arrière-plan ne sont pas certifiés sur iOS. Aucun changement de la version Android.

## Correctif du 1er décembre 2026
Le premier test compilait mais levait une exception JavaScript. Le probe utilisait LOCAL_FR_ART, variable privée de l'interface : il utilise désormais les IDs publics de CARDS et vérifie l'image réellement décodée, sans modifier le moteur. Chaque étape est identifiée, les exceptions sont explicites, et XCTest échoue immédiatement si le probe signale une erreur. La production de l'IPA reste conditionnée au succès du test.

## Candidat iOS 2.9.12
Même source du laboratoire que le candidat Android 2.9.12. Le build vérifie d'abord le ZIP 2.9.11 publié, puis compare byte à byte le moteur et le worker de la nouvelle version. Le test WebKit exécute une véritable analyse courte avec la contre-épreuve activée. Ce binaire candidat ne préjuge pas du résultat de la publication Android. Il demeure non signé.

## Candidat iOS 2.9.13
Même moteur et même runtime que le candidat Android 2.9.13. Validation de la base publiée 2.9.12, deux générations de population dans WebKit et contre-épreuve. Le fichier IPA demeure non signé. Le détail des ressources est accessible en touchant le compteur €$.

## Candidat iOS 2.9.14
Même runtime du métagame que le candidat Android. La base publiée 2.9.12 reste la référence d'intégrité du moteur. WebKit doit exécuter une génération complète de métagame, puis une double validation courte, en plus des tests existants. L'IPA est non signé.

## Candidat iOS 2.9.15
Même runtime Hall of Fame que le candidat Android. Le test WebKit exécute deux sessions consécutives, vérifie l'archive dans le stockage local puis les duels historiques. L'IPA est non signé. Pas de synchronisation entre appareils.

## Candidat iOS 2.9.16
Même runtime GENESIS que le candidat Android. Le test WebKit exécute la génération intégrale et sa validation, en plus des tests existants. L'IPA est non signé.

## Candidat iOS 2.9.17
Même runtime OMEGA que le candidat Android. Le test WebKit exécute la découverte de combos et les quatre bras expérimentaux, en plus des tests existants. L'IPA est non signé.

## Candidat iOS 2.9.18
Même runtime SINGULARITY qu'Android. Le test WebKit exécute les chaînes de 3 à 5 cartes et leurs témoins, en plus des tests existants. L'IPA est non signé.

Correctif OMEGA : les remplacements témoins privilégient les alternatives sans lien heuristique, sans bloquer les comparaisons légales de cartes lorsque le lien subsiste.
