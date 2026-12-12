# NAV-ENGINE-02a: one server rule for navigation access, and `GET destinations/`

**Status:** Development Complete (LAI 12), slice 02a of NAV-ENGINE-02
(https://trello.com/c/88sXI9x0). Branch `feature/NAV-ENGINE-02-world-graph`, baseline `main`
`8c888709`. Not merged, not owner-accepted.

- **What:** `apps/game_sessions/destination_access.py` decides, for one child, whether each
  Place and 3D Area is hidden, visible but locked (`ISLAND_LOCKED` with the authored hint, or
  `PREREQUISITE` with the missing keys), or open. It reuses `island_unlock`, `place_unlocked`,
  `SeasonalIndex`, `supports_band` and `REGION_PREREQUISITES`. It does not copy them.
  `GET /api/v1/children/{id}/destinations/` (`destination_views.py`) serves it, child-scoped.
- **Contract:** `docs/engineering/navigation/world-graph.md` (decisions shared with LAI-15) and
  `docs/PLAY_API.md`, "Navigation access".
- **No behaviour change to shipped screens:** a new module, a new read route and docs only.
  `visible_regions`, `islands/` and every existing route are unchanged.
- **Tests:** `POSTGRES_DB=lai_lai12 LAI_REQUIRE_POSTGRES=1 python -m pytest -q
  lai/apps/game_sessions/tests/test_destination_access.py` gave 17 passed (PostgreSQL 18). The
  tests cover:
  - parity with `entry_open`, `region_entry_open` and `visible_region` in five states, plus the
    Heart before and after the volcano;
  - another family's child gets 404, and an anonymous request is refused;
  - a secret Place not yet earned is absent, the same as an unknown one, and a sibling's unlock
    opens nothing;
  - an Island lock comes with its hint, and the Heart's prerequisite with its missing key;
  - another age band and an unpublished Area are absent;
  - the body carries no child data.

  Mutation checks: dropping the prerequisite rule fails 5 tests, and dropping the Island lock
  fails 7. Neighbours `test_navigation_unlock_gates.py` and `test_native_api.py`, together with
  the new file, gave 62 passed. `ruff check` and `ruff format --check` are clean.
- **02b (same branch):** `game/src/navigation/worldGraph.ts` is the pure world graph, with the
  resolvers `canAccessDestination`, `travelTo`, `enterAdventure`, `returnToHarbor`,
  `returnToPreviousLocation`, `realmExit` and `getAvailableDestinations`. Access comes only from
  the 02a answer, and a missing answer fails closed. The harbor targets are #310's.
  `react/src/features/portal/destinations/worldGraph.ts` builds the graph from the #296 registry.
  Tests:
  - `npm run test -w @lai/game-engine -- src/navigation`: 36 passed, 8 of them new.
  - `cd react && npx vitest run src/features/portal/destinations`: 5 files, 120 passed, 7 of
    them new. These check registry parity for every destination and band, that every Place slug
    is in the export, that the `serverArea` flags match the Django seeds, and fail-closed
    behaviour.
  - `tsc` is clean for `game` and `react`. Prettier and oxlint are clean on the new files.
- **02c (same branch):** the Place cards on the Realm Explorer and Realm pages now use Django's
  answer through the graph (`accessApi.ts`, `useDestinationAccess.ts`, `placeEntry.ts`).
  - The registry's `prerequisite` fields and `useWorldChangeKeys` are removed.
  - With no answer, a failed read or another version, the card keeps its own Place page link.
  - Tests:
    - `cd react && npx vitest run src/features/portal src/features/realms src/routes/Realm`:
      20 files, 324 passed. That includes the new `accessApi.test.ts` and the reworked
      `placeEntry`, `destinations` and `RealmExplorerPage` tests.
    - With the open check removed from `placeCardEntry`, 11 tests fail.
    - `tsc` is clean. oxlint shows no new warnings.
  - These ran with a local, uncommitted Vite `server.fs.allow` override, needed only because of
    this workstation's symlinked `node_modules`.
- **Next:** NAV-ENGINE-04 (typed portals, entry and exit anchors, spawn bindings).
