# PRIME 2.9.23 — ATHENA métacognition

Trois politiques de contrôle (balanced, skeptical, frugal) sont comparées à la référence ATHENA 2.9.22 dans la sélection de pilotage avant deux validations finales. Incertitude heuristique sur différences appariées, amplitude, inversion de classement ; deux mondes supplémentaires si budget disponible, mêmes actions et même horizon, correction PROMETHEUS cohérente. Aucune probabilité calibrée. Abstention si gain insuffisant. Les prévisions de l'action jouée sont comparées à l'état réellement atteint à horizon deux tours ou fin terminale, sur la valeur historique fixe. Les erreurs d'un même tour cible ne sont comptées qu'une fois pour la confiance. Deux erreurs successives ou stagnation répétée derrière déclenchent un changement unique vers le profil de contre-stratégie public, sans règles NEXUS apprises ni modèle PROMETHEUS. Désactivation temporaire du modèle dès une erreur excessive. Budget 96 branches et 384 unités de tours nominaux ; les recherches méta ont un horizon constant de deux tours supplémentaires. Le coût nominal ne mesure pas le CPU. Les seuils sont choisis parmi trois profils sur le banc de sélection ; pas d'auto-réécriture ni de garantie d'amélioration. Le modèle sélectionné n'est mémorisé que si les validations finales existantes passent. Pas de modification du moteur, du solo, des sauvegardes de jeu, de la campagne ou de NIGHTMARE. Tests navigateur et migration ajoutés, publication CI conditionnelle.

Contrôle hors navigateur sur moteur embarqué avec archive compétitive vide, 160 duels complets, même deck et mêmes scénarios pour chaque politique :
```json
[
  {
    "profile": "2.9.22",
    "score": 0.775,
    "trace": {
      "decisions": 1284,
      "quick": 379,
      "deep": 133,
      "none": 772,
      "branches": 3798,
      "failures": 0,
      "changed": 162,
      "work": 12954,
      "uncertain": 0,
      "refined": 0,
      "abstained": 0,
      "observed": 0,
      "absError": 0,
      "switches": 0,
      "stallAlerts": 0
    },
    "comparison": null
  },
  {
    "profile": "balanced",
    "score": 0.775,
    "trace": {
      "decisions": 1309,
      "quick": 349,
      "deep": 293,
      "none": 960,
      "branches": 3812,
      "failures": 0,
      "changed": 43,
      "work": 11436,
      "uncertain": 310,
      "refined": 293,
      "abstained": 145,
      "observed": 349,
      "absError": 49.700753389961534,
      "switches": 19,
      "stallAlerts": 19
    },
    "comparison": {
      "n": 40,
      "excluded": 0,
      "base": {
        "n": 40,
        "w": 31,
        "l": 9,
        "d": 0,
        "score": 0.775,
        "turns": 12.675,
        "gap": 3.25,
        "incomplete": 0,
        "errors": 0
      },
      "variant": {
        "n": 40,
        "w": 31,
        "l": 9,
        "d": 0,
        "score": 0.775,
        "turns": 12.625,
        "gap": 2.7,
        "incomplete": 0,
        "errors": 0
      },
      "better": 2,
      "worse": 2,
      "same": 36,
      "delta": 0,
      "spread": 32.025630761017425,
      "clusters": 20,
      "lower": -54.73328305111974
    }
  },
  {
    "profile": "skeptical",
    "score": 0.8,
    "trace": {
      "decisions": 1296,
      "quick": 342,
      "deep": 299,
      "none": 954,
      "branches": 3812,
      "failures": 0,
      "changed": 44,
      "work": 11436,
      "uncertain": 314,
      "refined": 299,
      "abstained": 142,
      "observed": 342,
      "absError": 43.615471249597775,
      "switches": 18,
      "stallAlerts": 16
    },
    "comparison": {
      "n": 40,
      "excluded": 0,
      "base": {
        "n": 40,
        "w": 31,
        "l": 9,
        "d": 0,
        "score": 0.775,
        "turns": 12.675,
        "gap": 3.25,
        "incomplete": 0,
        "errors": 0
      },
      "variant": {
        "n": 40,
        "w": 32,
        "l": 8,
        "d": 0,
        "score": 0.8,
        "turns": 12.575,
        "gap": 3.25,
        "incomplete": 0,
        "errors": 0
      },
      "better": 2,
      "worse": 1,
      "same": 37,
      "delta": 2.500000000000002,
      "spread": 27.61920550668524,
      "clusters": 20,
      "lower": -52.23328305111974
    }
  },
  {
    "profile": "frugal",
    "score": 0.725,
    "trace": {
      "decisions": 1312,
      "quick": 337,
      "deep": 305,
      "none": 975,
      "branches": 3818,
      "failures": 0,
      "changed": 23,
      "work": 11454,
      "uncertain": 320,
      "refined": 305,
      "abstained": 151,
      "observed": 337,
      "absError": 42.572776183692405,
      "switches": 13,
      "stallAlerts": 13
    },
    "comparison": {
      "n": 40,
      "excluded": 0,
      "base": {
        "n": 40,
        "w": 31,
        "l": 9,
        "d": 0,
        "score": 0.775,
        "turns": 12.675,
        "gap": 3.25,
        "incomplete": 0,
        "errors": 0
      },
      "variant": {
        "n": 40,
        "w": 29,
        "l": 11,
        "d": 0,
        "score": 0.725,
        "turns": 12.725,
        "gap": 2.7,
        "incomplete": 0,
        "errors": 0
      },
      "better": 2,
      "worse": 4,
      "same": 34,
      "delta": -5.000000000000004,
      "spread": 38.89499341586928,
      "clusters": 20,
      "lower": -59.73328305111975
    }
  }
]
```
