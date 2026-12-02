# PRIME 2.9.29 — ATHENA CHRONOS

CHRONOS adds retrospective paired counterfactual analysis to ATHENA's laboratory. It does not modify the TCG engine, campaign, solo mode, or NIGHTMARE. Existing MNEMOSYNE evidence stays separate and compatible.

## Training protocol

For each leader, a new series of 10 (quick) or 20 (deep) real simulator duels uses an unchanged NEXUS pilot. It captures at most two stable main-phase decision snapshots before the engine applies the chosen move: the first eligible decision and one subsequent higher-priority context. At each point, the best heuristic alternative of a different action type is selected from legal moves. No branches are run until the original duel has ended naturally. Then baseline and alternative are each tested in three common randomized hidden-card worlds, with the same continuation policies, opponent profile, and two-turn forecast horizon. A failed branch discards the duel's counterfactual evidence; incomplete or errored original duels cannot produce candidate lessons.

Deltas represent bounded evaluator differences, not win probabilities or observed alternative outcomes. They are never added to MNEMOSYNE's observed win/loss statistics. Raw state snapshots are temporary and not serialized, so old 2.9.28 duels cannot be reconstructed. This is a bounded sample, not a complete decision-tree search. Oracle's determinization limitations remain inherited.

## Reuse and safety

Separate local key septgigs.athenaChronosV1 stores at most 256 records and 350,000 serialized characters, deduplicated by compatible fingerprint, scenario seed, seat, turn and action types. History freezes before ATHENA begins; current training seeds are excluded from reused rows. Fingerprint binds rules hash, deck, brain and NEXUS rules. No validation or Hall outcomes enter CHRONOS training. The result includes a save indicator; invalid storage is preserved, not reset.

Lessons group context and baseline/alternative action types and average within each scenario seed (paired seats do not count as independent samples). Minimum three distinct seeds, mean advantage greater than 0.08 and at least two thirds of seed clusters above 0.025. These are exploratory filters, not statistical proof. A learned pattern only nominates an alternative during live laboratory evaluation. At most three checks and 12 branches per duel; two new paired worlds must both show a positive margin above 0.025 and average above 0.06 before the legal alternative is selected. Otherwise retain NEXUS move. The existing ATHENA policy selection, independent validation A/B and Hall promotion gates are unchanged. The CHRONOS pilot is only an additional experimental candidate.

## Verification

Syntax and byte-identical engine comparison performed before commit. Added dedicated browser regression covering deterministic training, capture limits, persistence/reload, deduplication, clustered evidence, invalid storage, seed separation, no-write mode, cancellation and live verification budgets. Updated ATHENA integration test and retained previous release regressions. OTA publication requires full CI and monotone manifest guard. No competitive superiority claimed before results.
