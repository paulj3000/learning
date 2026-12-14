# LAI-09: `ai.cost v1` alarms in CDK (AI-17)

**Status:** Development Complete (draft PR). Not merged, not deployed, no owner acceptance.

**Superseded (2026-12-13):** #424 merged as `700b4b48`, and the owner reported releasing the
alarms on 2026-12-13 (OD-28; not agent-verified). See `docs/engineering/ai-pilot-safety-readiness.md`
section 6 for the remaining owner steps. The status line above records 2026-12-12 only.

- **Gap closed:** `docs/AI_COST_CONTROLS.md` documented metric filters and alarms on the
  `ai.cost v1` line (cache hit rate, breaker opens, budget denials, charged tokens), but
  `infra/lib/aiGuardrailStack.ts` on `main` had none.
- **Change:** `AI_COST_FIELDS` and `costPattern` mirror `emit_cost_metric`. `addAiMonitoring`
  gains six filters (`CacheHits`, `CacheMisses`, `CacheStores`, `BreakerOpenTurns`,
  `BudgetExhausted`, `ChargedTokens`) and four alarms on `lai-django-alarms-<env>`, missing data
  not breaching: `breaker-open` (20 per 15 min), `budget-exhausted` (50 per hour),
  `charged-tokens` (5,000,000 per day) and `cache-hit-rate` (under 0.05 over an hour, only once
  200 lookups ran, so never with the cache off). The thresholds are pilot defaults in
  `DEFAULT_AI_ALARMS`, overridable per stack, to confirm against real traffic in Gate A.
- **Unchanged:** the `ai.turn` and `ai.safety` filters and alarms, the log line itself, the
  Guardrail, IAM and the budget. With `platformRegion` the new alarms follow the existing ones to
  the platform stack (`devPlatformStack.ts` calls `addAiMonitoring`).
- **Docs:** `docs/AI_COST_CONTROLS.md` sections 6 and 9, `docs/AI_SERVICE.md` monitoring
  paragraph, and the `emit_cost_metric` docstring.
- **Tests:** `infra/lib/aiGuardrailStack.test.ts` and `infra/lib/devPlatformStack.test.ts`
  (in-memory synthesis, no account): 47 passed. `tsc -p infra --noEmit` and Prettier clean.
  `lai/apps/ai/tests/test_cost_controls.py` (the Python side of the line) passed; counts in the PR.
- **Not done:** no deploy, no `cdk synth` against an account, no AWS calls. Deploying the alarms
  is an owner approval step.
