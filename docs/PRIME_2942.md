# 7 Gigs PRIME · Extension graphique 2.9.42

Cette extension se charge dans l’application Android PRIME existante. Aucun APK à installer. L’application habituelle garde ses propres données sur le téléphone. La version TEST séparée possède un stockage distinct.

| Accueil | Plateau de duel |
| --- | --- |
| ![Accueil avec le dernier train au-dessus du port](prime-2942/accueil.png) | ![Plateau avec repères en couleur et cibles distinguées](prime-2942/duel.png) |
| **Prologue** | **ATHENA** |
| ![Premier contact dans les rues de Watson](prime-2942/prologue.png) | ![Atelier de deck](prime-2942/athena.png) |

## Ce qui change pendant la partie

- À l’accueil, le train surplombe le port de Watson. La pluie respecte le réglage de réduction des animations. Le bouton principal propose de poursuivre la campagne à partir de la sauvegarde.
- Le plateau sépare les camps par la couleur et les repères de position. Un liseré doré signale les cartes jouables. Les contours pointillés indiquent les cibles disponibles pendant la sélection. Le journal reste accessible dès le début du duel.
- Le bilan compare vos Gigs, attaques, blocages et vols avec ceux de l’adversaire. Les barres se lisent par ligne. Les chiffres indiquent les valeurs exactes.
- L’histoire suit le sort de Noor au fil des 15 chapitres. Les messages dépendent de vos décisions et de vos victoires. La progression du récit et la maîtrise des cartes sont comptées séparément.
- ATHENA permet de comparer des variantes avant de conserver celle qui convient. Les illustrations françaises des cartes restent sur l’appareil.

![Commandes du duel en mode paysage](prime-2942/paysage.png)

![Bilan en fin de partie](prime-2942/bilan.png)

Pour afficher les valeurs en grand pendant le duel, ouvrez le menu du plateau et basculez **Affichage combat** sur **cartes tactiques**. Vous pouvez revenir à **images seules** à tout moment. En paysage, faites défiler le bilan pour retrouver les actions de fin de partie.

## Activer l’extension une fois publiée

1. Sur le téléphone où vous jouez déjà, ouvrez **7 Gigs PRIME**, puis **Menu → Mise à jour · Vérifier sur GitHub**.
2. Si le jeu propose deux options, choisissez **Vérifier les mises à jour GitHub**. L’import du paquet HQ est réservé à une ancienne version.
3. Quand **Nouvelle mise à jour PRIME 2.9.42** apparaît, touchez **Télécharger**, puis **Activer et relancer**. Vous pouvez aussi choisir **Au prochain lancement**.
4. Le menu indique désormais **PRIME 2.9.42**. Un duel interrompu se reprend au dernier point sauvegardé.

Si le jeu indique qu’il est à jour sur la 2.9.40, le canal de diffusion ne lui propose pas encore la 2.9.42. Gardez l’application et ses données.

## Résultats des tests

[Contrôles automatisés sur GitHub](https://github.com/yuri85300-design/lifequest/actions/runs/50046914281) · [Code testé](https://github.com/yuri85300-design/lifequest/commit/260454e4a17b814a56e336478be3311524e4af10)

- **Contenu** — 855 818 octets, uniquement `index.html` et `ai-worker.js`. Les fichiers du moteur et du calcul des coups ont été comparés octet par octet à leurs références. Le jeu réutilise les 150 illustrations VF.
- **Migration** — dans Chromium, ouverture de l’archive 2.9.40 distribuée, puis de la 2.9.42 sur la même origine. Les 12 entrées de sauvegarde du test sont restées identiques octet par octet. Les 23 contrôles de migration et de bilan ont réussi. Vérification du deck personnalisé, du brouillon, de la collection, des préférences, de NIGHTMARE, du choix effectué au premier chapitre, de la reprise au deuxième chapitre et du duel repris jusqu’au bilan.
- **Affichage** — cinq formats de 320 × 640 à 1 280 × 800 pour l’accueil et quatre pour le plateau. Captures issues du jeu sous Chromium avec les cartes locales. La position de duel est construite pour tester les commandes et les exemplaires identiques.
- **Mise à jour** — exécution en environnement Java isolé des méthodes d’installation et d’activation des lanceurs Android 2.5.4 et 2.5.5 avec des préférences simulées. Deux redémarrages et rejet d’une archive tronquée.
- **Limites** — aucun essai sur un Samsung physique. La vérification du bouton de mise à jour utilise une simulation de l’interface Android. Le téléchargement depuis le canal commun reste à contrôler après publication. Les 359 scénarios de règles réussis ne valent pas certification de toutes les interactions.

Empreinte SHA-256 du paquet testé  
`988b5b7a435c71d00109908182bb2db909731b1aeb6516e9b639835a5977ae6a`
