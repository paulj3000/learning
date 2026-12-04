# TR2-02 Crocodile Creek v5: visible gates and walls, the secret tunnel and cavern

- **Ticket:** GitHub #136 (TR2-02), Trello #288
- **Agent:** LAI 01 (Treasure Rush)
- **Branch:** `feature/tr2-creek-cavern`, stacked on `feature/tr2-creek-doubloons` (PR #184), then on #166
- **Status:** Development Complete (pending review and LAI 05 integration). Not owner-accepted.
- **Date:** 2026-11-30

## What changed

- **Layout version 5:**
  - Each gate has a drawing that goes when its key opens it.
  - Each always-solid wall has a rock face.
  - Before this, the shallows and waterfall gates and the ravine walls were invisible colliders, which a child would bump into without seeing.
- **The secret tunnel:** a 2 m gap in the ravine's west wall, leading to a hidden cavern with a glow-moss floor and its own discovery zone message.
- **The cavern's door into the grotto:** a new gate opened by the waterfall key, so the cavern is never a way round L2.
- **No Django model, content or reward change.**

## Tests run

- **Django on PostgreSQL 18:** `test_crocodile_creek_layout.py`, 31 passed, with 4 new v5 tests:
  - every gate and wall is drawn where it blocks;
  - the tunnel mouth is open;
  - the cavern is closed except for the mouth and its gated door;
  - the discovery zone is present.
- **Play API:** `test_crocodile_creek_play.py`, 15 passed (re-run after the v5 tests were added).
- **Vitest:** region-play and the `regionPlay` extension, 803 passed. This includes a new test that every gate's look hides on its key and the rock walls always show.
- **Static checks:** typecheck and Prettier pass.

## Deferred

- Crate C4 over the mouth, C1 and C3, the Bouncing Coconut and the rolling logs all wait for LAI 04's #185 and #167 (v6).
- Browser and WebGL QA, and the owner playtest.

## Fix: wall drawings off their colliders (LAI 05's acceptance, observation b)

The rock faces used the shared ROCK stand-in, a dodecahedron rotated 0.4 rad: right for a
boulder, but stretched along a 14 m wall it drew about 0.8 m short at each end and up to 2.5 m
thick. The placements were already exact; the stand-in is now a BOX in rock grey, which draws
exactly the collider's footprint. The shared shape is unchanged (other regions' boulders).
Tests: the layout test checks each wall drawing's centre, footprint and rotation against its
collider; the Creek region test checks the BOX shape.
