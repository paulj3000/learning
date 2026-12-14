## GE-REQKEYS-01: build-time requirement keys and digest (LAI-11, BR20 follow-up)

Status: Development Complete. Branch `feature/GE-REQKEYS-01-build-requirement-keys` off `origin/main`
`86865e2f`. Trello: KEcFgIgI (BR20 follow-up; no new card). Not owner-accepted.

- **Why:** `createLocationEngine` evaluates requirements once, at build. LAI-12 found that a world
  key arriving mid-visit (`refreshWorld`) leaves gated scenery and colliders stale, because the
  view's `instanceKey` leaves out world keys. LAI-12 owns the view fix. This PR gives the view and
  the engine one shared definition of the keys a build reads.
- **What:** `sceneLayout.ts` gains two additive exports. No runtime behaviour changes.
  - `buildRequirementKeys(manifest)` returns the change, item and discovery keys read at build
    (sorted, without repeats), from:
    - environment variants, lights, colliders and scenery;
    - props, collectibles, surfaces and effects;
    - WORLD_STATE platform activations.

    It leaves out the parts that are evaluated live: interactions, status lines, the entry gate
    and `world:` platform signals.
  - `buildStateDigest(keys, context)` returns a JSON string naming which of those keys the child
    holds. It changes exactly when the built scene would change.
- **Tests:** `buildRequirementKeys.test.ts`, 14 passed.
  - For every source manifest, the helper's result is checked against a name-blind walk of the
    manifest data, so a new requirement-bearing field the helper misses fails the test.
  - A synthetic test covers every source, including the live ones it must skip.
  - The digest tests check that the bridge key changes the digest and the solid colliders, and that
    unrelated keys, items and discoveries change neither.
  - Mutation check: dropping scenery fails 2 tests; reading a SIGNAL platform's requirements fails 1.
  - Neighbours (sceneLayout, manifestWalkability, derivedColliders): 63 passed in 4 files with the
    new file. `tsc -b` and Prettier are clean.
- **Deferred to merge readiness:** full lint and suites, browser/WebGL and Playwright.
