# GE-ER-11: shared discrete-state mechanisms (rotate, slide)

- **Request:** Engine Completion Directive (2026-12-13), through the LAI 09–16 manager. Owner:
  LAI-11 (engine). PR #315 (draft).
- **Branch / worktree:** `feature/GE-ER-11-mechanisms`, `ge-er-11`.
- **Baseline:** main as merged into the PR (`0c1bc0f6` at head `8d39d096`).
- **Status:** Development Complete (draft PR). Not merged; Owner QA and Complete belong to the
  owner.

## What changed

- `game/src/components/mechanisms.ts`: the `gameplay.mechanisms` capability. Rotate and slide
  mechanisms with discrete steps, driven by the signal board or `MechanismsService`, with
  colliders that follow the step and a safe move for a child in the swept space. Documented in
  `docs/engineering/game-engine/mechanisms.md`. No realm adopts it.

## LAI-14 review (2026-12-13, approve at `8d39d096`)

- Test gaps LAI-14 found by mutation now have tests in `mechanisms.test.ts`, each checked by
  re-applying the mutation (each new test fails, the others pass):
  - the reduced-motion pace of the simulation step (not only the event's `seconds`);
  - the queue cap (`MECHANISM_LIMITS.maxQueued`, `MECHANISM_QUEUE_FULL`);
  - a followed signal's state at install (silent start at that step).
- `mechanisms.md`: a Resume section (a followed mechanism resumes silently; any other one replays
  from `initialStep` with events; a silent restore is a later additive API), the queue-full
  warning, `consumeSafeMove` holding one request, and a corrected Follow-up on event parity.

## Checks (by path)

- game Vitest `src/components/mechanisms.test.ts` and `registration.test.ts`: 22 passed.
- `tsc --noEmit` in game clean; oxlint clean on the test; Prettier clean; `make docs-check` passed.
- Deferred to merge readiness: full suites, build, browser checks.
