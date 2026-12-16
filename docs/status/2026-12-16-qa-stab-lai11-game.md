# QA-STAB-01 (LAI-11): Game Engine stability and the Heart of Firepeak card

Status: Development Complete for the 9AxxeyUm E07 fix (draft PR, not merged, not owner-accepted,
nothing deployed). The rest of this entry is a review with no code change.

- **Cards:** coordination QA-STAB-01 (bwI55pUN); Heart of Firepeak 9AxxeyUm (Rework Required);
  FPV-24 yikiuVnE (Owner QA, not moved); lifecycle X9DxI47t; GE-001 ty0bjwmu; GE-STAB-01 4BOzkIVz.
- **Branch:** `fix/QA-STAB-01-lai11-game-engine` from the owner QA baseline `main` `5d1653fa`.
  Own database `lai_lai11` only.

## 1. Heart of Firepeak, E07 (9AxxeyUm): fixed

- **Defect (owner QA 02.01 E07, `fae774bd`):** a Pathfinder or Explorer who has not finished
  Firepeak Volcano sees no Heart of Firepeak card on Realms. Expected: a visible locked card with
  Professor Ember's hint, then entry after the unlock.
- **Root cause (client only):**
  - Django lists the Heart's Area before the unlock with `available: false`,
    `lockedReason: PREREQUISITES_NOT_MET` (`game_sessions/serializers.py` `region_entry`). This is
    pinned by `test_navigation_unlock_gates.py::test_islands_reports_the_heart_locked_with_what_it_needs`.
  - `realmCatalog.ts` `toPlace` dropped every linked Place with no client page and no *available*
    Area, so the locked Heart vanished before `placeCardEntry` could render the lock note from
    `destinations/`.
  - `RealmExplorerPage.test.tsx` served the Heart's Area as available and locked it only through
    `destinations/`, so the tests passed while the real server shape hid the card.
- **Fix (narrow):**
  - `islandsApi.ts`: read the optional `lockedReason`.
  - `realmCatalog.ts`: keep a Place whose Area is locked on `PREREQUISITES_NOT_MET`, marked
    `locked`, with no page and no 3D link. A locked Place never makes a Realm AVAILABLE and is
    never its start, continue or direct entry. Other unavailable Areas (`NO_CHALLENGE_FOR_AGE_BAND`)
    are still dropped.
  - `PlaceCard.tsx` and `placeEntry.ts` (`catalogLockedEntry`): until Django's `destinations/`
    answer arrives, or if it fails, a locked Place shows the registry's calm hint, never a link.
- **Unchanged:** the server entry guard (`discovery.region_entry_open`, `RegionView`), the Sprout
  restriction (Django sends Sprouts no Firepeak Area), and every other Place card.
- **Tests (by path, 2 workers):**
  - New: 3 in `realmCatalog.test.ts` and 6 in `RealmExplorerPage.test.tsx` (locked card with hint,
    loading, failed access, home preview, unlocked entry, Sprout sees none). With the production
    change reverted, 5 fail; with it, all pass.
  - `src/features/realms`, `RealmExplorerPage`, `RealmDetailPage`, `src/api/play`,
    `src/features/portal/destinations`: 25 files, 335 passed.
  - `npm run typecheck`: exit 0. Prettier and oxlint on the touched files: clean.
  - Django `test_navigation_unlock_gates.py` (lai_lai11): 25 passed.
- **Deferred to merge readiness:** browser check of the Realms page, full suites, lint gates.

## 2. Collision and physics: no defect reproduced

- Engine (`game/`): clearance, movement (jump, footprint, controller), camera clearance,
  puzzles, SDK adventure and content compatibility: 280 passed.
- React runtime: derived colliders, passages, collision profiles and debug, manifest
  walkability, Castle walk reachability, guided stairs, safe spawn (unit and engine), checkpoint
  saver, Pirate's Leap, Firepeak and North Pole definitions, cross-realm checkpoints and
  navigation, quest reachability: 24 files, 401 passed. Navigation graph validators: 24 passed.
- Django layouts and platforming (Firepeak Heart layout, Pirate's Leap, Firepeak, platforming,
  collision): 296 passed on lai_lai11.
- The cross-realm validator's only allowlisted findings are optional jump routes (the Heart's lava
  stepping stones, Crocodile Creek's raft islet). No required route needs a jump. The Castle
  no-jump fixes (#314 `fff760b8`) and the validator (#302 `b2393b96`) are on main with no Castle
  allowlist entries.
- Harbor bridge and Castle (Oi23uXF2) routing stay with LAI-12. Nothing in the collision suites
  conflicts with them.

## 3. Checkpoints and lifecycle (engine side), classification

| Item | State on 5d1653fa | Release |
|---|---|---|
| Safe spawn fallback (#488) | Merged; unknown, covered or walled-off checkpoints fall back to the entry; tested in every source location | Ready |
| Saver retry or refusal on network drop (#488) | Merged; transient failures retry (1, 2, 4, 8, then 15 s, and on `online`); 400/401/403/404/409 dropped | Ready |
| Savers not disposed on sign-out | Open. `checkpointSaver.ts` keeps one saver per child in a module map. After sign-out a retry gets 401 and is dropped; another parent's token gets a server refusal (deny by default). No data crosses accounts. | Post-release (hygiene; touches auth, a coordination hotspot) |
| Region checkpoint gap (X9DxI47t) | Open. Published regions (Treasure Rush, Firepeak, North Pole) never save a place checkpoint, and `POST entry/checkpoint/` is not wired. Continue starts at the region entry with every world change rebuilt, so no progress is lost; the child walks again from the entry. | Post-release (UX) |

## 4. GE-REQKEYS-01 (#484, `9be210df`) after #483

- #483 (`fa01c980`) explicitly left out the mid-visit rebuild. On main the engine's `instanceKey`
  (`ThreeLocationWorldView.tsx`) still leaves out world keys, so #484's gap is real.
- #484 only adds `buildRequirementKeys` and `buildStateDigest`. It has no caller and changes no
  behaviour. CI is green and it is approved.
- **Recommendation was: merge, do not close.** It merged cleanly onto 5d1653fa, with green CI and
  LAI-12's approval, and LAI-12 opens the view follow-up (rebuild when a build key arrives
  mid-visit) only after it. Not release-critical: the BR20 bridge path remounts the scene.
- **Outcome:** the manager merged #484 with owner authorization (head `9be210df`, merge
  `ec2c2198`), after a scratch merge with main passed the 3D runtime suite (129 files, 1,490
  tests) and tsc. The owner QA baseline stays `5d1653fa`.

## 5. Engine regressions since the four-engine merge (ty0bjwmu, 4BOzkIVz)

- No new engine regression found in the suites above on 5d1653fa.
- GE-STAB-01's PR #303 is merged (`af0a73a4`).
