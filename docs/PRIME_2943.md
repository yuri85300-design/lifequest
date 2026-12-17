# 7 Gigs PRIME 2.9.43 · Les Cendres du Signal

Sous les rails de Kabuki, trois coups résonnent dans un conteneur scellé. Quelqu’un attend ta réponse.

| Premier contact | Mara Vex | Décision |
| --- | --- | --- |
| ![Le port sous la pluie](prime-2943/debut.png) | ![Le premier appel](prime-2943/mara.png) | ![Le fragment du cargo](prime-2943/choix.png) |

Les deux premières captures utilisent le pack HD. Le choix et la vue en paysage montrent les illustrations légères incluses.

## Entrer dans le récit

Dans **Jouer l’histoire**, écoute le rythme et touche **Frapper** trois fois pour répondre. Tu peux aussi garder le silence. Le jeu se souvient du geste. L’enquête se poursuit dans les deux cas, avec les mêmes règles et le même deck.

- **Son** active la musique et les bruitages. Au premier lancement, le son est coupé. Les dialogues sont écrits et accompagnés de portraits.
- **Auto** fait défiler les plans. La lecture s’arrête au dernier plan de chaque scène. La décision et le lancement du duel restent manuels.
- **Précédent** permet de revoir une réplique. **Suivant** termine d’abord l’affichage du texte puis avance au prochain plan. La vitesse peut être réglée sur **Instantané**.
- Le bouton d’agrandissement affiche l’image entière. Un appui sur l’image la referme.
- Si l’application est interrompue au milieu de l’introduction du chapitre en cours, **Jouer l’histoire** reprend au plan mémorisé. **Retour au dossier** quitte volontairement la scène.

## Une campagne en quinze chapitres

Les 150 images du jeu sont présentes dès la première ouverture en qualité légère. Les scènes utilisent les images du pack HD quand celui-ci est disponible sur l’appareil. Les portraits de Mara, Iris, Kite, Voss, Noor et Sépulcre accompagnent les échanges. Les effets de pluie, de circulation et de lumière réagissent au lieu et respectent le réglage de réduction des animations.

Les choix peuvent changer une réplique plusieurs chapitres après la décision. Le dernier choix détermine la fin. Un échec conserve l’enquête et prépare la tentative suivante. Le jeu distingue la victoire en duel de la maîtrise des dix cartes du chapitre.

![Lecture en paysage](prime-2943/paysage.png)

## Mise à jour intégrée

Cette version reprend aussi les améliorations de l’accueil, du plateau, du bilan et d’ATHENA de la 2.9.42. Quand la 2.9.43 sera proposée sur le canal commun, utilise **Menu → Mise à jour → Vérifier sur GitHub** dans ton application PRIME habituelle. Choisis ensuite **Télécharger → Activer et relancer**. Aucun APK supplémentaire ni import manuel du paquet HQ.

## Contrôles

[Exécution complète](https://github.com/yuri85300-design/lifequest/actions/runs/50051575532) · [Code de la version testée](https://github.com/yuri85300-design/lifequest/commit/27591587a26d2d94ac94d67c33c0cceac6348beb)

- Les tests sous Chromium couvrent le parcours hors connexion, la réponse aux trois coups, les portraits, le retour arrière, le rappel du plan après rechargement, les réglages de son et la réduction des animations.
- Les deux parcours du pack HD injectent les résultats de duel pour vérifier les scènes de défaite, de nouvelle tentative et de victoire. Ils couvrent 30 séquences de chapitre et les deux fins. Le test de migration reprend séparément un vrai duel sauvegardé par la 2.9.40 jusqu’au bilan.
- Les installateurs des lanceurs 2.5.4 et 2.5.5 sont contrôlés en environnement Java isolé. Le paquet contient uniquement le jeu et son programme de calcul des coups. Le moteur et ce programme restent identiques aux références.
- Les tests ne couvrent pas encore l’écoute sur téléphone physique ni le téléchargement public depuis l’application.

Empreinte SHA-256 de l’extension

`8554c6d2845f9d0fa4c50a988eb5baafeddb312354056db6a54755503d4a439d`
