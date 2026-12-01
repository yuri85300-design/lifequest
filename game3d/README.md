# PRIME 3D — jeu vidéo 3D basé sur le TCG (tranche verticale)

Un vrai client 3D (Godot 4.3) dont les décors et cartes sont fabriqués avec Blender, et dont **les règles viennent du
moteur audité du jeu mobile** : le client 3D ne contient aucune règle, il dessine l'état et renvoie le choix du joueur.

```
Blender (bpy)  ──►  assets/arena.glb, card.glb         (blender/build_assets.py, 100 % procédural, art original)
moteur JS audité (native/engine.js) ◄─ JSON lignes ─► bridge/engine_bridge.cjs ◄──► Godot (scripts/*.gd)
```

## Lancer
```bash
pip install bpy && python blender/build_assets.py assets    # (re)construit la 3D
node bridge/test_bridge.cjs                                  # le pont joue une partie complète avec le vrai moteur
godot --path .                                               # PC : nécessite `node` dans le PATH
godot --path . -- --autoplay --shot=/tmp/duel.png            # démo automatique + capture (xvfb en CI)
```

## Contenu de cette tranche
- Arène néon (table, zones, skyline) et carte 3D modélisées par script Blender.
- Duel jouable contre l'IA du jeu avec **toutes les règles, les 150 cartes et les fenêtres de choix** (dont « Effet en attente » lisible 2.9.2).
- Cartes 3D avec face générée depuis les données du moteur (coût, puissance, texte), animation de pose, unités épuisées couchées.

## Ajouté dans cette itération
- Menu (choix des decks, musique/sons), **clic direct sur les cartes** (lancer-rayon ; cartes jouables en surbrillance cyan, cibles en ambre ; plusieurs actions → liste filtrée), survol qui soulève la carte.
- **Dés de Gig 3D** (d4–d12 modélisés dans Blender) avec leur valeur, sons et musique générés par code (`tools/make_audio.py`), secousse de caméra au combat.
- Test d'interaction : `godot --path . -- --click-test` (projette une carte à l'écran, clique via le vrai lancer-rayon, vérifie que l'action est envoyée au moteur).

## Animations et visuel (itération 3, visuels de carte inchangés)
- Cartes distribuées depuis la pioche en arc, **charge d'attaque** vers la cible, étincelles au combat, **disparition en tournoyant** des unités vaincues, flash de pose.
- Dés qui **roulent** puis se posent avant d'afficher leur valeur ; bandeau « VOTRE TOUR / TOUR DE L'IA » ; travelling d'introduction puis léger balancement de caméra ; poussières néon et brouillon léger.
- Skyline reconstruite (tours néon derrière le plateau), main du joueur dressée face caméra.
- Le pont transmet désormais cible, puissances et dé à chaque événement (`fx`).

## Personnages et éditeur de deck 3D (itération 4)
- **6 archétypes de duellistes** modélisés dans Blender (Solo, Netrunner, Corpo, Nomade, Rocker, Maelstrom — originaux, aucun portrait de personnage existant). Le deck choisi détermine l'archétype. Animés par le code : respiration, tête, geste du bras à chaque action, mouvement de recul quand une unité tombe, bras levés (victoire) ou affaissement (défaite).
- **Éditeur de deck 3D** : les 150 cartes sur un mur paginé (18 par page), recherche, filtres couleur et type, clic gauche pour ajouter, clic droit pour retirer, molette pour changer de page, compteur ×N sur chaque carte. **La légalité vient du moteur audité** (commande `validate` du pont) : tailles 40–50, RAM des Légendes, copies. Sauvegarde dans `user://decks.json` ; les decks sauvegardés apparaissent (★) dans le menu et se jouent contre l'IA via `deck0obj` du pont.
- Tests : `--editor-test` (construit un deck avec le vrai chemin souris), `node bridge/test_bridge.cjs` (validation + partie complète).

