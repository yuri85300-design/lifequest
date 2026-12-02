# PRIME 2.9.21 — PROMETHEUS

Apprentissage supervisé d'une correction résiduelle à l'évaluation ORACLE. Dix paramètres bornés (biais, valeur historique, Gigs, Street Cred, unités, main, Eddies, Légendes, pioche, initiative). Une observation correspond à l'action réellement jouée dans un duel simulé, puis la fin du tour courant + deux tours supplémentaires, ou une fin de partie réelle avant cet horizon. Les deux futurs échantillonnés de l'action choisie sont conservés. Une partie incomplète ou erronée ne fournit aucune donnée d'entraînement. Les autres actions ne sont pas des contre-factuels observés.

La cible est fixe : valeur historique à l'horizon ou résultat terminal +1/0/-1. Ce n'est pas une probabilité de victoire. Huit passes de gradient régularisé, coefficients bornés à +/-0.65, résultats terminaux immuables. Deux séries de validation inédites : la RMSE est comparée sur exactement les mêmes prévisions de référence (les caractéristiques des mondes restent figées) et les performances de jeu sur des duels appariés. Correction persistante seulement si au moins 40 observations d'entraînement, tous les duels d'entraînement complets, au moins 20 observations dans chaque validation, baisse RMSE sur les deux lots, et gain robuste de duel selon le verrou NEXUS. Les séries sont réservées localement. Mémoire par deck, règles NEXUS et cerveau, 32 entrées maximum. Le modèle validé est repris à la session suivante de PROMETHEUS. Le modèle validé est utilisé par ORACLE rapide (même horizon de deux tours) ; ORACLE approfondi, solo et NIGHTMARE restent inchangés. La recherche reste à listes connues et horizon borné. Aucun changement du moteur, sauvegardes de jeu, campagne ou certification sémantique.

10/20/40 duels par lot, 5 lots, maximum 200 duels dont chacun jusqu'à 48 projections, soit 9600 branches. Tests écrits, publication conditionnée à la réussite de la CI, à la migration depuis 2.9.20 et à une migration testée depuis l'archive OTA réellement active (2.9.16 à 2.9.20), dont le SHA-256 est vérifié. Le manifeste monotone reste obligatoire.

Correction du surapprentissage : validation croisée par groupes de duels (les deux sièges d'une graine ensemble), choix d'une amplitude parmi 0, 0.125, 0.25, 0.5 et 1 à partir des erreurs hors plis. Les deux séries finales ne servent jamais au réglage. Le modèle sans correction reste candidat si aucun gain hors plis n'est observé. Seul ORACLE rapide utilise le modèle validé et mémorisé ; aucun apprentissage sur les données finales.

Exécutions de contrôle hors navigateur, à partir du moteur embarqué et du code du laboratoire, sans stockage persistant :
```json
[
  {
    "seed": 811,
    "volume": 10,
    "done": 50,
    "trainingComplete": 10,
    "training": {
      "before": {
        "n": 80,
        "mae": 0.15862145236171094,
        "rmse": 0.20406287766172682,
        "bias": 0.05744472300552429
      },
      "after": {
        "n": 80,
        "mae": 0.14301305099392186,
        "rmse": 0.18322518528945472,
        "bias": 0.025340420081448795
      }
    },
    "errorsA": {
      "before": {
        "n": 80,
        "mae": 0.13060140878652632,
        "rmse": 0.16091876979319147,
        "bias": -0.017260731595919485
      },
      "after": {
        "n": 80,
        "mae": 0.12804104201347127,
        "rmse": 0.1631009163408539,
        "bias": -0.0588581120291881
      }
    },
    "errorsB": {
      "before": {
        "n": 80,
        "mae": 0.10824709664378365,
        "rmse": 0.15504787144981616,
        "bias": 0.022254052582235916
      },
      "after": {
        "n": 80,
        "mae": 0.1088542746158561,
        "rmse": 0.1474193276747378,
        "bias": -0.007531860459080203
      }
    },
    "first": -9.999999999999998,
    "second": 9.999999999999998,
    "base": 0.75,
    "variant": 0.75,
    "pooled": 0,
    "lower": -77.404551204099,
    "accepted": false,
    "complete": 20,
    "errors": 0,
    "tuning": {
      "scale": 0.5,
      "folds": 5,
      "scores": [
        {
          "scale": 0,
          "n": 80,
          "rmse": 0.20406287766172682
        },
        {
          "scale": 0.125,
          "n": 80,
          "rmse": 0.20244480075442436
        },
        {
          "scale": 0.25,
          "n": 80,
          "rmse": 0.20140739360563156
        },
        {
          "scale": 0.5,
          "n": 80,
          "rmse": 0.201105505874028
        },
        {
          "scale": 1,
          "n": 80,
          "rmse": 0.20752352995199486
        }
      ]
    }
  },
  {
    "seed": 812,
    "volume": 20,
    "done": 100,
    "trainingComplete": 20,
    "training": {
      "before": {
        "n": 160,
        "mae": 0.11198398956615338,
        "rmse": 0.156977452309398,
        "bias": 0.008905740670794924
      },
      "after": {
        "n": 160,
        "mae": 0.1101756657409269,
        "rmse": 0.14989215908417372,
        "bias": -0.0024939101451328786
      }
    },
    "errorsA": {
      "before": {
        "n": 160,
        "mae": 0.14128332985896344,
        "rmse": 0.1887153892658869,
        "bias": -0.037885258779938404
      },
      "after": {
        "n": 160,
        "mae": 0.14407522226210662,
        "rmse": 0.19013902621643958,
        "bias": -0.042813150658723015
      }
    },
    "errorsB": {
      "before": {
        "n": 160,
        "mae": 0.13300230726619497,
        "rmse": 0.17383638752395378,
        "bias": 0.02784105132676971
      },
      "after": {
        "n": 160,
        "mae": 0.13368273234533257,
        "rmse": 0.17223222510774586,
        "bias": 0.022347991134639027
      }
    },
    "first": 0,
    "second": 5.000000000000004,
    "base": 0.725,
    "variant": 0.75,
    "pooled": 2.500000000000002,
    "lower": -52.23328305111974,
    "accepted": false,
    "complete": 40,
    "errors": 0,
    "tuning": {
      "scale": 0.5,
      "folds": 10,
      "scores": [
        {
          "scale": 0,
          "n": 160,
          "rmse": 0.156977452309398
        },
        {
          "scale": 0.125,
          "n": 160,
          "rmse": 0.15602225179922086
        },
        {
          "scale": 0.25,
          "n": 160,
          "rmse": 0.1553636303417625
        },
        {
          "scale": 0.5,
          "n": 160,
          "rmse": 0.1549495496814468
        },
        {
          "scale": 1,
          "n": 160,
          "rmse": 0.1577310312391709
        }
      ]
    }
  }
]
```
