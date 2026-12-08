## EML-04 Puzzle attempt idempotency and graded variant (2026-12-08, `feature/EML-04-attempt-idempotency`, stacked on #343); Development Complete, NOT owner accepted

LAI 01, EML Phase 1 (epic #332), ADR-084 decisions 1 and 2 (Proposed), owner D4 and D11. LAI 06
assessment review. Draft PR, not merged, not deployed. The migration ran locally only.

- **Idempotent solve:** an optional `clientAttemptId` on the solve request. A repeat returns the
  recorded outcome (`replayed: true`) and writes nothing: no attempt, evidence, mastery, world
  change, reward or quest change.
  - Reused for another puzzle or submission, it is 409 `request_conflict`.
  - Without the id, nothing changes.
- **Graded variant:** the server records `PuzzleAttempt.variant_id` from the pinned body, using
  the same lookup as the evidence skill.
- **Migration `game_sessions/0011`:** additive and nullable, with a partial unique constraint and
  no backfill.
- **Deferred (owner, 2026-12-08):** the server-counted hint count waits for server-delivered Area
  hints (EML-05 or Phase 5). `hintsUsed` stays client-reported and supported-only. ADR-084
  decision 2 is amended to match.
- **Contract:** `docs/eml/attempt-idempotency.md`.
- **Tests:** `test_puzzle_attempt_replay.py`, 11 passed; regression set by path (play API, gameplay submissions, cove stages, lookout replay, puzzle evidence, puzzle rules and kinds, descriptors, config schemas, Firepeak Heart and Creek play, world-change audit, golden parity) 452 passed, 2 skipped. `test_puzzle_evidence` now patches `variant_and_skill`, the one lookup `solve_puzzle` uses. The replay tests cover:
  - a replayed wrong answer is not a second failure (then correct: attempt 2, support 1);
  - a replayed right answer;
  - a replay after the session closed;
  - the conflicts;
  - sibling isolation;
  - older-client parity;
  - the recorded variant;
  - the database constraint;
  - the migration and model check.
