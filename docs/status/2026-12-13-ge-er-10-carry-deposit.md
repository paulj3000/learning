# GE-ER-10: shared carry and deposit capability (first slice)

- **Request:** Engine Completion Directive (2026-12-13), through the LAI 09–16 manager. Owner:
  LAI-11 (engine). PR #306 (draft).
- **Branch / worktree:** `feature/GE-ER-10-carry-deposit`, `ge-er-10`.
- **Baseline:** main as merged into the PR (`0c1bc0f6` at head `80d76d78`).
- **Status:** Development Complete (draft PR). Not merged; Owner QA and Complete belong to the
  owner.

## What changed

- `game/src/components/carry.ts`: the opt-in `gameplay.carry` capability (pick up one object,
  deposit it in a zone once, return it to its spawn on recovery, a drop outside a zone or a host
  request). Events in `game/src/contracts/engineEvents.ts`. Documented in
  `docs/engineering/game-engine/carry-deposit.md`. No realm adopts it.

## LAI-14 review (2026-12-13, approve at `80d76d78`)

- The `RECOVERY` reason's comment no longer says it covers a respawn: a host respawn that emits
  neither recovery event leaves the object held (documented).
- New test: dispose puts a held object back at its spawn and frees the hands, with no event.
- New validation: a spawn inside an auto-deposit zone that takes the object is refused (it would
  deposit at once), with a test that a drop-only zone or one that does not take it is allowed.
- Both new tests fail with the behaviour removed (mutation check).
- The castle seating puzzle (a rest point per slot, lifting a seated piece out) is recorded as a
  later additive slice in the doc.

## Checks (by path)

- game Vitest `carry.test.ts`, `contracts/carryEvents.test.ts`, `registration.test.ts`: 28 passed.
- `tsc --noEmit` in game clean; Prettier clean; `make docs-check` passed.
- Deferred to merge readiness: full suites, build, browser checks.
