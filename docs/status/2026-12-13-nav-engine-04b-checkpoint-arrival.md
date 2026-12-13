# NAV-ENGINE-04b: arrival across scene transitions (LAI 12)

- **Card:** NAV-ENGINE-04 ([j1KPzXEV](https://trello.com/c/j1KPzXEV)), P0, slice 04b. Engine
  Completion Directive (2026-12-13) item 3; the spawn and checkpoint contract is co-owned with
  LAI-11.
- **Branch:** `feature/NAV-ENGINE-04b-checkpoint-arrival`, stacked on
  `feature/NAV-ENGINE-04-typed-portals` (#405) at `ccba234f` (main `66d91987` merged in).
- **State:** Development Complete for slice 04b. Not merged, not owner-accepted. Merges after
  #405.

## The defect

A child has one saved checkpoint for the whole island. Walking back out of the Writing Room, the
castle did not own that checkpoint (it was `castle-writing-room:entry`), so it fell back to its
first, `storykeeper-castle:entrance`: the child came out at the castle doors, not in the Great
Library beside the Writing Room door. Found by reading the code (04a), now held by a test.

## What

- `game/src/navigation/arrival.ts`: `resolveArrival` (portal arrival, else saved, else first;
  authored checkpoints only), `isArrivalRegionId`, `ARRIVAL_FROM_PARAM`.
- `react/.../runtime/arrival.ts`: `returnAnchors` (the arriving scene's exits back to where the
  child came from) and `arrivalCheckpoint`. `runtime/arrivalLink.ts`: `withArrivalFrom`,
  `readArrivalFrom`.
- `runtime/portals.ts`: an Area portal's href carries `?from=<regionId>` of the scene left.
- `ThreeLocationWorldView.tsx`: arrives at the portal checkpoint, saves it with the existing
  `saveCheckpoint`, then drops `from` (history replace). A failed save keeps `from`, so a refresh
  mid-transition arrives at the same checkpoint. The "You are back at ..." toast is not shown for
  a portal arrival.
- Contract: `docs/engineering/navigation/portals.md`, "Arrival (04b)".

No persisted string, content format, Django model or API changes. The one child-visible change is
`?from=castle-writing-room` on the Writing Room's way back to the castle.

## Tests (local, by path)

- game: `src/boundary.test.ts`, `src/navigation`, `src/sdk`: 158 passed (9 new in
  `arrival.test.ts`). `tsc --noEmit` clean.
- react: `runtime/*.test.ts*` (all), `src/test/crossRealm`, the castle and Writing Room suites,
  `LocationWorldPage` tests, `src/features/portal`, `engineBoundary`, and the exit suites: 157
  files, 1914 passed and 1 expected fail (main's `it.fails`). New: `runtime/arrival.test.ts` (6),
  4 in `ThreeLocationWorldView.test.tsx`; updated: the gate's href parity and the Writing Room
  parity test (`?from=`). `tsc` clean; Prettier and oxlint clean on the changed files.
- Mutation: dropping `from` from the Area href fails 2 tests; disabling the portal arrival in the
  view fails 2.

## Deferred

- Browser check of the Writing Room to castle return (merge readiness, owner QA).
- 04c: DOOR anchors from ASSET-NAV-01 would replace `returnAnchors`' zone/prop lookup with named
  anchors.
