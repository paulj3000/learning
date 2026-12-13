## AI-EVIDENCE-01: AI engine completion evidence (2026-12-12, `docs/AI-EVIDENCE-01-ai-engine-evidence`)

**Status: Development Complete (docs only). Not owner acceptance.**

- Baseline `main` `13c7e7f5`.
- Adds `docs/engineering/ai-engine-completion-evidence.md`. It follows the shape of the asset engine record (#389). For each AI capability it gives:
  - the delivering PR, its head and its merge commit;
  - the tests and their counts;
  - what is still missing;
  - what the owner needs to check.
- The capabilities are:
  - provider interface and registry;
  - Bedrock and fake providers;
  - turn time budget;
  - retry policy;
  - malformed output;
  - input and output safety;
  - privacy review;
  - circuit breaker;
  - usage and cost limits;
  - cache;
  - fallbacks and outage behaviour;
  - AI settings;
  - director contracts v1 and v2 and pacing;
  - chest hints;
  - adaptive selectors;
  - parent reports design.
- Open PRs are listed as not delivered: #304, #354, #365, #387 (the #362 N1 fix), #393 and #394. #379 was open when this was first written and is now recorded as merged (`9cd87048`), with a re-run on `main` `48495717`: 145 passed.
- Every test count is either recorded in a PR at the time or comes from LAI-10's targeted re-run on `main` `13c7e7f5`:
  - pytest by path with `POSTGRES_DB=lai_lai10`: 31 files, 1151 passed, 0 failed;
  - vitest by path: 37, 153 and 40 passed.
- The four notes from LAI-10's #379 review are tracked as LAI-09 follow-ups.
- Checks: `make docs-check`.
- Deferred: nothing applies (docs only).
- **Update (main `59c022bd`):**
  - #387 is recorded as merged (`b31ae0f4`). Re-run on that main: adversarial and safety policy suites, 174 passed.
  - #402 (OD-3) is added. LAI-10 requested changes because, as written, it weakens model-output recall.
  - The owner decisions OD-3, OD-5, OD-6, OD-10 and OD-11 are reflected, and the #354 and #365 heads are updated.
