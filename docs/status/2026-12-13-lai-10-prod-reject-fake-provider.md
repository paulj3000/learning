## Production refuses the fake provider as a route target (2026-12-13)

**Status:** Development Complete, awaiting LAI-09's review. LAI-10, branch
`feature/LAI-10-prod-reject-fake-provider`, from `main` `e2511adf`. Manager ruling (c), from
LAI-10's note on #460. Not owner accepted.

- **The gap.** `config/settings/production.py` already refused `fake` as `LAI_AI_PROVIDER`.
  But `LAI_AI_ENABLED_PROVIDERS` and `LAI_AI_MODEL_ROUTES` were read from the environment
  unfiltered, so a misconfigured deploy could send a child's turn to the fake target. After
  #460, a malformed request to the fake raises `MalformedModelRequest`, a `BaseException`, which
  gets past `run_turn`'s fallback.
- **Change.** Production refuses to start with `ImproperlyConfigured` in two cases:
  - `LAI_AI_ENABLED_PROVIDERS` names `fake`;
  - any `LAI_AI_MODEL_ROUTES` entry targets `fake`. This covers both entry forms, the `*` route
    and a fallback second entry.

  Names are compared ignoring case and spaces. The error names the offending routes, never a
  model id. Development and test settings are unchanged.
- **Tests** (`lai/apps/ai/tests/test_ai_settings.py`), 16 new:
  - refusal for 4 enabled-provider spellings and 5 route shapes;
  - the error names every fake route and no model id;
  - production starts with 4 configurations that have no fake target (including a provider
    named `fakeish`);
  - `local` and `test` still accept fake routing.

  These two values are parsed in `base.py`, so the tests re-import `base` before `production`,
  as a deploy does.
- **Results:**
  - The settings suites (`test_ai_settings`, `core` `test_settings`, `test_ai_engine_settings`,
    `test_provider_routing`) gave 185 passed.
  - `apps/ai` with `apps/core` under xdist gave **1715 passed**.
  - Vacuity: without the guard, the 10 refusal tests fail.
  - `ruff` clean.
- **Docs:** `docs/AI_SERVICE.md` settings table.
- **Deferred to merge readiness:** CI and the full gates. No deploy and no AWS call.
