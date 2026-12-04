# LAI-2202: Pirate Builder Bay dependency refresh (design only)

Status: Development Complete (docs only; not implemented, not owner approved).
Branch: `docs/pbb-dependency-refresh` from `origin/main` (`d17b530f`).

## Why

The owner's brief for 2026-12-01 asks LAI 01 to prepare Pirate Builder Bay's implementation
dependencies, but not to start major implementation until Crocodile Creek is integration-ready.
LAI 04's engine capability matrix (PR #202) found four engine assumptions that
`PIRATE_BUILDER_BAY_REDESIGN.md` used without listing them.

## Change (`docs/PIRATE_BUILDER_BAY_REDESIGN.md`)

The design changes so that it waits only on ER-10 (carry) and #112:

| Was | Now |
|---|---|
| The crane swing (ER-12 swings are excluded by ADR-059 and ADR-078) | A signal-raised crane **lift** |
| A gangplank ramp (colliders are boxes only) | A **stepped** gangplank |
| Standing on a carried crate (a collision-model change) | **Dropped** |
| Chute barrels as harmless props (ER-03 roller contact always means recovery) | A **looping supply cart** (an existing `LOOP` platform) |

The section 7 dependency table is updated to current states:
- ER-01 and the #128 host wiring are merged.
- ER-06 is merged; its host wiring is PR #183.
- ER-10 is not started.
- #112 is not started and is sequenced after the Creek.

PBB-1 to PBB-5 remain the owner's decisions; no option changed.

## Checks

`make docs-check` passes. No code changed.
