# Defect: local development runs out of PostgreSQL connections (2026-12-18)

Reported by the owner during Owner QA: "I keep running out of database connections." Severity:
critical for local development and QA. Deployed environments are not affected (see "Scope").

## Cause

- `lai/config/settings/base.py` (`database_from_url`) sets `CONN_MAX_AGE = 60` for every
  environment.
- `config.settings.local` serves through Django's `runserver` (`make runserver`), which handles
  every request on a new thread.
- A persistent connection belongs to the thread that opened it. When that request thread finishes,
  its connection stays open, idle, for up to 60 seconds, and is never reused.
- One page of the game fires many API calls, so open connections grow with every burst of
  requests until PostgreSQL's `max_connections` (100) refuses new ones.

This affects one user too. There is no per-user connection: there is one connection per server
thread, and `runserver` makes a new thread for every request.

A second, smaller leak: Question Studio's `thread` run mode ended its runner thread with
`close_old_connections()`. That call keeps a connection younger than `CONN_MAX_AGE`, so every
threaded batch also left one connection behind.

## Fix

1. `config/settings/local.py`: `CONN_MAX_AGE` defaults to `0`, so the connection closes at the end
   of each request. It can be opted back in with `LAI_DB_CONN_MAX_AGE`.
2. `apps/question_studio/generation.py`: the runner thread closes its own connection with
   `connection.close()`, including when the batch fails.

Production and deployed dev are unchanged: gunicorn with 3 sync workers and 1 thread each, where a
60-second persistent connection is reused correctly. Test settings are unchanged.

## Evidence

### Reproduction

The real app on `runserver` with local settings: 3 bursts of 30 requests to
`/api/v1/health/ready/`. "Before" is `LAI_DB_CONN_MAX_AGE=60`, which is the old behaviour.

| Burst | Before | After |
|---|---|---|
| 1 | 30 | 0 |
| 2 | 29 | 0 |
| 3 | 30 | 0 |

A minimal Django 6.1.2 app gave 15, 25 and then 34 open connections before the fix, and 0 after.

### Tests (by path, own database)

- `apps/core/tests/test_settings.py`, `apps/question_studio/tests/test_generation.py`,
  `test_workflow.py` and `test_cancel_retry.py`: 148 passed, 1 failed.
- The failure is `test_postgres_18_connection_and_framework_migrations`. It fails only because the
  local server is PostgreSQL 16. It fails the same way without this change, and CI uses
  PostgreSQL 18.
- New tests:
  - local settings default to 0, with and without `DATABASE_URL`;
  - the opt-in override works;
  - the Studio runner thread closes its connection on success and on failure.
- ruff check and ruff format: clean.

Deferred to merge readiness: the full suites and CI.

## Workaround until this lands

Restart `runserver`. That frees its idle connections at once.
