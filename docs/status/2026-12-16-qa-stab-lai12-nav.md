# QA-STAB-01, LAI-12: Navigation Engine reachability, destinations, exits and routing

Status: Development Complete (draft PR). Not merged, not Owner Accepted, nothing deployed.

- **Coordination card:** QA-STAB-01 (https://trello.com/c/bwI55pUN). Owner QA baseline: main
  `5d1653fa`. Branch `qa/QA-STAB-01-lai12-nav` from `5d1653fa`. Own databases only
  (`lai_lai12`, `lai_lai12_qa`); no shared or live database, no AWS.
- **Scope:** verify each navigation card against the baseline; fix only verified defects.

## Card by card

| Card | Verdict on `5d1653fa` | Evidence |
|---|---|---|
| KEcFgIgI BR19/BR20 harbor bridge | Fixed on main (#480, #483). Still works behind the lifecycle entry gate. | New joined test, below. |
| Oi23uXF2 LAI-NAV-02b castle without jumping | Fixed on main (#314). | `castleWalkReachability` (all bands); shared validator allowlist empty. |
| VAihgsWo LAI-NAV-02 castle entry and rooms | Fixed on main (#288, #310). | RealmExplorerPage castle direct-entry tests, destinations, standard exits. |
| qJve9jj9 LAI-2202 bay direct entry | Fixed on main (#286). | placeEntry, destinations, IslandLocationPage, phaserParity. |
| A8XgTg9R LAI-NAV-01 cove and bay entry and exits | Fixed on main (#286, #311). | Same, plus `standardExitsInScenes`. |
| KUKP3z3S grove chest walking way in | Fixed on main (#400). | Cross-realm allowlist has no defect entries; cove layout pytest. |
| 9AxxeyUm Heart of Firepeak entry (owner E07) | **Real defect.** Fixed in LAI-11's #493, which LAI-12 approved at `a7d9c022`. | Below. |
| sicxnDVb LAI-NAV-00 parent | All child cards in this scope verified; one defect, fixed in #493. | This file. |

## Changes in this branch

1. **Heart of Firepeak card missing before unlock (owner E07): withdrawn from this branch; #493 is
   the fix.**
   - Cause: Django lists the Heart's Area before the volcano is finished as `available: false`,
     `lockedReason: PREREQUISITES_NOT_MET`. `islandsApi` discarded the reason, and
     `realmCatalog.toPlace` dropped the Place, so the card and its Professor Ember hint never
     rendered. The page test passed only because its fixture gave the Heart an available Area.
   - LAI-12 fixed this independently, then found LAI-11's earlier draft PR #493 with the same fix,
     which is more complete: the registry hint shows while access loads, and a locked Place is
     never used for resume or direct entry. LAI-12 removed its version from this branch and
     approved #493 at `a7d9c022`.
   - LAI-12's check of #493 at that head: Vitest 36 files, 535 passed. Restoring the original
     Place drop fails 5 of 65 tests.
2. **Entry gate showed a 403 as "Try again"** (lifecycle follow-up, #489, client gate). A 403
   answers the same every time, so retrying never worked. It now says "This is not open for you
   right now. Please ask a grown-up." with Go Back only. An account still being set up
   (`account_setup_failed`, `account_not_provisioned`) keeps Try again, as region play does.
3. **Harbor bridge through the gate (test only).** `AdventurePage.harborBridgeLifecycle.test.tsx`
   runs the real Adventure page, entry gate and Django runner, faking only the network, for each
   band's bridge adventure. Covered: a first play starts with no dialog and ends on the completion
   card (never "We could not open this adventure"), the way back is the 3D harbor, and reopening a
   finished bridge offers Play Again or Go Back. Before this, gate and runner were tested apart,
   and the browser spec that joins them is not run by CI.

## If a world-state read fails (BR20, plain words)

The harbor reads five things when it opens: world state, companion, backpack, quests and world
changes. Each read stands alone (#483).
- **The world-changes read fails when the harbor first opens:** no scene is drawn. The child
  sees "We could not load your island progress just now." with Try again and the usual exits.
  Nothing is reset or lost. The bridge is never drawn broken because of a failed read.
- **Any of the other four reads fails:** the harbor opens normally and the mended bridge is
  shown and walkable. At most the companion's name, the backpack or the quest cue is missing for
  that visit. There is no message.
- **A refresh fails mid-visit:** the keys already read are kept, so the bridge stays mended.

## Lifecycle follow-ups, classified

| Item | Class | Action |
|---|---|---|
| A 403 shown as "Try again" (#489) | Defect, minor | Fixed here. |
| Start Over offered when `mayStartNew` is false (#490) | Defect, not release-critical. The child is never stuck: a retired adventure rolls back to the saved attempt with "resting" copy. But Start Over opens a fresh attempt after a band change or a lost unlock, which `mayStartNew` is meant to refuse. | Owner decision, LAI-09 code: refuse it on the server, or record that a saved attempt may always restart. |
| Writing Room creates its session only on save | Product decision today, nothing broken. **Release-critical if `LAI_LIFECYCLE_START_BACKSTOP` is turned on:** each later story save would get 409 and the child could not save a second story. | Do not turn the flag on until LAI-09 exempts the Writing Room in `backstop_refusal` (or routes it through `play-again/`), with a two-story test. |
| Clockwork lighthouse Play Again | Product decision, nothing broken. Once `LIGHTHOUSE_FIXED` is set the machine shows only its completed message, so replay is unreachable there. | Owner: whether a fixed lighthouse offers replay. |

## Tests (by path; nothing else run)

- Vitest on this branch, after the E07 files were withdrawn: lifecycle, routes, realms, api/play
  and the gate guard: 34 files, 354 passed. Typecheck clean.
- Vitest at `08b99de5`, before the E07 part was withdrawn: routes, realms, api/play, adventures,
  portal, story, the gate guard, ThreeLocationWorldView, WorldActionPanel and castleTale:
  104 files, 1378 passed.
- On `5d1653fa` before any change:
  - bridge set (runner, lifecycle, AdventurePage, ThreeLocationWorldView, WorldActionPanel,
    bridgeTraversal, harbor and bay manifests, arrival, portals, exits, guard): 18 files,
    257 passed;
  - castle, cove and navigation (crossRealm, castle reachability and layout, manifest
    walkability, destinations, IslandLocationPage, phaserParity): 23 files, 540 passed;
  - navigation graph validation over every shipped manifest: 2 files, 13 passed;
  - engine `game/src/navigation`: 9 files, 103 passed.
- Mutation checks, each reverted:
  - restoring the pre-#480 runner branch fails 6 of 9 new bridge tests;
  - restoring the Place drop fails 5 realm tests (the E07 part, since withdrawn for #493).
- pytest (`POSTGRES_DB=lai_lai12_qa`):
  - bridge and lifecycle (`test_br_fix_bridge_progression`, `test_tide_gate_bridge`,
    `test_adventure_lifecycle`, `test_adv_lifecycle_protection`, `test_runner_world_changes`,
    `test_bridge_keys`): 90 passed;
  - `test_treasure_cove_layout`: 47 passed;
- pytest run by LAI-12's investigation subagents (`POSTGRES_DB=lai_lai12`), on `5d1653fa`:
  - Firepeak access (`test_navigation_unlock_gates`, `test_destination_access`,
    `test_realm_entry`, `test_region_catalog_completeness`): 65 passed;
  - lifecycle and written-story set (`test_adventure_lifecycle`, `test_adv_lifecycle_integration`,
    `test_adv_lifecycle_protection`, `test_written_story_api`): 65 passed.
  - One run collided on `test_lai_lai12` with a parallel run of my own and errored in setup; it
    was rerun on `lai_lai12_qa`. Not a test failure.
- `npm run typecheck` clean. Prettier clean on changed files; oxlint warnings only, in an
  unchanged file.

## Deferred

- Playwright, browser and full suites: at merge readiness (`br-fix-harbor-bridge.spec.ts`,
  `adventure-lifecycle.spec.ts`, Realm Explorer).
- Desktop and tablet look at the locked Heart card (#493).
