# LAI-09: #379 review follow-ups (single probe, privacy refusal on the fallback, audit notes)

**Status:** Development Complete (draft PR from main `9cd87048`, which has #379 merged). Not
merged, no owner acceptance.

LAI-10's four #379 notes (`docs/engineering/ai-engine-completion-evidence.md`, section 3):

1. **Audit label.** An open primary with too little budget left for the fallback is audited
   CIRCUIT_OPEN, not as a budget outcome. The audit can't tell the two apart. This is documented
   in `docs/AI_COST_CONTROLS.md`; adding an audit value would mean a model choice change and a
   migration.
2. **Single probe: fixed.** `circuit.acquire(client)` lets one turn at a time probe a recovering
   target. Other turns are refused until the probe's outcome is recorded or a lease of
   `LAI_AI_BREAKER_OPEN_SECONDS` expires, so an unrecorded probe can't hold the gate shut for good.
   The router calls `acquire` once, right before the call. The pipeline's own check still uses
   `is_open`, which only looks and doesn't take the probe. Any recorded outcome ends a probe.
3. **Fake targets keep no breaker state.** Documented, not changed. An unscripted fake never fails,
   so its breaker could never trip anyway. Sharing fake clients across turns would leak state
   between tests. Tests inject a breaker and scripted clients.
4. **A privacy refusal masked the primary's failure: fixed.** When the primary failed and the
   external fallback refuses the request in the privacy review, the router now re-raises the
   primary's failure, with `served_by` set to the primary. The audit therefore shows the real,
   charged call. Before, the pipeline saw REQUEST_REJECTED and treated the turn as "nothing sent",
   so the primary's call went uncharged. A refusal with no earlier call, for example when the
   primary is open, is still reported as REQUEST_REJECTED.

- **Review note (LAI-10):** a probe taken without a call (privacy refusal, spent budget) is
  released at once (`circuit.release`), not held until the lease expires.
- **Contracts:** no change to any response shape, schema, endpoint or migration.
- **Tests:** `apps/ai/tests/test_breaker_followups.py` (13 passed). The regression run across
  `apps/ai`, `question_studio`, `npcs`, `game_sessions`, `education`, `jobs` and `speech` gave
  2,826 passed and 3 skipped, run with `POSTGRES_DB=lai_lai09` and `-n 4`. `tests/lambda`: 216
  passed.
