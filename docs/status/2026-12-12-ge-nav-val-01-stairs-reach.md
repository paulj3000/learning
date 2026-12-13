# GE-NAV-VAL-01: walk validator follows stairs and reaches large objects at their edge

- **Request:** LAI-14, through the LAI 09–16 manager (2026-12-12). Owner: LAI-11 (engine).
  LAI-12 owns the validator contract; finding kinds and the validator API are unchanged.
- **Branch / worktree:** `feature/GE-NAV-VAL-01-stairs-reach`, `lai-11-nav-val-01`.
- **Baseline:** main `48495717`.
- **Status:** Development Complete (draft PR). Owner QA and Complete belong to the owner.

## What changed

- `game/src/navigation/walkGrid.ts`: raised floors. A jumpable box or a static platform is a
  floor where it starts below the head of a child standing on the floor under it; a point's height
  is that floor's top, else 0. Blocking and hazard rules apply at that height. Additive
  `WalkGrid` members: `heights`, `heightAt`, `canStep`, `footprintAt`, `insetAt`. `segmentClear` also refuses
  a rise of more than a step.
- `game/src/navigation/pathSearch.ts`: `findWalkPath` and `floodReachable` link cells with
  `canStep` (rise at most one step, drop any amount).
- `game/src/navigation/reachability.ts`: a point target inside a solid object is reached within
  its approach range of the point less its inset (`insetAt`), so a cottage centre is reached at
  the cottage wall and a door in a long wall only near the door.
- `react/src/test/crossRealm/crossRealmNavigation.test.ts` (LAI-14's consumer): 66 allowlist
  entries removed; a control test checks that removing the observatory stairs makes the final
  console unreachable again.

## Allowlist entries that no longer occur (66)

- North Pole Village, each of SPROUT, PATHFINDER and EXPLORER (18 each, 54 in all): the cottage
  look target (footprint reach); the workshop and gingerbread fragments, the summit weather
  station and mountain fragment, both mountain lever chests, the seven fragment sockets and the
  observatory console (stairs, terraces, and the signal bridges once progressed); snowflakes 08 to
  10 (mountain tiers by stairs).
- Firepeak Heart (9): `fh-shard-caverns`, `fh-rock-sample-a..c`, `fh-island-step-a..e`.
- Crocodile Creek (3): `cc-pad-a..c`.

Still listed (6): Treasure Cove `chest:cove-grove-chest` (real defect, LAI-14-XRV-01);
`fh-shard-lava-jumper` and `cc-doubloon-07..10` (optional jump or raft routes).
The source-manifest validator test (`navigationGraphValidation.test.ts`) is unchanged: its
entries are real 0.3 m obstacles.

## Tests (by path)

- `game`: full engine suite 81 files, 1019 passed (new `navigation/raisedFloors.test.ts`, 9 tests;
  one assertion in `navigation.test.ts` updated: a 0.6 m crate's top is now a floor, still never
  reached).
- `react`: `src/features` and `src/test`, 590 files, 6451 passed, 1 expected fail (crossRealm and
  the guided-movement tests included).
- `npm run typecheck` clean (real `npm ci`); Prettier and oxlint clean on changed files.

## Limits

One floor per point (no storeys); reach is horizontal; host terrain and `maxWalkableSlope` are B2.
Guided tap-to-move uses the same grid, so a Sprouts tap can now also climb stairs; a tap onto a
tall crate still walks to the nearest reachable spot.

## Update 2026-12-12: main merged, guided-mode check (OD directive)

- Merged main `59c022bd` (merge `b7728901`). One conflict, in `crossRealmNavigation.test.ts`:
  main (LAI-14, `31038f39`) made each realm's validation lazy and per test; the stairs control test
  is now in that async form. CI on `ba598638` was green before the merge.
- Guided mode through the real location runtime and controller:
  `react/src/features/island-map/three/runtime/guidedStairs.engine.test.ts` (3 tests). A Sprouts
  walk in Welcome Harbor goes up a North Pole shaped stair (0.2 m rises, 0.8 m treads) onto a
  0.8 m terrace and arrives with feet at 0.8 m and no jump; it walks back down to the ground; a
  0.6 m block with no stairs is never climbed (control).
- **Not done: an in-browser (WebGL) check.** The app needs a Cognito sign-in for a Sprouts child,
  which is a live AWS call outside this agent's authority, and no Playwright browser is installed
  here. It remains for owner QA or an authorized merge-readiness run: as a Sprouts child in North
  Pole Village, tap the observatory terrace and watch the child walk up the stairs.
- Tests after the merge: `game` 81 files, 1019 passed; `react` `src/features/island-map/three/
  runtime` 112 files, 1270 passed, plus `src/test/crossRealm` and the new file; `npm run typecheck`
  clean.

## 2026-12-13: LAI-12 review (request changes at `1732d93b`) addressed

- Blocking finding: `answer()` measured reach to the nearest edge of the whole `footprintAt`
  rectangle, so a door inside a 32 m wall was "reachable" from 9.9 m away behind a fence (main:
  unreachable, 9.94 m). Fixed as LAI-12 suggested: distance = max(0, distance to the point less
  its inset), with `WalkGrid.insetAt` (the smallest inset over the blocking boxes holding the
  point, a lower bound on the way out, so reach is never over-reported).
- New test: the long-wall door behind a fence stays unreachable (nearest distance over 8 m), and
  becomes reachable without the fence. With the old measure restored, that test fails.
- Tests (by path): game `src/navigation` 56 passed, `tsc` clean; react `src/test/crossRealm`,
  `navigationGraphValidation` and `guidedStairs.engine` 46 passed (no allowlist change). No
  main-merge.
