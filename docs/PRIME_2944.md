# 7 Gigs PRIME 2.9.44 · Les Cendres du Signal

**Extension en test pour la campagne de quinze chapitres.** Le canal commun de mise à jour conserve sa version actuelle. La préparation de cette extension ne modifie aucune installation.

| Le premier appel | La vente de minuit | Avant le duel |
| --- | --- | --- |
| ![Mara apparaît dans la ruelle de Kabuki](prime-2944/appel.png) | ![Choix de la carte à vendre et calcul du coût](prime-2944/vente.png) | ![Le récupérateur arrive avec ses hommes](prime-2944/duel.png) |

## Entrer dans l’enquête

Un numéro s’affiche sur ton bracelet. C’est le tien. Du fond d’un conteneur, quelqu’un frappe trois coups. Dans **Jouer l’histoire**, touche **Frapper** trois fois pour répondre ou continue sans répondre. Écoute ce que la voix du quai te dira au marché.

Le son est coupé au premier démarrage. Active **Son** pour la musique et les bruitages. Les dialogues sont écrits. Le bouton d’agrandissement montre le plan entier. Tu peux interrompre la lecture, régler la vitesse ou revenir sur la réplique précédente. La lecture automatique te laisse prendre chaque décision.

![Le cadrage paysage sur écran large](prime-2944/paysage.png)

## Apprendre en jouant

Ouvre **Jouer le défi** sous les deux choix de l’histoire, dans le dossier du chapitre ou après une défaite. Deux actions possibles partent de la même situation. Essaie-les toutes les deux. Le jeu explique ce que tu as dépensé, ce que tu as gagné et pourquoi l’autre action échoue. Chaque premier succès compte une fois dans l’index. Rejouer le défi laisse ton deck, le récit et le duel en cours intacts.

| Chapitre | Défi | Décision |
| --- | --- | --- |
| 01 | La vente de minuit | Financer une unité sans la vendre |
| 02 | Un masque sur mesure | Vérifier la RAM par couleur |
| 03 | Le dernier train | Attaquer dès l’arrivée |
| 04 | Tenir le tunnel | Choisir le bloqueur légal |
| 05 | Acier sous tension | Trouver un porteur pour les Lames |
| 06 | Couper le projecteur | Reconnaître la fenêtre d’une réaction |
| 07 | L’ordre des Mox | Déclencher un effet au bon moment |
| 08 | Le casse du port | Voler deux Gigs sur une attaque |
| 09 | Le prix du silence | Garder deux ressources pour le tour adverse |
| 10 | La clef du conseil | Déclencher la pioche d’une Légende |
| 11 | Traverser le barrage | Équiper une unité pour survivre au combat |
| 12 | Le pari de l’observatoire | Distinguer le nombre des dés de leur valeur |
| 13 | Verrouiller le sas | Conserver une défense avec zéro ressource |
| 14 | Le miroir de trop | Valider le nombre d’exemplaires du deck |
| 15 | Le coup de Sépulcre | Trouver l’attaque décisive en prolongation |

Les cartes et les duels utilisent le moteur existant. Les exercices sont des situations écrites à deux réponses. Ils ne valident ni la victoire ni la maîtrise des dix cartes du chapitre. Dans l’application, la progression des défis est mémorisée séparément. L’aperçu jouable ouvre les scènes et les défis pour une visite libre. Son score disparaît à la fermeture ou au rechargement. Les duels restent dans PRIME.

## Images et mise à jour

La vue de la rue aux néons sert de couverture. Les quinze lieux ont chacun dix plans originaux, dont deux suites différentes selon la décision, une entrée de duel, une victoire et un repli. Les effets atmosphériques sont animés sur des plans fixes. Les six portraits sont assortis au nouveau rendu. Le mode de réduction des animations suit les réglages de l’appareil.

Le paquet de 1,41 Mo conserve une copie légère des 150 images. Le premier chapitre bénéficie d’une définition supérieure dès l’ouverture. Les deux fichiers supplémentaires totalisent 6,41 Mo et sont vérifiés avant leur mise en cache. Les plans détaillés mesurent environ 408 pixels de large. Ils peuvent perdre en netteté sur grand écran. Un cache distinct garde l’ancien pack hors de la nouvelle campagne. Si le téléchargement échoue, les images intégrées restent disponibles.

Quand la 2.9.44 sera proposée sur le canal commun, utilise **Menu → Mise à jour → Vérifier sur GitHub** puis **Télécharger → Activer et relancer** dans l’application existante. Aucune réinstallation. L’ancien import manuel HQ des lanceurs Android attend un autre format. Les fichiers de la branche de test ne doivent pas y être chargés.

## Vérification de la version

[Code contrôlé](https://github.com/yuri85300-design/lifequest/commit/cc40eed43f4fa227e327ef48210a1e8d3d8da6ce) · [Journal des contrôles](https://github.com/yuri85300-design/lifequest/actions/runs/50073686665)

- Les deux fichiers d’images récupérés sur le serveur public correspondent octet par octet aux fichiers testés. L’application contrôle leur empreinte SHA-256 puis celle de l’archive assemblée. Le test Chromium intercepte la requête pour simuler aussi une partie corrompue et une reprise hors connexion.
- Les contrôles de règles couvrent 359 scénarios. Le moteur et le calcul des coups restent identiques aux références.
- Les parcours Chromium couvrent les 150 images, les deux choix de chaque chapitre, les 30 réponses, la sauvegarde des 15 défis, les deux fins et la reprise après rechargement. Les résultats des duels sont simulés pour parcourir les embranchements.
- La migration depuis la 2.9.40 utilise séparément un vrai duel sauvegardé, repris et mené à son terme. Le contrôle compare les douze entrées de stockage avant et après le chargement de la nouvelle version.
- Les installateurs 2.5.4 et 2.5.5 sont testés en Java, avec deux redémarrages et le rejet d’un paquet tronqué. La vérification sur un Samsung physique et la diffusion générale restent à faire.
