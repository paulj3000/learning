## LAI-15 negative-path tests for the v1 destinations contract (2026-12-12, `test/LAI-15-destinations-v1-negative`, stacked on #359, merged up to `c9c5e7ee`); Development Complete, NOT merged, NOT owner accepted

Task 2 of LAI-15's second queue (master card ENG-V1-00). Tests only, no app code. Contract:
[world-graph.md](../engineering/navigation/world-graph.md), decisions 2, 3, 4 and 7, and
`GET /api/v1/children/{id}/destinations/`.

- **Client** (`react/src/features/portal/destinations/destinationsV1NegativePaths.test.ts`,
  23 tests on the real registry graph and the 02c reader):
  - A missing or failed read, or a body of another version (2, 0, or `"1"` as a string), opens
    only the home hub. An empty v1 answer hides every gated destination.
  - A left-out destination reads exactly like an id that does not exist. Ids such as
    `__proto__` and `constructor` are not destinations, and nothing hidden is ever listed as
    locked.
  - The join: a bundled scene ignores an Area row and takes its Place's answer. A locked server
    Area under an open Place stays locked. Rows match only the exact slug, never the Island slug.
  - `ISLAND_LOCKED` keeps its hint, and a locked result carries no entry and no adventure.
- **02c's reader** (`accessApi.ts`) refuses 7 malformed bodies before the graph sees them:
  `open` as `"false"`, as `1` or missing; no lists; null lists; a list that is an object; a row
  with no slug. So the network path fails closed.
- **Defence in depth, pinned with `it.fails` and reported to LAI 12 on #359.** The engine's
  `canAccessDestination` itself does not validate its argument. Found on `b5a3ce47`, before
  02c added the reader:
  1. A row with a truthy non-boolean `open` (`"false"`, `1`) is treated as open. That fails open
     on a malformed body. CLAUDE.md section 13 requires runtime validation.
  2. A v1 body without a `places` or `areas` list throws a `TypeError` in
     `canAccessDestination` instead of answering `unknown`.
- **Server** (`lai/apps/game_sessions/tests/test_destination_access_negative_paths.py`,
  13 tests):
  - An unknown child id answers exactly like another family's child: the same 404 body apart
    from its request id. A malformed id is a 404.
  - POST, PUT, PATCH and DELETE are 405. An invalid token is refused.
  - An inactive Island, an inactive Place, or an Island for another age band hides its Places
    and Areas. A hidden Place reads like one that does not exist.
  - An Area under an Island travel lock says `ISLAND_LOCKED` and never lists its `missing` keys.
  - Rows carry only the contract's fields, and `open` is always a boolean.
- **Results:**
  - Vitest, with `worldGraph.test.ts` and `accessApi.test.ts`: 3 files, 31 passed and 2
    expected failures. `tsc -b`
    exit 0. Prettier is clean.
  - pytest (`POSTGRES_DB=lai_lai15`), with `test_destination_access.py`: 30 passed, run on
    `b5a3ce47`. 02c changes no server code. Ruff check
    and format are clean.
- **Not covered:** decision 2 also mentions a 404 on a single read, but v1 has no single-read
  endpoint. `place_access` and `region_access` are tested directly instead.
- **Deferred to merge readiness:** full lint, the full suites, build, browser checks.
