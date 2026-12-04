# TR2-02 Crocodile Creek v6: crates, the Bouncing Coconut and high nest, the rolling logs

- **Ticket:** GitHub #136 (TR2-02), Trello #288; engine ER-02, ER-03, ER-04 (#134)
- **Agent:** LAI 01 (Treasure Rush)
- **Branch:** `feature/tr2-creek-crates-coconut-logs`, stacked on `feature/tr2-creek-cavern` (#190), then #184 and #166
- **Status:** Development Complete as engine data (pending review and LAI 05 integration). Not owner-accepted.
- **Date:** 2026-11-30

## What changed

- **Layout version 6** adds four engine capabilities to the bridge.
- **Crates** (`gameplay.breakables`): C1 at the trailhead, C3 on the treehouse, and C4 filling the tunnel mouth. Each breaks by a jump onto it or the action button, and none opens a required way.
- **The Bouncing Coconut** (`gameplay.abilities`):
  - an engine collectible on the treehouse;
  - while the child is in the canopy, the jump reaches 2.2 m;
  - zone-scoped, with no timer.
- **The high nest:** a platform 2 m above the canopy, reachable only with the coconut, with a gem stand-in and a discovery zone. Nothing is rewarded.
- **One rolling-log lane** (`gameplay.rollers`) on the optional way to the tunnel:
  - a 1.5 s warning before each roll;
  - 0.6 m tall, so a jump clears it;
  - a touch returns the child to Snappy's Rock.
- **No Django model, content, reward or puzzle change.**

## Dependencies (LAI 04)

- #185 draws the crates and logs and adds the crate action route.
- #167 applies the coconut to the live controller.
- #181 forwards `AbilityGained`. Hiding the coconut stand-in on pickup is a small follow-up after it merges.
- Relaxed resting the logs: LAI 04's #192 lets a setting switch a roller off. It is authored only once #192 is on main, in a small follow-up. Authored earlier, a branch with #183 but not #192 would refuse the Creek manifest for every child. A new Vitest test validates the manifest with its setting variants carried, so that mistake fails a test.
- Crate focus: no placements are needed. #185's `interceptUnfocusedInteract` breaks the nearest crate in reach, and the bridge hides the coconut stand-in (same entity id) on pickup.

## Tests run

- **Django on PostgreSQL 18:** `test_crocodile_creek_layout.py`, 35 passed, with 4 new v6 tests:
  - the crates are never on a required route;
  - C4 fills the mouth;
  - the coconut works in the canopy only and reaches the nest, while the nest is out of reach without it;
  - the log lane is optional, low, telegraphed and clear of walls.
- **Vitest:** region-play and the `regionPlay` extension, 804 passed. The bridge mounts with no issues. A new test: a log in its lane returns the child to Snappy's Rock, only after its warning.
- **Static checks:** typecheck, Prettier and ruff pass.

## Deferred

- Browser and WebGL QA, and the owner playtest.
- On the live bridge, hiding the coconut needs #185.
- The Relaxed log switch follows #192.

## Fix: a log sent a child back over the creek (LAI 05's acceptance, observation a)

The engine recovers to the latest checkpoint reached, using the roller's named one only when none
was. Snappy's Rock (x 0, after L1) is not on the reed-walk (x 9.5) or raft (x -12) routes, so a
child who crossed that way and touched a log went to the bank or trailhead. (Before L1 the lane is
unreachable: the shallows gate spans the creek; the trailhead LAI 05 saw came from a teleport.)
New always-reachable `cc-cp-ravine` at (-11, -10), half size 6 (the engine maximum), after L1,
covering the lane's approach; the log recovers there. Listed before Snappy's Rock so resume is
unchanged. Tests: layout (trigger spans the lane, safe recovery point, order), Creek bridge (reed
walk route then a log returns to (-11, -10); resume still Snappy's Rock). Django 50 passed;
Vitest region-play 65 files, 807 passed.

## v7: both acceptance fixes reach a region already at v6

`CREEK_VERSION` 7 so a database seeded at v6 (LAI 05's candidate) gets the ravine checkpoint and
the box-drawn walls on the next seed. Test: `test_the_v7_upgrade_gives_a_v6_region_...`.
