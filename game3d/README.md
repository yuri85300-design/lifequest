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

## Pas encore fait (prochaines étapes)
- Clic direct sur les cartes (aujourd'hui : liste d'actions à droite), animations de combat, dés de Gig en 3D.
- Export Android : le pont Node n'existe pas sur mobile ; il faudra embarquer le moteur (QuickJS) ou le porter.
- Sons/musique, menu, éditeur de deck et campagne reliés au 3D, modèles de personnages (Blender).
