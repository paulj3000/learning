## LAI-CORE-T67 / AI-FU-1: AI / Bedrock local runbook items, reconciled against main (2026-12-05, branch `feature/lai-09-ai-engine-core`, base `21569647`, not committed, not merged)

**Status: reconciled. The rehearsal test was written but not run, because the agent's test
command was not approved. All live items are open and gated to the owner.** No AWS call, no
spend, no settings change, no deployment.

- **Reconciliation.** Main already holds live evidence from 2026-11-07, run on a local Django
  (`docs/AI_BEDROCK_CHATTY_QA_REPORT.md` section 3, `docs/qa/aqs-2026-11-07/AQS-025-live-bedrock.md`).
  That evidence is now copied into `docs/AI_BEDROCK_ACCEPTANCE.md` section 5, which was empty.
- **Ticket scope, item by item:**
  - **Step 10 drills: open.** No live drill was ever recorded. The new rehearsal test is
    `lai/apps/ai/tests/test_runbook_drills.py`. It uses the real `BedrockModelClient` with a
    stubbed boto3 runtime and counts calls at the `converse` boundary. It covers: rate-limited
    second turn, kill switch, restore, and the 15 s control cache window. The live drill costs
    1 paid call for the rate-limit turn; the owner must authorize it.
  - **Studio batch: done live, by a different path.** Math Grade 3 multiplication ran live in
    LAI-AQS-025: COMPLETED 5/5, 841 / 582 tokens, $0.0038 at list prices, 0 published. It called
    `run_batch` directly, not `studio_run_batch` / `studio_batch_report`. The owner decides
    whether a rerun through those commands is needed.
  - **Price settings: open (owner).** The list prices used (1.00 / 5.00 USD per MTok) are not
    confirmed against the Bedrock pricing page. The deployed values are SSM settings, which is a
    deploy action.
  - **Cost Explorer: open (owner only).**
  - **Red-team rate limit: documented.** The note is in runbook step 11 (raise the limit locally,
    restore it afterwards). Adding pacing to `scripts/ai-red-team.ts` was not done: `scripts/` is
    outside this ticket's allowed paths.
- **Docs.** `docs/AI_BEDROCK_ACCEPTANCE.md`: stale status header corrected (the Guardrail is
  deployed as `LaiAiGuardrailOnly-dev`), step 11 note added, section 5 filled.
  `docs/AI_BEDROCK_CHATTY_QA_REPORT.md`: reconciliation note added.
- **Tests: not run (BLOCKED).** `python3 -m pytest -q lai/apps/ai/tests/test_runbook_drills.py`
  was refused by the agent's permission policy. Not run for that reason: the new file, and the
  existing `test_usage_limits.py` and `test_providers.py`. `make docs-check` was also not run.
  Run them at integration with PostgreSQL up (`LAI_REQUIRE_POSTGRES=1`).
- **Not done (gated):** the live drills, any paid Studio rerun, price confirmation, Cost
  Explorer, and a deployed-host run under the instance role. LAI-0705 stays not accepted.
