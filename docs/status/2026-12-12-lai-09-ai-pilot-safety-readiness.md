# LAI-09: AI pilot safety readiness evidence map (AI-18 Q01, LAI-ORCH-Q01)

**Status:** Development Complete (draft PR, docs only). Not a safety signoff, not Owner QA.

- **Added:** `docs/engineering/ai-pilot-safety-readiness.md`, an evidence map at `main`
  `0fc9950b`: each concern (consent, PII both ways, Guardrail, prompt injection, unsafe topics,
  malformed output, adaptive challenges, provider failure, turn time limit, cost, fail closed,
  authorization) with its implementation, the tests that cover it and a verdict.
- **Missing gates listed:** the `ParentConsent` record, deployed Guardrail parity (needs AWS), the
  `ai.cost` alarms (AI-17, in progress), the Lambda Studio worker's privacy review and back-off,
  personal-information request phrasings and disguises (OD-3, #393 and #402), and the live red
  team.
- **Evidence:** every cited test was checked to exist on `main`, and the cited files were run by
  path with `POSTGRES_DB=lai_lai09`; counts in the PR. Open PRs are listed only as in progress.
- **No code changed.** No AWS calls.
