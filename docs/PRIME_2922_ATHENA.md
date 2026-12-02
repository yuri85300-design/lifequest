# PRIME 2.9.22 — ATHENA

Un bouton coordonne l'optimisation par cartes et population, métagame, mémoire Hall of Fame, GENESIS, OMEGA, SINGULARITY, NEXUS, PROMETHEUS et ORACLE. Les candidats légaux et possédés (si l'option est activée) sont comparés sur un banc commun, puis le meilleur deck subit une sélection de pilotage (style, NEXUS, ATHENA adaptatif). Le budget de projection est borné à 96 branches par duel : rapide si écart heuristique faible, profond dans une situation critique, sinon politique NEXUS. Les corrections PROMETHEUS ne sont utilisées qu'au même horizon et si déjà validées. Deux séries finales distinctes et un contrôle historique si disponible, jamais utilisées pour choisir le finaliste. Aucune victoire artificielle. Les modèles et le Hall existants restent inchangés durant l'orchestration. Mémoire ATHENA de 16 résultats robustes ; export JSON pour tous les rapports ; copie volontaire du finaliste en deck personnel (cartes uniquement, pas de pilotage en solo). La validation finale n'est pas une garantie de tournoi. Le mode rapide est exploratoire, 10 duels par série ; approfondi 100. Limites de 3000/7500 duels par session, annulation entre duels et projections. Les spécialistes restent disponibles. Aucun changement moteur, campagne ou NIGHTMARE. Tests navigateur ajoutés et publication conditionnelle.

Deux listes distinctes sont retenues pour apprendre leurs stratégies respectives. Le deck original est systématiquement candidat à la sélection du pilotage ; sur égalité il demeure prioritaire. Les anciens résultats robustes d'ATHENA, compatibles avec le deck et le cerveau, sont réintroduits dans la recherche. Les contre-stratégies utilisent le vrai profil dynamique. Les simulations d'ORACLE sont comptées même lorsque son pilotage n'est pas retenu. Exécution de contrôle hors navigateur à partir du moteur et du laboratoire (aucune sauvegarde) :
```json
{
  "done": 1610,
  "stages": [
    {
      "name": "Population et cartes",
      "duels": 290,
      "candidates": 2,
      "detail": null
    },
    {
      "name": "Métagame et HALL OF FAME",
      "duels": 160,
      "candidates": 0,
      "detail": null
    },
    {
      "name": "GENESIS",
      "duels": 120,
      "candidates": 1,
      "detail": null
    },
    {
      "name": "OMEGA",
      "duels": 160,
      "candidates": 1,
      "detail": null
    },
    {
      "name": "SINGULARITY",
      "duels": 320,
      "candidates": 1,
      "detail": null
    },
    {
      "name": "NEXUS · tête",
      "duels": 100,
      "candidates": 0,
      "detail": "Aucune stratégie distincte retenue."
    },
    {
      "name": "PROMETHEUS · tête",
      "duels": 50,
      "candidates": 0,
      "detail": null
    },
    {
      "name": "NEXUS · alternative",
      "duels": 140,
      "candidates": 0,
      "detail": null
    },
    {
      "name": "PROMETHEUS · alternative",
      "duels": 50,
      "candidates": 0,
      "detail": null
    }
  ],
  "ranking": [
    {
      "origin": "Original",
      "style": "adaptive",
      "score": 0.9
    },
    {
      "origin": "Population",
      "style": "economy",
      "score": 0.9
    },
    {
      "origin": "Pilotage",
      "style": "economy",
      "score": 0.9
    },
    {
      "origin": "GENESIS",
      "style": "adaptive",
      "score": 0.8
    },
    {
      "origin": "OMEGA",
      "style": "economy",
      "score": 0.6
    },
    {
      "origin": "SINGULARITY",
      "style": "aggro",
      "score": 0.5
    }
  ],
  "policyRank": [
    {
      "origin": "Original",
      "mode": "style",
      "score": 0.85,
      "compute": {
        "decisions": 0,
        "quick": 0,
        "deep": 0,
        "none": 0,
        "branches": 0,
        "failures": 0,
        "changed": 0
      }
    },
    {
      "origin": "Original + NEXUS",
      "mode": "nexus",
      "score": 0.85,
      "compute": {
        "decisions": 0,
        "quick": 0,
        "deep": 0,
        "none": 0,
        "branches": 0,
        "failures": 0,
        "changed": 0
      }
    },
    {
      "origin": "Population",
      "mode": "style",
      "score": 0.85,
      "compute": {
        "decisions": 0,
        "quick": 0,
        "deep": 0,
        "none": 0,
        "branches": 0,
        "failures": 0,
        "changed": 0
      }
    },
    {
      "origin": "Population + NEXUS",
      "mode": "nexus",
      "score": 0.85,
      "compute": {
        "decisions": 0,
        "quick": 0,
        "deep": 0,
        "none": 0,
        "branches": 0,
        "failures": 0,
        "changed": 0
      }
    },
    {
      "origin": "Population + ATHENA / ORACLE",
      "mode": "athena",
      "score": 0.85,
      "compute": {
        "decisions": 650,
        "quick": 211,
        "deep": 53,
        "none": 386,
        "branches": 1878,
        "failures": 0,
        "changed": 87
      }
    },
    {
      "origin": "Original + ATHENA / ORACLE",
      "mode": "athena",
      "score": 0.8,
      "compute": {
        "decisions": 637,
        "quick": 200,
        "deep": 62,
        "none": 375,
        "branches": 1901,
        "failures": 0,
        "changed": 80
      }
    }
  ],
  "pooled": {
    "n": 20,
    "excluded": 0,
    "base": {
      "n": 20,
      "w": 17,
      "l": 3,
      "d": 0,
      "score": 0.85,
      "turns": 12.6,
      "gap": 3.5,
      "incomplete": 0,
      "errors": 0
    },
    "variant": {
      "n": 20,
      "w": 17,
      "l": 3,
      "d": 0,
      "score": 0.85,
      "turns": 12.6,
      "gap": 3.5,
      "incomplete": 0,
      "errors": 0
    },
    "better": 0,
    "worse": 0,
    "same": 20,
    "delta": 0,
    "spread": 0,
    "clusters": 10,
    "lower": -77.404551204099
  },
  "accepted": false,
  "compute": {
    "decisions": 0,
    "quick": 0,
    "deep": 0,
    "none": 0,
    "branches": 0,
    "failures": 0,
    "changed": 0
  },
  "screenCompute": {
    "decisions": 1287,
    "quick": 411,
    "deep": 115,
    "none": 761,
    "branches": 3779,
    "failures": 0,
    "changed": 167
  },
  "learning": [
    {
      "origin": "Original",
      "deck": "Le Casse (Mercenaires)",
      "nexus": {
        "accepted": false,
        "used": 0
      },
      "prometheus": {
        "accepted": false,
        "used": false
      }
    },
    {
      "origin": "Population",
      "deck": "Le Casse (Mercenaires)",
      "nexus": {
        "accepted": false,
        "used": 0
      },
      "prometheus": {
        "accepted": false,
        "used": false
      }
    }
  ],
  "changes": {
    "removed": [],
    "added": [],
    "legendsRemoved": [],
    "legendsAdded": []
  }
}
```
