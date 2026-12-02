# PRIME 2.9.35 — DARWIN évolution continue

Prepared on an isolated branch while the full 2.9.34 browser audit is running. No merge or release until verified.

- ATHENA continues to be the single laboratory entry point; a used requested series automatically advances to a fresh available ATHENA series.
- DARWIN reserves a globally increasing local cycle number before testing. Its persistent seed domain differs from earlier DARWIN training. Every cycle uses separate generation and holdout phases. The seed ledger is not reset when a profile is evicted.
- Compatibility fingerprint includes the engine rules hash, canonical original deck, reference brain and optional collection. Up to six profiles, two retained lineages per profile, 64 recent evaluated configurations per profile and 420,000 serialized characters. History is local; it is not cross-device or unlimited.
- After each completed generation, the two selected complete lineages and recent evaluated deck signatures are saved. Cancellation keeps previous checkpoints; a partial generation is discarded. The next cycle retests retained candidates on fresh scenarios and can propose new mutations, search beyond recent alternatives, and cross compatible lineages. Scores from different cycles are not directly ranked against each other.
- Final holdout outcomes are stored separately as an indicative validation summary. They do not update the training archive or bypass the existing promotion/composition gates. The original deck, campaign and NIGHTMARE remain unchanged.
- Storage corruption or a failed checkpoint blocks continued learning without overwriting the old record. Concurrent writes are guarded by snapshot comparison and session identity; this does not provide transactional multi-device synchronization.
- The process is repeatable across launches while the user runs the laboratory, not perpetual background computation. Storage and seed domains are bounded. The laboratory may plateau, and no global optimum is guaranteed.
- Browser continuity regression exercises two actual partial cycles, reload, cancellation, storage guards, fresh ATHENA seed selection and UI status. Baseline audit run 46868554367 must succeed before the new branch's full audit. No OTA publication in either audit workflow.
