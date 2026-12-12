## LAI-14: cross-realm navigation validation over every server-built realm (2026-12-12, `test/LAI-14-cross-realm-fixtures`, stacked on #302 `e17ce289`, main `8c888709`)

Status: Development Complete (draft PR). Not merged, not owner-accepted. Retarget to `main` once
#302 (NAV-ENGINE-01) lands.

- **What:** NAV-ENGINE-01's graph validator (`validateNavigationScene`, unchanged) now also runs
  over the server-built realms #302's test cannot reach: Treasure Cove, Treasure Cove with
  Pirate's Leap, Firepeak Volcano, Heart of Firepeak, North Pole Village (all three bands) and
  Crocodile Creek. Per realm: spawn and checkpoints on walkable ground; every required
  interaction and adventure step reachable on foot (no jump) in the start or progressed world
  state.
- **Code (tests only):** `react/src/test/crossRealm/serverRealms.ts` builds each realm from its
  Django seed snapshot the way the client does (bootstrap, `toRegionSceneModel`,
  `buildRegionManifest`). `navigationScene.ts` adapts any manifest into a validator scene. Beyond
  #302's in-test adapter it adds engine-bridge checkpoints, hazards and platforms, region-play
  lava, openings and the quest unlock, and in the progressed state treats still, signal-switched
  platforms as on (or gone). `crossRealmNavigation.test.ts` holds the allowlist (key, card,
  kind, note) and the controls.
- **Findings:** one real defect, LAI-14-XRV-01 (https://trello.com/c/KUKP3z3S): Treasure Cove's
  required hidden grove chest has exits of 0.82 m and 0.70 m, under the 1 m authored minimum.
  The others are what a flat-ground validator cannot judge: targets on stair- or ramp-reached
  ledges (Heart caverns and summit, Creek waterfall ledge, North Pole shelves, roof, mountain
  tiers and observatory terrace); optional jump or ride pickups (Heart lava shard, Creek
  doubloons, North Pole snowflakes); and the North Pole cottage's centre-point look target.
  These point at ENG-V1-00 until LAI-11 raises a validator card.
- **Tests:** `src/test/crossRealm/`: 8 passed. `npm run typecheck -w react` passed; oxlint and
  Prettier clean on the new files.
- **Not run:** full suites, lint/format gates, browser checks (merge readiness).
