# PRIME 2.9.28 — ATHENA MNEMOSYNE

## Scope
Persistent, local, bounded experience archive for PANTHEON (expert calibration and paired council validation) and ATHENA's direct screening, policy selection, final validation and Hall duels. The individual internal duels of earlier modules (GENESIS, NEXUS, etc.) are not yet captured by this archive. No change to the game engine, campaign, player deck, solo or NIGHTMARE.

Records include exact deck/brain/policy fingerprint, opponent and scenario, seed and seat, terminal score and turn, Gig gap, contexts, counts of recommended legal main actions, branch count and forecast observation/error telemetry. These are descriptive observations; action counts do not establish causal value. No full replay or counterfactual is treated as an observed win. Failed/incomplete simulations and failed forecast branches do not enter the archive.

## Reuse and isolation
The new key septgigs.athenaMemoryV1 is separate from previous save keys. Two rolling buffers retain at most 512 entries and 400,000 serialized characters each (whichever is smaller); calibration and general archive eviction are independent. Exact duplicate retained scenarios are ignored. Each ATHENA run freezes its prior history before any new duels. PANTHEON reuses only compatible calibration observations with identical rules hash, deck, brain and expert genome; current series seeds are excluded, historical observations receive half weight, at most 12 old observations per expert/context. Validation and Hall results are archived but not used to fit expert weights. Existing selection and promotion gates are unchanged. Batch finally checkpoints retain completed duels on cancellation; abruptly closing the app can lose the current batch. Storage errors fail non-destructively; the result includes a save indicator. No cross-device synchronization.

## Tests
Real PANTHEON duel fixture with 80 duels, reload and persistence; duplicates; incompatible fingerprint; exclusion of current seeds; validation isolation; rejected incomplete and failed duels; corrupt memory preserved; weighted reliability. Existing tests and byte-identical engine comparison remain in OTA workflow. Tests need execution before publication.
