# LAI-ADV-LIFECYCLE-01a: adventure attempts, backend (Continue, Start Over, Play Again)

- Ticket: Trello 1XbRPYaa (parent 6ASLHv4W). LAI-09 for the LAI 01-08 manager. Siblings: LAI-12
  1b entry and navigation (ZZac6bva, PR #489), LAI-11 1c checkpoints and scene restore (X9DxI47t,
  PR #488), LAI-15 integration (gANuBywA).
- Branch: `feature/LAI-ADV-LIFECYCLE-01a-backend`, worktree `lai-09-adv-lifecycle`
- Baseline: `dfdbbb4c` (main)
- Gate reached: Development Complete. Not Owner Accepted; not merged; nothing deployed.
- ADR: ADR-085 (Proposed), number checked free on `main`, every remote branch and open PR.

## What changed

- `lai/apps/game_sessions/lifecycle.py` (new): entry state, start, continue, start over, play
  again and the attempt fence for scene checkpoints. It extends `services.start_or_resume_session`;
  it is not a second session system. Every write runs in one transaction with the child row locked
  and replays a repeated `requestId`.
- `lai/apps/game_sessions/lifecycle_views.py` (new) and `urls.py`: `children/{id}/adventures/
  {slug}/entry/` GET, and POST `start/`, `continue/`, `start-over/`, `play-again/`, `checkpoint/`.
  Contract v1 is in `docs/ADVENTURE_ENGINE.md`.
- `models.py` and migration `game_sessions` 0011 (additive only): `lifecycle_request_id` (unique
  per child when set), `ended_reason` (only on ABANDONED, check constraint), `checkpoint_id`.
- `adventure_launch.py`: the launch-point checks split out as `validate_launch_point`;
  `native_views.LaunchPointStartView` accepts `{"validateOnly": true}` (LAI-12's ask).
- `LAI_LIFECYCLE_START_BACKSTOP` (default off) in `config/settings/base.py`: when on, the three
  legacy start routes refuse to replay a COMPLETED adventure (409 `lifecycle_choice_required`).
  Turn it on only after LAI-12's client gate has merged.
- Docs: ADR-085 (with LAI-11's and LAI-12's sections), `docs/ADVENTURE_ENGINE.md`,
  `docs/DATA_MODEL.md`.

## Review follow-ups (LAI-12, LAI-11, LAI-15's RC run)

- Entry actions drop START and PLAY_AGAIN when `mayStartNew` is false; an attempt is open only
  while ACTIVE (adventure sessions are never paused).
- `save_checkpoint` uses `attempt_number()`; ADR-085 notes the client wiring of
  `entry/checkpoint/` as an LAI-11 and LAI-12 follow-up.
- The entry dialog's four narration lines: `apps/speech/adventure_entry_speech.json`,
  `adventure_entry_lines.py` and `manage.py seed_adventure_entry_speech_lines` (the castle seed's
  rules, reused). Ids use dashes (`adventure-entry-in-progress`), since a speech line id may not
  contain a dot. Pinned by `apps/speech/tests/test_adventure_entry_speech_lines.py`.
- `continue/` accepts an optional `sessionId` and answers 409 `stale_session` when a newer attempt
  was opened elsewhere.

## What is never touched

No attempt operation deletes a session or writes world changes, granted rules, the scoring
ledger, skill evidence, quests, inventory or `WorldState.last_checkpoint_id`. Abandoned attempts
and their actions are kept (several records cascade from a session, so deleting one would erase
mastery evidence and stories). A replay adds evidence and pays nothing twice (tested).

## Evidence

- `apps/game_sessions/tests/test_adventure_lifecycle.py`: 22 tests on `POSTGRES_DB=lai_lai09`,
  covering entry states, transitions, idempotency, concurrency (threads, transactional DB), child
  and family isolation, deny by default, permanent progress unchanged, no double rewards on replay,
  compatibility with sessions opened by the legacy start, the backstop on and off, validate-only,
  the invalid-checkpoint fallback and the stale-attempt fence.
- Vacuity mutants on `lifecycle.py`, each reverted after its run: deleting on Start Over (4
  tests fail), no request-id replay (5), no child lock (1, the concurrency test), no checkpoint
  fence (1, after adding the forged-attempt case), no stale-session check (2).
- Ruff check and format, `manage.py check`, `makemigrations --check` and `make docs-check` pass.
- Regression (`apps/game_sessions apps/progression apps/inventory apps/scoring apps/education
  apps/quests apps/regions`): 2934 passed, 2 skipped, 1 failed. The failure was the write-route
  drift guard (`test_world_change_audit.py`) correctly flagging the five new POST routes; they are
  now audited in that test and in `docs/security/WORLD_CHANGE_INTEGRITY.md`. Rerun after the
  fix: the audit, lifecycle and launch-point files, 56 passed.

## Deferred

- Seeding the entry speech lines on a deployed environment (`seed_adventure_entry_speech_lines`)
  is an owner step.
- Browser, Playwright and full-suite gates run at merge readiness.
- Migration 0011 runs locally and in CI only; a deployed database needs an owner-approved window.
