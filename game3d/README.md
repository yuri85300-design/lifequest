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

## Pas encore fait (prochaines étapes)
- Animations de combat plus riches, lancer de dés animé, éditeur de deck et campagne en 3D.
- Export Android : le pont Node n'existe pas sur mobile ; il faudra embarquer le moteur (QuickJS) ou le porter.
- Vraie musique, version mobile (Android), campagne en 3D.
