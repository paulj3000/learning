# LAI-09: no child data in the AI engine's exception logs (release check)

- **Status:** Development Complete (draft PR). Not integrated, not owner accepted.
- **Asked by:** the LAI 09–16 manager on 2026-12-13, from the residual LAI-09 recorded in #392
  section 2.17.
- **Branch:** `fix/LAI-09-no-traceback-logs`. **Worktree:** `learning-worktrees/lai-09-safe-logs`.
- **Baseline:** `origin/main` 66d91987.

## Finding, corrected

#392 §2.17 recorded a residual: eight `logger.exception` calls attach a full traceback, so a
database error in an audit write could put row values into the log. That overstated the risk.

- ADR-025 (LAI-0208) puts every record from the repository's loggers through `PrivacyFormatter`
  (`apps/core/privacy.py`), via the root console handler.
- The formatter writes the exception types and `file:line in function` for the whole cause chain.
  It never writes the message, a source line or a local variable.
- Raw tracebacks are a local-only opt-in (`LAI_LOG_RAW_EXCEPTIONS`), which test and production
  settings force off.
- The eight calls already log the event name, the exception type and the location only. No code
  change is needed, and none is made.

## What this PR adds

`lai/apps/ai/tests/test_failure_logs_privacy.py` holds one log-capture test per call site, read
from the project's real console handler:
- `auditing.py`: "ai.audit write failed".
- `pipeline.py`:
  - "ai.cost settings out of range";
  - "ai.usage store unavailable";
  - "ai.provider unexpected failure".
- `usage.py`:
  - "ai.usage store unavailable";
  - "ai.usage budget misconfigured";
  - "ai.usage release failed";
  - "ai.usage charge failed".

How the tests work:
- Each failure carries, in its message and in its cause's message (as a database error's DETAIL
  would), the child's id and nickname, the parent id, a line of child free text and an interest.
- The test asserts that none of these appear in the log, while the event name and the exception
  type do.
- A formatter test checks that the location survives for diagnosis.
- A control test shows that, with the raw-traceback opt-in on, the same failure does leak. The
  tests can therefore fail.

## Not in scope

Six similar calls outside the AI engine are covered by the same formatter but have no per-site
test here:
- `speech/integration.py:59`, `speech/jobs.py:31`, `speech/services.py:371` and `:374`;
- `npcs/speech.py:146` and `:201`.

## Tests (POSTGRES_DB=lai_lai09)

- `lai/apps/ai/tests/test_failure_logs_privacy.py`: 10 passed.
- `lai/apps/ai` with `lai/apps/core/tests/test_privacy_logging.py` (`-n 4`): 1147 passed.
- Ruff check and format on the new file: clean.
