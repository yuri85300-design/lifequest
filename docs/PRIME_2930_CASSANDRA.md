# PRIME 2.9.30 — ATHENA CASSANDRA

CASSANDRA is an experimental opponent-model candidate in the deck laboratory, not a change to the TCG engine, campaign, solo AI or NIGHTMARE. Prior modules remain integrated.

## Observable inputs and model
Five known simulated styles (adaptive, aggro, defense, control, economy), nine main-action categories and six contexts. The model uses turn number, Gig counts, visible board counts, ready Eddies and public hand size. It observes the chosen opponent main-action category; no card identities from hidden zones, opponent alternatives, or actual opponent style label enter runtime inference. The simulator's opponent wrapper supplies categories at action selection, before application; only completed duels enter training. Effects, reactions and exact revealed card identities are not modeled. In a real multiplayer integration, use equivalent public events after execution.

Each style/context/action count is fitted from at most 80 events per completed training duel. Dirichlet-style smoothing prevents zero likelihoods. Start with uniform style weights; update a tempered likelihood with an 8% uniform mixture per event to accommodate style changes. These are relative hypotheses over five modeled policies, not proof of private intent or calibrated probabilities of actual human goals.

## Qualification and arbitration
20 training and 20 holdout duels in quick mode; 40+40 in deep mode, paired seats and disjoint seeds. Style Brier score compared with uniform and next-action Brier score compared with a pooled context model; average within duel, then within seed clusters. Require both scores to improve and all holdout clusters to be present before entering ATHENA selection. No holdout data fit the model. This exploratory gate is not proof of statistical significance.

When enough actions have been seen and the most likely style exceeds the confidence and margin thresholds, compare the ordinary NEXUS move and one legal alternative using the two most plausible opposing styles. Both paired ORACLE projections must favor the alternative by >0.025, with mean >0.06; otherwise abstain. Maximum three checks and twelve projections per duel. The inherited ORACLE simulator samples hidden worlds using the known hidden-card multiset; only the classifier itself is restricted to public observations. No direct inference of hidden hands or guaranteed future action.

Existing ATHENA selection, independent validation A/B and Hall of Fame gates remain mandatory. The model is retained with the accepted ATHENA report when selected and accepted; there is no dedicated cross-session opponent profile database or automatic reuse of saved models yet. Prediction accuracy and win-rate gains on actual gameplay remain unverified.

## Tests
Dedicated browser suite: synthetic posterior convergence and adaptation, Brier scores, hidden identity access trap, disjoint scenario seeds, cancellation, unchanged storage and deck, complete duels and branch budget. Extended ATHENA end-to-end regression and retained all prior tests. Publication requires full CI, unchanged engine and monotonic manifest guard.