## Diagnostic et amélioration de deck (itération 5)
Dans l'éditeur : **🔍 Analyser** et **⚙ Améliorer** (calcul fait par le moteur audité, `bridge/deck_analysis.cjs`, sans règle propre).
- **Structure** : courbe de coût, répartition par type, cartes à coût 0-2, coût moyen, régularité, avec avertissements en français.
- **Main de départ** : probabilités exactes (6 cartes) d'avoir 0, 1 ou 2 cartes jouables tôt.
- **Résultats simulés** : parties contre les 10 decks du jeu, des deux côtés de la table → faiblesses par adversaire.
- **Cartes faibles** : reste en main, impact sur les victoires quand on la pioche, coût trop élevé ; elles sont marquées ⚠ dans la liste et en rouge sur le mur.
- **Amélioration** : échanges proposés (jusqu'à 6, 10 si la structure est mauvaise), cherchés sur les pires adversaires, puis **vérifiés sur des parties jamais vues** avec un z-score. Verdict honnête : *confirmée / probable / faible / non confirmée* ; « Appliquer » seulement recommandé si l'amélioration est prouvée.
- Mesuré : un deck volontairement injouable (40 cartes les plus chères) passe de 0 % à 32 % (160 parties neuves, z = 8,7) ; sur des decks déjà bons du jeu, l'outil dit honnêtement que l'amélioration n'est **pas prouvée**.
- Tests : `node bridge/test_analysis.cjs`, `node bridge/test_custom_deck.cjs` (le deck envoyé est bien celui joué) et le test bout en bout `godot --path . -- --custom-e2e` : construit un deck avec de vrais clics → analyse → amélioration → application → enregistrement → choix dans le menu → duel complet.

## Campagne 3D « Les Cendres du Signal » (itération 6)
- **Mêmes données et mêmes règles de progression que le jeu mobile** : le module d'histoire (15 chapitres, 5 actes, quiz, épilogues) est lu dans le runtime publié par `bridge/story_bridge.cjs`. Rien n'est recopié, donc rien ne peut diverger.
- **Carte 3D** : 15 pylônes le long d'une route ; les chapitres se débloquent dans l'ordre, les terminés passent au vert.
- **Chapitre** : briefing avec dialogue qui s'écrit (deux duellistes Blender sur scène, le partenaire — Mara, Iris, Kite, Voss — fait des gestes), **leçons des 10 cartes** sur un mur 3D (2 quiz de lecture + 1 décision tactique par carte, or = maîtrisée), **atelier de combo**, **décision narrative** avec sa conséquence, **duel réel** contre l'adversaire du chapitre à son niveau, puis scellé du chapitre.
- **Honnêteté du moteur** : une mauvaise réponse ne fait pas progresser (vérifiée côté pont, jamais côté client), un chapitre ne se scelle pas sans ses prérequis, un duel **perdu n'est jamais enregistré**, un duel gagné l'est ; l'épilogue suit le dernier choix ; journal des décisions.
- Sauvegarde : `user://campaign.json`.
- Tests : `node bridge/test_campaign.cjs` (15 chapitres, 450 quiz, refus des réponses fausses/scellés prématurés/défaites, épilogue, vrai duel gagné) et `godot --path . -- --campaign-e2e` (chapitre 1 entièrement joué par de vrais clics : carte → 30 quiz → combo → décision → scellé → duel gagné → retour à la campagne).
- Les illustrations HQ de la campagne mobile ne sont pas reprises (art privé) : ici décors et personnages 3D originaux.

## Pas encore fait (prochaines étapes)
- Animations de combat plus riches, lancer de dés animé, éditeur de deck et campagne en 3D.
- Export Android : le pont Node n'existe pas sur mobile ; il faudra embarquer le moteur (QuickJS) ou le porter.
- Vraie musique, version mobile (Android), cinématiques entre chapitres, chapitres 2 à 15 jouables à la main (seul le chapitre 1 est joué par clics ; les 15 le sont par le pont).
