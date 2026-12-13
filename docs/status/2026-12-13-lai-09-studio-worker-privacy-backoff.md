# LAI-09: Question Studio Lambda worker, privacy review and back-off

- **Status:** Development Complete (draft PR). Not integrated, not owner accepted.
- **Directive:** Engine Completion Directive, Wave 1 item 2 (manager, 2026-12-13).
- **Branch:** `fix/LAI-09-studio-worker-privacy-backoff`
- **Worktree:** `learning-worktrees/lai-09-studio-worker`
- **Baseline:** `origin/main` 66d91987

## Gaps closed

1. **Privacy review in `jobs` mode.** Before this change, the Lambda worker built its
   `BedrockModelClient` without `review=privacy.review`. As a result, Studio chunks sent from Lambda
   skipped the outbound privacy review that every Django-built client runs. Now:
   - `providers/privacy.py` depends only on the standard library and `base.py`. The contact-detail
     pattern moved into it, and `services/safety.py` uses the same object.
   - `lambda/build.py` packages `privacy.py` into the worker.
   - `jobs_worker/aws.py` passes `review=privacy.review`.
   - A refused chunk fails with `REQUEST_REJECTED`: no call is made, it is not retried, and no text
     is echoed back.
2. **Back-off between chunk attempts.** Before this change, a throttled, timed-out or unavailable
   chunk was retried immediately. Now:
   - When the runner supplies `sleep`, `tasks.call_chunk` waits `backoff_seconds` before the next
     attempt. The wait is 1, 2, 4, then at most 8 s, and half of each wait is random jitter.
   - It waits only while the wait plus a whole attempt fit in the function's remaining time
     (`may_retry(wait_ms)`).
   - A bad reply (`INVALID_RESPONSE`, `TRUNCATED`) is still retried at once.
   - Only the Lambda worker passes `sleep` (`Runtime(sleep=time.sleep)`). Django's in-process
     runners and the inline jobs backend keep their current behaviour.

## Not changed

- No API contract changes and no new job payload field. The worker result still carries the same
  items, tokens, attempts and failure.
- No dependency, no migration and no infrastructure change. Nothing was deployed and no AWS calls
  were made.
- `docs/AI_QUESTION_STUDIO.md` previously recorded in-worker back-off as "not taken" from
  LAI-AQS-027. That note is now updated: the attempts are still bounded and the lease design is
  still not taken.

## Tests

- `tests/lambda` (including the new `test_jobs_worker_studio_privacy_backoff.py`, 13 tests):
  229 passed.
- `lai/apps/jobs/tests/test_studio_backoff.py` and `lai/apps/ai/tests/test_privacy_review_vendorable.py`
  are new. They ran together with `lai/apps/ai`, `lai/apps/jobs`, `lai/apps/question_studio`,
  `tests/golden` and `tests/lambda` (`-n 4`, `POSTGRES_DB=lai_lai09`): 2,365 passed.
- `ruff check` and `ruff format --check` on the changed files: clean.
