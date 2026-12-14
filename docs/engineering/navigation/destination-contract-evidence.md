# Navigation Engine evidence: destination authorization and NAV-ENGINE-01/02 against main

- **Owner:** LAI 12 (Navigation Engine core). Engine Completion Directive (2026-12-13), items 6
  and 7.
- **Against:** `main` `66d91987`.
- **Status:** evidence only. NAV-ENGINE-01 and NAV-ENGINE-02 stay open for Owner QA; this is not
  owner acceptance.

## 1. Destination authorization is deny-by-default (server)

`apps/game_sessions/destination_access.py` is the one rule; `GET children/<id>/destinations/`
serves it (`ChildScopedAPIView`). Held by tests (run by path, PostgreSQL, own test database):

| Claim | Test |
|---|---|
| Another family's child is 404; anonymous is refused | `test_destination_access.py::test_another_familys_child_is_not_found`, `::test_an_anonymous_request_is_refused` |
| Hidden looks exactly like unknown (no existence oracle) | `::test_a_secret_place_not_earned_is_absent_like_an_unknown_one`, `::test_an_area_for_another_age_band_is_absent`, `::test_an_unpublished_area_is_absent` |
| A sibling's unlock opens nothing | `::test_the_secret_place_opens_for_the_child_who_earned_it_only` |
| The read answer agrees with the START gates | `::test_the_rule_agrees_with_entry_open_and_the_area_bootstrap`, `::test_the_heart_parity_before_and_after_the_volcano` |
| START is refused server-side when locked, whatever the client shows | `test_navigation_unlock_gates.py`, `test_heart_of_firepeak_security.py`, `regions/tests/test_realm_entry.py` |

Result on `66d91987`: those four files, **66 passed**.

## 2. The client fails closed and never decides access

- `accessApi.ts` rejects another contract version or a malformed body; `useDestinationAccess`
  treats a failure as unknown, and the world graph (`game/src/navigation/worldGraph.ts`) offers
  nothing as open without the server's answer (`src/features/portal/destinations`, 8 files,
  142 passed with `navigationGraphValidation.test.ts`; `game` `src/navigation` 45 passed).
- Scenes with `entryRequirements` (Fossil Ridge Camp, Dragon's Sanctuary) read them from the
  same world state and fail closed on a failed read (`ThreeLocationWorldView`).

## 3. Every destination resolves through the central contract

New guard, `react/src/test/destinationContract.test.ts`: no file in the 3D runtime and its
extensions, the portal, or region play spells a Place, Area, Realm, Island or travel path by hand;
only `portalPath` (`adventureRoutes.ts`) and `locationWorldPath` do, and both encode every
segment. Four hand-built paths were moved onto the builders, with the same output for ordinary
ids (held by the test):

- `WorldActionPanel.tsx` (START_ADVENTURE "Go there");
- `AdaptiveAdventureEntranceOverlay.tsx` (the adaptive entrance);
- `region-play/useAdventureLaunch.ts` (`adventurePath`);
- `region-play/firepeak/storybookContract.ts` (`areaRoute`).

Mutation: putting a hand-built path back in `storybookContract.ts` fails the guard.

**Not enforced (outside the engine's surfaces), listed for the owners:** the Phaser world views
(`features/island-map/*WorldView.tsx`, ADR-020 bug-fix only until deleted), and the pages
`IslandLocationPage`, `CoopSessionNew`, `WorldHubPage`, `TravelDeck`, `RealmDetailPage`,
`RealmExplorerPage`, `ParentDashboard`, `features/worlds/islandExplorer.ts` still spell some
paths by hand. They open the same routes; moving them is a follow-up for their owners, not a
navigation defect.

## 4. Nothing bypasses server progression

- Every adventure START from a scene calls `resumeOrStartSession` (Django) before navigating;
  Django refuses a locked Area or Place (`adventure_launch.py`, `play.py`, `play_views.py` all
  call `region_entry_open`). Covered by the tests in section 1.
- The client writes only claims and authored ids: a checkpoint save sends an authored id
  (`saveCheckpoint`, ignored if unknown), scoring claims are confirmed by Django only (GE-108),
  and protected world-change keys (for example `FIREPEAK_VOLCANO_AWAKENED`) are server-only.
- NAV-ENGINE-04b (#431) adds no write: the arrival checkpoint is saved with the same
  `saveCheckpoint`.

## 5. NAV-ENGINE-01 and NAV-ENGINE-02 against main

| Card | On main | Evidence on `66d91987` | Open |
|---|---|---|---|
| NAV-ENGINE-01 graph validator | #302 (`b2393b96`) | `navigationGraphValidation.test.ts` passes over every shipped manifest; engine `src/navigation` runs in CI (`ci.yml`) | 4 allowlisted castle findings, each with a card: the Writing Room door and the painted-words zone unreachable on foot for Pathfinders and Explorers, and one required step with no walk route. Fixes: #314 (LAI-NAV-02b) and LAI-NAV-02c. These matter for "no mandatory jumping on required routes". |
| NAV-ENGINE-02a server access | #359 (`13c7e7f5`) | section 1 | none found |
| NAV-ENGINE-02b world graph | #359 | `src/features/portal/destinations`, `game` `src/navigation` | none found |
| NAV-ENGINE-02c Place cards | #359 | same | none found |
| NAV-ENGINE-02d objective ids | #398, not merged | CI green on `99b57386` | waits for merge |

Both cards stay open for Owner QA (OD directive). Nothing here marks them Complete.
