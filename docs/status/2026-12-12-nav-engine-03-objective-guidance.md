## NAV-ENGINE-03 slice 1: objective waypoints and guidance profiles, pure engine (2026-12-12, `feature/NAV-ENGINE-03-objective-guidance`, stacked on #359 `c9c5e7ee`); Development Complete for slice 1 only, NOT merged, NOT owner accepted

LAI-15, card Wh4e8S1a, master card ENG-V1-00. Design and the remaining slices:
[objective-guidance.md](../engineering/navigation/objective-guidance.md).

- **Added:**
  - `game/src/navigation/objectiveGuidance.ts`: `navigateToObjective`, `GUIDANCE_PROFILES`
    and `guidanceFor`, exported from `@lai/game-engine/navigation`;
  - its test file;
  - the design doc.
- **Rules held:**
  - a locked, hidden or unknown destination is never a target;
  - there is no private target table (only the world graph and `travelTo`);
  - the client never decides access;
  - guidance is opt-in, and `off` always wins;
  - there are no timers.
- **Dependencies:** #289 and #234 are merged. "NAV-ENGINE-02 objective ids" (the join from
  quest objectives to `ObjectiveTarget`) is not in #359, so slices 2 and 3 wait on LAI 12.
- **Band order (owner decision OD-12, 2026-12-12):** swapped from the card. Sprout frequent,
  Pathfinder moderate, Explorer optional. No contract field changed (the profile table is
  engine-internal), so nothing is needed from LAI-12 for this.
- **Tests (targeted):**
  - `game` Vitest `src/navigation`: 3 files, 48 passed, 13 of them new. `src/boundary.test.ts`:
    2 passed.
  - Typecheck: `game` `tsc --noEmit` exit 0, react `tsc -b` exit 0. Prettier is clean.
- **Deferred to merge readiness:** full lint, the full suites, build, browser and touch checks.
