# B9: ISO-date fixture scan (2027-01-01, `feature/lai-06-agent6`, from `main` `08148dd9`)

Status: Development Complete (draft PR). Not merged, not owner-accepted.

- **What (B9, `docs/status/PRODUCTION_READINESS.md` blocker table):** after PR #666 fixed two
  `lai/apps/analytics` tests that hardcoded a calendar date (`date(2026, 12, 1)`) compared against
  a days-back window computed from the real clock (`learning_history`'s `_utc_today() -
  timedelta(days=...)`), B9 asked for the same pattern to be scanned elsewhere, naming assets
  acquisition and licence dates as an example.
- **Scanned and found safe** (hardcoded ISO dates present, but never compared against a
  real-clock-relative window, so they cannot drift):
  - `lai/apps/assets/tests/test_acquisition_dates.py`, `test_model_packs.py`,
    `test_release_evidence.py`, `test_licence_publish_enforcement.py`,
    `test_artifact_review_promotion.py`: every date is either a historical provenance fact
    compared to another fixed date, or an explicit `as_of`/`date.today()` parameter the test
    supplies itself (`evidence_missing`); `promote_artifact`'s refusal is keyed on the stored
    `state` field, never on `expires_at` vs. now.
  - `lai/apps/scoring/tests/test_learning_insights.py`, `test_rules.py`,
    `lai/apps/ai/tests/test_usage_limits.py`, `test_cost_controls.py`: the function under test
    takes an explicit `now=`/`at=` override and the test always supplies it, so every other
    timestamp in the test is relative to that same injected value, not the real clock.
  - `lai/apps/jobs/tests/test_jobs_services.py`, `test_failed_job_retention.py`,
    `lai/apps/users/tests/test_recent_auth.py`: ages are built as `now() - timedelta(...)`,
    relative to the real clock at run time, not a fixed calendar date.
  - `lai/apps/analytics/management/commands/rebuild_lae_history.py`: uses the same
    real-clock-relative cutoff as the fixed function, but has no test at all, so nothing to break.
- **Found and fixed:** `lai/apps/analytics/tests/test_api.py` and `test_signals.py` still defined
  the exact pre-#666 constants (`DAY_A = date(2026, 12, 1)`, `AT_A = datetime(2026, 12, 1, ...)`)
  that `test_services.py` moved off of. Today (2027-01-01) that date is 31 days in the past, one
  day past the 30-day default history window, so any test added later that asserts on windowed
  content through these constants would fail non-deterministically as the calendar moves (the
  same failure mode #666 fixed). Today neither file's existing assertions happened to depend on
  the window (`test_api.py`'s `test_own_child_accessible` only checks the response shape, not
  that the entry appears; `test_signals.py` tests the signal handler directly, which records by
  date and never filters by a window), so nothing was failing yet, but both carried the same live
  fuse. Changed both to the same relative-date pattern as `test_services.py`
  (`services._utc_today() - timedelta(days=5)`), reusing the existing `services` import.
- **Files:** `lai/apps/analytics/tests/test_api.py`, `lai/apps/analytics/tests/test_signals.py`.
- **Not touched:** application code; `lai/apps/analytics/services.py` is unchanged.
- **Tests (by path, own database):** `apps/analytics` (`test_api.py`, `test_services.py`,
  `test_signals.py`, `test_subjects.py`, `test_objective_cache_isolation.py`): 55 passed. Ruff
  check and format clean on both changed files.
- **Not run:** full suites, typecheck, lint/format gates outside the changed files, browser
  checks (merge readiness).
