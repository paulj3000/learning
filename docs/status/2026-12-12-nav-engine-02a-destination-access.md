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
- **Next:** 02b, the pure world graph and resolvers in `game/src/navigation`; then 02c, the
  React adapters.
