## LAI-12 SC-JMP-20: Storybook (Storykeeper Castle) movement integration and acceptance, reconciliation (Trello #162; 2026-12-05, `feature/lai-12-game-engine-activities`, `main` `21569647`)

Status: Reconciled, docs only. No code changed. The unit part was already Development Complete on
`main`. Re-running the tests on current `main` is BLOCKED in this worktree (no installed
dependencies). The browser and device part stays with the owner (SC-R12-01). Not merged.

- **Earlier work found:** the unit-level SC-JMP-20 evidence was added in `7a7726e6` (2026-11-19).
  It is on `main` (`git merge-base --is-ancestor`), recorded in
  `docs/regions/storykeeper_castle_engine_integration.md` section 2.2 (row SC-JMP-20) and in
  "SC-JMP-20 acceptance evidence (unit level)" under section 9. The supporting work is also on
  `main`: SC-JMP `c81ee466`, `7afcc039`; the profile, audit and tutorial `426bcde7`; the save
  contract `3ea543d5`; and the reconciliation `25d5f7d6`, `eced5356`. No open branch carries
  newer SC-JMP-20 work. `origin/feature/storykeeper-castle-2-gameplay-first` and
  `origin/feature/sc-r13-01-enchanted-gardens` contain Castle 2.0 (SC-R13) design and content
  only. Nothing was duplicated.
- **Original scope against `main`:** the shared Three.js engine is used (no castle-specific
  controller). There is no second jumping category: jumps go through the shared controller, which
  is optional, has no double jump, and every pad answer is also on the HUD card. Learning progress
  and saves are pinned by `castleSaveContract.test.ts`. Keyboard and touch use the shared
  controller. Accessibility is covered by `castleHudEquivalence`, `castleSproutNoAim` and the
  accessible tour. Every evidence test listed in the integration doc exists on `main`:
  - `castleMovementAudit.engine`
  - `castleEngineProfile`
  - `castleNavigationRegression`
  - `thirdPerson.engine`
  - `playerFootprint.engine`
  - `castleHudEquivalence`
  - `castleSproutNoAim`
  - `castlePlatformAnswers`
  - `usePadAnswers`
  - `castlePlatforms`
  - `castleSaveContract`
  - `storykeeperCastle.location`
  - `castleEngineImports`
  - `castleGameplayClaims`
  - `castleMovementTutorial`
  - `storykeeperCastle.engine`
  - `storykeeperCastleParity`
  - `castleExitsNoArithmetic`
- **Changes since the evidence (`7a7726e6..21569647`) that touch castle movement:**
  - GE-247 `1de02570`, `abe942f7` (archway openings kept under any collision box; walls test split
    per door, which makes it stricter);
  - GE-090-D7 `24add20e`, `e1e952a5` (NPC reach measured from the child; castle sound from the
    Place manifest);
  - GE-S1 `fe21708d` (the last engine import shims removed);
  - GE-077 `e0047d0a`, GE-101 `88fba202`, R7 `36e696ca`;
  - `ecced92d` (Node test environment; the two castle movement suites now declare `jsdom`).

  The movement audit and navigation suites differ from the evidence commit only by that
  environment line. The 2026-11-19 pass counts therefore come from an older tree, and SC-JMP-20
  needs the suites re-run on current `main` before integration.
- **Gap found and not fixed here:** the re-run. This worktree has no `node_modules`. Installing
  packages or borrowing another checkout's dependencies is outside this task's rules, so no test
  was run and no result is claimed.
- **Checks run:** git ancestry and diff inspection only. No Vitest, typecheck, Playwright, browser
  or AWS.
- **Remaining:**
  1. An authorized environment runs the targeted suites (command below) on `main` `21569647` or
     later and records the results here.
  2. The owner does browser and device acceptance (SC-R12-01, acceptance guide P-10 and
     Q-2, Q-5, Q-11, Q-14).
  3. Owner decisions SC-JMP-06 (tutorial placement) and SC-JMP-04, 05 (story worlds) stay open, as
     in the integration doc section 7.

  ```
  npx vitest run --root react \
    src/features/island-map/three/runtime/manifests/castleMovementAudit.engine.test.ts \
    src/features/island-map/three/runtime/manifests/castleNavigationRegression.test.ts \
    src/features/island-map/three/runtime/manifests/castlePlatforms.test.ts \
    src/features/island-map/three/runtime/manifests/storykeeperCastle.engine.test.ts \
    src/features/island-map/three/runtime/manifests/storykeeperCastleParity.test.tsx \
    src/features/island-map/three/runtime/locations/storykeeperCastle.location.test.ts \
    src/features/island-map/three/runtime/playerFootprint.engine.test.ts \
    src/features/island-map/three/runtime/thirdPerson.engine.test.ts \
    src/features/island-map/three/castleEngineProfile.test.ts \
    src/features/island-map/three/castleEngineImports.test.ts \
    src/features/island-map/three/castleHudEquivalence.test.tsx \
    src/features/island-map/three/castleSproutNoAim.test.ts \
    src/features/island-map/three/castlePlatformAnswers.test.ts \
    src/features/island-map/three/castleMovementTutorial.test.ts \
    src/features/island-map/three/castleExitsNoArithmetic.test.ts \
    src/features/island-map/three/extensions/castleTale/usePadAnswers.test.tsx \
    src/features/island-map/three/extensions/castleTale/castleGameplayClaims.test.tsx \
    src/features/great-storybook/castleSaveContract.test.ts
  ```
