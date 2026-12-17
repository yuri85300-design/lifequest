# 7 Gigs PRIME 2.9.41 · Audit du 17 décembre 2026

**Version candidate pour essai.** Le point de départ est la [2.9.40 distribuée](https://github.com/yuri85300-design/lifequest/tree/8f942f13eefe92a003816b284be4380574a6d514), identifiée par `updates/latest.json`. Cette révision conserve le moteur partagé et le format des sauvegardes. La candidate 3.0 reste inchangée. Cette branche ne publie aucune mise à jour automatique.

| Décision | État au 17 décembre 2026 |
| --- | --- |
| Essai isolé sur Android | APK signé testé hors ligne avec rotation et redémarrage sur Android 15 et 16 émulés. |
| Version web | Vérifiée sur Chromium et WebKit avec arrêt du serveur après le premier chargement et l’installation du pack HD. |
| Diffusion aux joueurs | Version 2.9.40 conservée. Un essai sur téléphone physique reste à faire. |
| Point de vigilance | L’entraînement et les suggestions de deck sont expérimentaux. La couverture des règles reste partielle. |

<details>
<summary>Aperçu de l’accueil sur mobile, au format 390 × 844</summary>

![Accueil avec les Légendes du deck et les boutons Jouer l’histoire, Jouer un duel et ATHENA](./PRIME_2941_accueil.png)

Capture d’un nouveau profil dans Chromium, révision `d727a0b`. La révision suivante renforce le contraste en paysage.

</details>

## Installation d’essai

Les archives de jeu proviennent de la [même exécution GitHub Actions](https://github.com/yuri85300-design/lifequest/actions/runs/50036089857) à la [révision 2d2f100](https://github.com/yuri85300-design/lifequest/commit/2d2f1004474707b6e740c44f6d9b4636152f1eb6). GitHub peut demander de se connecter. L’expiration annoncée des archives est le 17 mars 2027.

- **Android** — Extraire [7Gigs-PRIME-2.9.41-Android.zip](https://github.com/yuri85300-design/lifequest/actions/runs/50036089857/artifacts/17107721250), puis ouvrir `7Gigs-PRIME-2.9.41-TEST.apk` sur le téléphone. Garder l’application stable installée. Le fichier `SHA256SUMS.txt` permet de vérifier le binaire.
- **Web** — Extraire [7Gigs-PRIME-2.9.41-Web.zip](https://github.com/yuri85300-design/lifequest/actions/runs/50036089857/artifacts/17106946540). Pour un essai local, exécuter `python3 -m http.server 8080 --bind 127.0.0.1` dans le dossier contenant `index.html`. Ouvrir [le jeu local](http://127.0.0.1:8080/) dans le navigateur du même ordinateur. Pour le jeu hors ligne sur le web, attendre que le navigateur ait mis les cartes en cache et installer le pack HD dans le menu.
- **Captures** — [ecrans-accueil.zip](https://github.com/yuri85300-design/lifequest/actions/runs/50036089857/artifacts/17107472057) contient les rendus de test. Les fichiers dans [preuves-interface.zip](https://github.com/yuri85300-design/lifequest/actions/runs/50036089857/artifacts/17107920384) complètent les contrôles du placement et du fonctionnement des commandes.

Empreinte SHA-256 de l’APK décompressé, signé en v2 et v3

`c8118d1d280b87057cf19487fec7b1d7d56f7fadf0777259face4a25251be571`

La version Android d’essai porte le nom de paquet `dev.septgigs.neonarena.prime2941test`. Elle s’installe à côté de la version habituelle et démarre avec son propre stockage. Les données de l’application habituelle restent dans celle-ci. Chaque compilation de test utilise sa propre clé. Si Android refuse de remplacer un ancien exemplaire de TEST, sauvegardez d’abord vos decks d’essai. La désinstallation de cet exemplaire effacerait ses données. La version web s’utilise via HTTPS ou depuis un serveur local. Son bouton de téléchargement HD se trouve dans le menu.

## Ce qui change pour le joueur

| Constat sur la version de départ | Intervention et contrôle |
| --- | --- |
| Deux raccourcis de campagne conduisaient au même écran. Les victoires et la maîtrise pouvaient indiquer deux chapitres différents. | L’accueil distingue la prochaine mission, la maîtrise des dossiers et la reprise d’un duel. La page présente une ville dessinée en SVG et les trois Légendes du deck. Les modes Duel et ATHENA ont un accès direct. |
| Le chargement des illustrations pouvait remonter la page, fermer le menu et réinitialiser le focus. | Mise à jour des trois images sur place. Navigation clavier, retour du focus et garde contre les rappels tardifs dans la bibliothèque, l’éditeur et la collection. |
| Recherche sensible aux accents, à l’ordre des mots et aux apostrophes. Une frappe remontait toute la grille. | Index des noms français et anglais, types, couleurs, numéros, effets et tags. Filtrage sur place de la bibliothèque, compteur et bouton de remise à zéro. |
| Un nouveau duel libre ou une mission classique pouvaient effacer sans avertissement un duel en cours. | Confirmation de remplacement, contrôle des decks avant suppression et vérification de la reprise à partir de la version publiée. |
| L’inspection d’une carte au mulligan pouvait bloquer la main. Le joueur distinguait difficilement deux copies identiques. | Retour au choix initial, contrôles contre les résolutions tardives, repères de position et état des unités, prévisualisation et zoom. Les sept commandes de duel sont testées ensemble en portrait et paysage. |
| Le retour visuel des actions était identique dans plusieurs cas, et la réduction des animations coupait aussi les sons. | Les annonces utilisent la carte ou la cible réelle, le résultat du dé, le score ou les puissances du combat. Les sons optionnels distinguent les événements. L’affichage réduit respecte le réglage de confort. |
| Le journal ouvert après la partie faisait disparaître les options de fin. | Tableau des Gigs, attaques, blocages et vols. La fermeture du journal retrouve le bilan et les boutons de fin. Les compteurs portent sur les entrées disponibles, dans la limite de 1 000 événements. |
| Le pack HD pouvait bloquer l’aventure et le débriefing pouvait réapparaître en boucle. | Les 15 missions peuvent démarrer sans attendre les images. Les choix validés sont conservés, une victoire sans choix peut être complétée et une partie en cours se reprend. |
| Le récit exploitait peu les choix après le combat. | Noor reçoit son propre certificat de décès quelques minutes avant de prendre son service. Les 15 chapitres proposent deux variantes de récit chacun, un conseil tactique et une scène finale qui reprend trois décisions. La maîtrise pédagogique reste distincte d’une victoire. |
| Une recommandation ATHENA était difficile à relire et à appliquer. | Consultation du champion enregistré, résultats par adversaire, changements carte par carte, contrôle du stock, copie sur demande et accès au mode solo. L’original est conservé. |
| Le contrôle historique de NIGHTMARE ouvrait par défaut la 2.7.8. Un entraînement pouvait annoncer une promotion même après un échec de sauvegarde. | Le contrôle lit la version publiée ou la candidate spécifiée. Il vérifie le rapport d’entraînement concerné. La promotion exige un rapport complet, un score suffisant, des plans valides et une écriture réussie. |
| Six alertes de taille tactile concernaient quatre contrôles des laboratoires. | Les cibles tactiles ont été agrandies. Le contrôle automatisé sur quatre formats ne relève plus ces alertes. |
| Dans le contexte WebKit testé, IndexedDB a refusé la sauvegarde des images sous forme d’objets Blob. | La version web enregistre les octets des images et continue à lire les anciens packs. Un test isolé reproduit l’erreur de l’ancien format, puis le jeu installe le nouveau pack et rouvre une scène sans serveur. |

## Mesures et portée

| Vérification sur la candidate | Résultat et interprétation |
| --- | --- |
| Moteur embarqué | Copie identique au moteur du dépôt. 359 scénarios de règles réussis, 150 cycles de cartes vérifiés et 23 altérations volontaires détectées sur 23. |
| Stress du moteur | 3 000 parties terminées, 120 660 actions, aucune exception et aucune partie au-delà du plafond de 60 tours. Les agents de ce test exécutent des stratégies rapides et aléatoires. |
| Cas rare | 123 des 124 cartes hors Légendes ont figuré parmi les actions jouables du tirage. Un test dédié sur « Chair de Métal » vérifie le refus à 8, le paiement mixte à 9, la survie de l’unité et la défaite des unités des deux camps. |
| Accueil et commandes | Chromium en 320 × 640, 390 × 844, 768 × 1 024, 844 × 390 et 1 280 × 800. Aucun bouton d’accueil tronqué. Sur les quatre formats de duel, les sept commandes sont accessibles, y compris les boutons conditionnels. |
| Partie sauvegardée | Depuis la 2.9.40 publiée, 11 entrées de test conservées intactes et duel repris jusqu’au résultat. Après migration locale, le bilan correspond au plateau et reste accessible après le journal en 320 × 640 et 844 × 390. |
| Histoire | 14 scénarios de campagne, 15 chapitres maîtrisés dans le parcours guidé, 150 cartes avec deux questions et une décision pratique chacune. Deux itinéraires d’aventure, 30 passages de chapitre, 150 plans HD et 2 fins. |
| Ergonomie | NOVICE a réussi ses 48 contrôles. NOVICE RAGE a réussi 86 scénarios dont 220 gestes aléatoires cumulés sur quatre formats, sans défaut signalé sur la série 278001. |
| ATHENA | Un cycle de référence de 4 468 duels a abouti à 17 victoires sur 20 pour le deck de base et 17 sur 20 pour sa variante en validation. À égalité, la proposition a été écartée. |
| NIGHTMARE | La promotion demande un rapport de 300 duels d’entraînement, 80 validations complètes et au moins 49 points. Une victoire vaut un point et un nul un demi-point. Les tests d’interface utilisent des rapports synthétiques pour vérifier ces garde-fous. |
| Web | Sous Chromium et WebKit, les 150 cartes étaient en cache. Après arrêt du serveur, les images de la première et de la dernière carte ont été décodées, le calcul en arrière-plan a démarré, le laboratoire a été ouvert et une scène HD a été affichée. Une valeur de test a persisté. Les requêtes HTTP ont été servies sans cache de navigateur et l’adresse hors ligne était inédite. |
| Android 15 | Profil Pixel 5 avec rendu logiciel, 720 × 1 560 puis 1 560 × 720, Wi-Fi et données mobiles désactivés avant la première ouverture. Après arrêt forcé et relance, le jeu a chargé les 150 cartes et les 15 chapitres HD. Le test a retrouvé les boutons de l’accueil et la zone défilante. |
| Android 16 | Lancement normal sans réseau, contenu 29041 actif, bascule de 1 080 × 2 340 à 2 340 × 1 080 sans incident détecté par le journal. Après un arrêt forcé, le contrôle dans la même application a retrouvé l’accueil, les 150 cartes et le pack HD. |
| Multijoueur | Deux tests locaux réussis, avec contrôle des actions autorisées et du masquage de l’information privée. |

Les [résultats de la migration](https://github.com/yuri85300-design/lifequest/actions/runs/50036089857/job/154245962107), [parcours de campagne](https://github.com/yuri85300-design/lifequest/actions/runs/50036089857/job/154245962066) et [journaux de test du moteur](https://github.com/yuri85300-design/lifequest/actions/runs/50036089857/job/154245962217) détaillent chaque série. Les tests de compatibilité des anciens modules du laboratoire les réactivent uniquement dans une copie de travail. Les parcours du joueur sont testés sur la version livrée.

**Incident de test sous Android 15.** Huit des neuf tâches initiales se sont terminées avec succès. L’installation et le démarrage ont réussi, puis l’émulateur utilisant SwiftShader a perdu la connexion ADB. Le premier contrôle a expiré. Le résultat Android 15 du tableau vient de [l’essai indépendant du même APK](https://github.com/yuri85300-design/lifequest/actions/runs/50040642148), avec un profil graphique et une résolution différents. [rotation-android-api-35.zip](https://github.com/yuri85300-design/lifequest/actions/runs/50040642148/artifacts/17108474792) contient les captures et les journaux. Cet essai ne permet pas d’attribuer l’incident initial à une cause précise.

Le [contrôle indépendant sous Android 16](https://github.com/yuri85300-design/lifequest/actions/runs/50037515191) a téléchargé le binaire déjà signé. Son empreinte correspond à celle indiquée en début de rapport. L’archive [rotation-android-16.zip](https://github.com/yuri85300-design/lifequest/actions/runs/50037515191/artifacts/17106703641) regroupe les captures des deux orientations et les journaux du téléphone émulé.

## Limites

- Les tests de règles s’appuient sur les scénarios du dépôt. Le décompte de cartes intégralement certifiées reste à zéro. Le bon déroulement des parties simulées ne certifie pas tous les effets combinés des cartes.
- Les parcours de l’aventure imposent des victoires et défaites pour parcourir les embranchements. Ils ne mesurent ni la difficulté réelle de chaque mission ni le plaisir de jeu.
- L’expérience sur un Samsung S26 Ultra physique, l’autonomie, la chauffe et le rendu sonore sur haut-parleurs n’ont pas été mesurés. Les essais WebKit ne valent pas une validation sur iPhone.
- Les tests multijoueurs vérifient le protocole et la coordination locale. Aucun serveur multijoueur n’a été mis en production.
- Aucun gain général de force de l’IA n’est établi. Il faudrait des séries indépendantes sur plusieurs decks et plusieurs profils de joueurs pour le quantifier.

## Parcours conseillé sur un téléphone physique

1. Lancer l’application TEST en mode avion. Vérifier l’ouverture du premier chapitre puis la disponibilité des illustrations après leur installation locale. Revenir au menu pendant un dialogue.
2. En duel, inspecter une carte avant de choisir sa main de départ. Revenir au choix, pivoter l’écran puis sélectionner l’une de deux unités portant le même nom. Vérifier le repère de position et le texte de la cible.
3. Fermer puis rouvrir le jeu en cours de duel. Essayer de lancer une autre partie puis annuler. Reprendre le duel, atteindre sa fin, ouvrir son journal et retrouver le bilan.
4. Dans ATHENA, conserver un deck de référence. Si une variante est proposée, contrôler les échanges et le stock, puis essayer une copie en solo.
5. Sur une session longue, examiner la fluidité lorsque le téléphone chauffe, la reprise après verrouillage et le son avec les animations réduites.

Pour signaler un défaut, noter le chapitre ou le tour, les noms et positions des cartes, le réglage de l’IA et la dernière action avant le problème.

## Reproduction et distribution

Le contrôle `.github/workflows/prime2941-qa.yml` construit le contenu à partir de `native/prime_v2941_runtime.html`. Le script de compilation injecte les chemins des 150 images VF puis produit `index.html` et le worker dans le même lot. Le fichier HTML brut du dépôt n’est donc pas la distribution complète.

Les contrôles [du plateau](../native/duel_2941.test.cjs), [de l’accueil](../native/home_2941.test.cjs), [de l’aventure](../native/story_2941.test.cjs) et [du laboratoire](../native/athena_2941.test.cjs) s’exécutent sur la version construite. Pour reproduire la vérification des règles et du moteur avec Node 22 et Python 3, depuis la racine du dépôt sous Linux, utiliser les commandes suivantes.

```bash
export PRIME_RUNTIME=prime_v2941_runtime.html
node native/extract_engine.cjs --check
node native/semantic_oracle_runner.cjs
node native/card_lifecycle_oracles.cjs
node native/semantic_mutation_audit.cjs
node native/metal_2941.test.cjs
node native/nightmare_training_contract.cjs
CHAOS_GAMES=3000 node native/audit_275_chaos.cjs
node --test multiplayer/*.test.mjs
```

Après les essais sur appareil, le contrôle Android 15 du workflow principal a repris les paramètres de rendu logiciel de l’essai indépendant. Les commandes ADB ont maintenant un délai maximal pour éviter qu’un émulateur déconnecté bloque longtemps le contrôle. Ce dernier ajustement de l’automatisation n’a pas donné lieu à une nouvelle compilation. Le binaire testé et le code du jeu restent identiques.

Le workflow ne dispose que d’un accès de lecture au code. Il vérifie les empreintes des ressources, compare le moteur intégré à `native/engine.js` et construit des archives d’essai. Les archives GitHub Actions ont une durée de conservation limitée.

Une intégration sur `main` demanderait de vérifier au préalable les anciens workflows de diffusion. Le workflow `build-apk.yml` s’exécute encore à chaque envoi sur cette branche avec une ancienne source. Le workflow Pages peut également se déclencher lors d’une modification des tests web. Le manifeste stable n’a pas été avancé.
