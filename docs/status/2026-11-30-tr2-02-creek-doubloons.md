# TR2-02 Crocodile Creek v4: the doubloons

- **Ticket:** GitHub #136 (TR2-02), Trello #288; scoring TR2-06 (#135, O-5); engine ER-07, ER-06 (#134)
- **Agent:** LAI 01 (Treasure Rush)
- **Branch:** `feature/tr2-creek-doubloons`, stacked on `feature/tr2-creek-increment-3` (PR #166), from `main` d17b530f
- **Status:** Development Complete (pending review and LAI 05 integration). Not owner-accepted.
- **Date:** 2026-11-30

## What changed

- **Layout version 4:**
  - 20 doubloon COLLECTIBLE placements, each with its own pickup change key, `pickup_category` DOUBLOON and no reward rule;
  - the same spots as `gameplay.collectibles` on the bridge;
  - `instancedPickups: true`;
  - `platformingBySetting: {}` (ER-06).
- **Seed:** writes the pickup fields. The new scene keys are spatial keys, so an older region gains them on upgrade.
- **Client:**
  - a COIN pickup look and instanced drawing from the scene flag;
  - a "Doubloons: N of M" label;
  - a quiet, queued `collectDoubloon` for touched doubloons, driven by the forwarded `CollectiblePickedUp`.

## Dependencies

- PR #181 (LAI 04) forwards `CollectiblePickedUp` from the bridge. Until it merges, doubloons are picked up with the action button.
- PR #183 (LAI 04) applies the child's setting to the targets' commit time.
- PR #178 (LAI 07) supplies the `tr2-doubloon` model. Until then the coin primitive is drawn.

## Tests run

- **Django on PostgreSQL 18:** Creek layout and play, 42 passed. New tests cover:
  - 20 doubloons, each with its own key and granting nothing;
  - engine collectibles that match the placements, and nothing over the water without a platform;
  - the count after a pickup and a repeat pickup;
  - another family's child gets 404;
  - the v4 upgrade;
  - the setting-driven commit time.
- **Vitest:** region-play, the `regionPlay` extension and `api/play`, 873 passed. New tests cover:
  - the coin batch in the Creek manifest;
  - the COIN look;
  - `doubloonCount`;
  - a companion test where a touched doubloon is recorded once and quietly and the count updates.
- **Static checks:** typecheck, eslint, Prettier, ruff (check and format) and `make docs-check` pass.

## Deferred

- Browser and WebGL QA, and the owner playtest.
- The doubloon sound cue (`sfx.collect.doubloon`) comes with the Creek REGION_AUDIO entry, after #178.

## Fix: #197, the counter covered the camera View button on desktop

Found by LAI 05's browser acceptance at 1280 px. On the stage the counter was a fourth row in the
bottom-right control column, which then reached the View button (placed at 42% of the stage
height). On the stage it now sits beside the Backpack button, so the column keeps the cove's three
rows, and it is `pointer-events: none` (a status, not a control). Off the stage it is unchanged.
Treasure Cove has no doubloons, so its controls render exactly as before.
Test: `RegionPlayCompanion.test.tsx` "on the stage, counts doubloons beside the backpack without
adding a row (#197)", failing before the change. regionPlay suites: 28 files, 367 passed.
Deferred: LAI 05's desktop browser case (now `test.fail`).
