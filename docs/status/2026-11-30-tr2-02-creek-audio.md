# TR2-02 Crocodile Creek: region audio and Creek moments

- **Ticket:** GitHub #136 (TR2-02) and #137 (TR2-07 assets), Trello #288
- **Agent:** LAI 01 (Treasure Rush)
- **Branch:** `feature/tr2-creek-audio`, stacked on `feature/tr2-creek-crates-coconut-logs` (#191)
- **Status:** Development Complete (pending review and LAI 05 integration). Not owner-accepted.
- **Date:** 2026-11-30

## What changed

- **`REGION_AUDIO['crocodile-creek']`:**
  - **Zone ambience:** creek, jungle, waterfall and cave, following LAI 07's mapping.
  - **Entry ambience:** the creek.
  - **Music:** the cove's.
  - **Recovery:** a soft splash.
- **Two new sound moments:**
  - `doubloonCollect`, raised for a touched doubloon and for an action-button doubloon pickup;
  - `targetCommit`, raised when a stone or pad counts as the child's choice.
  - Both are silent in every other region.
- **The grotto bells:** ring through the existing `switchFlip` moment. Each bell is its own note
  (2026-12-01, LAI 07's audit): bell A `sfx.bell.ring_1`, B `ring_2`, C `ring_3`, whether bumped
  through its coconut or added from the panel (the panel now names the bell's object). A new
  optional `RegionAudio.entityMomentSounds` (moment -> entity -> cues) carries it; an entity with no
  note of its own, and every other region, plays the moment's sound as before.
- **No Django change:** the cue ids are already in the catalogue and stay optional (`wired=False`), so missing audio never holds up readiness.

## Tests run

- **Vitest:** region-play and the `regionPlay` extension, 807 passed. New tests:
  - the Creek audio table, with the other realms unchanged;
  - the choice tone before the bell;
  - the doubloon chime, played exactly once on touch.
- **Static checks:** typecheck, eslint and Prettier pass.

## Deferred

- Crate, power-up and log cues: after LAI 04's #181 is on `main`.
- Audible checks in a browser, once LAI 07's audio is published (owner decision).
