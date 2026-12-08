# Puzzle attempt idempotency and the graded variant (EML-04)

- **Status:** Proposed, LAI 01. Implements ADR-084 decisions 1 and 2 (Proposed), owner D4 and D11
  (2026-12-08). Assessment review: LAI 06. Not owner-accepted.
- **Code:** `game_sessions.play.solve_puzzle`, `PuzzleAttempt.client_attempt_id` and
  `variant_id`, migration `game_sessions/0011`, `regions.puzzles.variant_and_skill`.
- **Tests:** `lai/apps/game_sessions/tests/test_puzzle_attempt_replay.py`.

## Request

`POST /api/v1/children/{child}/sessions/{session}/puzzles/{puzzle}/solve/`

```json
{"submission": {}, "hintsUsed": 0, "commitMethod": "LAND", "clientAttemptId": "uuid"}
```

`clientAttemptId` is optional: a client-generated UUID per submission, the same on every retry
of that submission.

## Behaviour

- **No id (older clients):** exactly as before.
- **New id:** graded and recorded as before, and the id is stored on the attempt.
- **Repeated id, same puzzle and submission:** 200 with the recorded attempt's outcome and
  `"replayed": true`. Nothing is written: no attempt, skill evidence, mastery change, world change,
  reward, quest update or session activity.
  - It returns the recorded `correct` and `failedAttempts`.
  - `solvedNow` is false, and `newItems` and `questUpdates` are empty: the original request
    announced them.
  - It works even after the session has closed, because the lookup runs right after the session
    lock and before the open, solved, locked and grading checks.
  - A different `hintsUsed` or `commitMethod` on a repeat is ignored; the recorded values stand.
- **Repeated id, another puzzle or submission:** 409 `request_conflict`; nothing is recorded.
- **Scope:** the id is unique per session (a partial unique constraint that ignores nulls). A
  session belongs to one child, so a sibling using the same id gets its own attempt.
  - The session lock serialises a repeat with its original.
  - The constraint is the backstop: an integrity error on create is answered as a replay or a
    conflict, never a 500.
- **Response:** every solve response gains `replayed` (false unless replayed).

## Graded variant

`PuzzleAttempt.variant_id` is the variant the server graded the attempt against, from the
session's pinned body.
- It is blank for kinds without variants, and for every row before this change.
- One function (`puzzles.variant_and_skill`) gives both the recorded variant and the evidence
  skill, so they cannot drift apart.
- Grading and evidence never read it.

## Deferred: server-counted hints

The owner confirmed on 2026-12-08 (LAI 06's option B) that the server-counted hint count waits for
server-delivered Area hints (EML-05 or Phase 5); evidence switches to it then.
- A route returns hint *i* and records the highest index shown. It is idempotent, capped at the
  band's hint count, and listed in the world-change audit.
- Until then `hintsUsed` stays client-reported, capped, and only marks evidence as supported.

## Migration

`0011_puzzle_attempt_client_attempt_id` adds two fields and a constraint:
- a nullable `client_attempt_id`;
- `variant_id`, defaulting to blank;
- the constraint `puzzle_attempt_once` on (session, client_attempt_id) where the id is not null.

It does no backfill and no data migration. It runs locally and in CI only; a deployed database
needs a separately approved window (owner D4).
