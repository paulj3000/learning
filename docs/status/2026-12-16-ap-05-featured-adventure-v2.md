# AP-05 v2: staff-chosen featured adventure on the child Home dashboard

**Status:** Development Complete (draft PR). Not merge-ready until full CI and independent peer
review. Not owner-accepted, not merged, not deployed. LAI-14. Branch
`feature/ap-05-featured-adventure-v2`, baseline `main` `5d1653fa`. Replaces PR #263
(`feature/ap-05-featured-adventure`, head `a93a17a1`), which stays open, superseded pending
verification. Owner authorization: Trello QA-STAB-01, 2026-12-16 (reconcile and modernize; draft
PRs only; no merge, no deploy, no live or shared database change). Original card bYyvs39k.

- **Scope extension (owner decisions relayed by the manager, 2026-12-16):** featured supports a
  3D Area OR a catalog Adventure, staff-managed in Django Admin; server-side eligibility for both;
  validation in `clean()` and the database; Treasure Cove seeded **enabled**, once, never
  overriding staff. LAI-12 acceptance points (a) to (d) are covered below.
- **Existing model check:** no equivalent on `main`. The only "featured" concept is
  `seasons.SeasonalEvent.featured_in_window` (Realm Explorer highlight of a seasonal event).
- **Model (renamed, since 0012 was never merged or applied outside local test databases):**
  `regions.FeaturedDestination`: `region` (FK `WorldRegion`, PROTECT, nullable) XOR `adventure`
  (FK `catalog.Adventure`, PROTECT, nullable), `headline`, `enabled`, `starts_at`, `ends_at`,
  `order`. PROTECT: content is retired, not deleted; deleting featured content must be deliberate,
  and SET_NULL would break the XOR rule. Database checks `featured_destination_exactly_one_target`
  and `featured_destination_window_order`; `clean()` enforces the same plus the headline rules
  (dashes extended to figure and bar dashes and a spaced hyphen, no surrounding spaces, and the
  catalog `authoring.copy_problems` screen: markup, links, child-safety). `FeaturedSeedMarker`
  (`key` unique) records that a code seed featured something once.
- **Migration:** `regions.0012_featured_destination` REPLACES the unmerged `0012_featured_area`
  (rewritten, not stacked). Additive: two `CreateModel`s, no change to any existing table, no data
  migration. Not run against any live or shared database (not authorized).
- **Django Admin:** `FeaturedDestinationAdmin` (autocomplete for both targets), catalog admin
  access rules (ADR-034).
- **API:** `GET children/<id>/home/` `featured` is `{kind: AREA|ADVENTURE, headline, region,
  adventure}` or null. Eligibility lives in `lai/apps/game_sessions/featured.py` and reuses the
  routes' rules: a 3D Area by the home region list, playability, prerequisites and
  `discovery.region_entry_open` (or an open session); an Adventure by
  `lifecycle_views.may_start_new` exactly (the entry gate's START rule: `_in_play`, band,
  `discovery.entry_open`), with the staff window on top. The Adventure's `location.slug` is
  Django's `Adventure.location_slug`.
- **Seed:** `seed_treasure_rush` features Treasure Cove enabled, once: it writes the marker
  `treasure-cove-featured` with the record; while the marker exists it never creates or changes a
  featured record, so staff disabling, editing, or deleting (and recreating) it is never undone. A
  cove record staff made before the marker existed is kept as theirs and marked.
- **Dashboard order (pure, `react/src/features/child-home/featured.ts` `pickFeatured`):** Continue
  (an open 3D Area, or a featured Adventure the child has open, shown once as Continue), Featured
  (Area or Adventure, `available` re-checked), Return, Start; `dashboardCard` adds loading, error
  and empty.
- **Navigation:** `featuredHref` uses only the Navigation Engine: a featured Adventure (and its
  Continue) through `adventureEntryHref` with Django's Place slug, so `AdventureEntryGate` decides
  start, continue or play again; a featured Area through `resolveDestination`; Continue in an Area
  through `portalPath`. No new route or session handling. `adventureEntryGate.guard.test.ts` gains
  a check that the dashboard opens Adventures only this way.
- **Tests run (by path, PostgreSQL database `lai_lai14`):**
  - `test_featured_area.py` 38 passed and `test_featured_adventure.py` 16 passed (54).
  - Regression (19 files: `test_native_api.py`, `regions/tests/test_realm_entry.py`,
    `test_hierarchy.py`, `users/tests/test_tenant_isolation.py`, `test_destination_access.py`, the
    three adventure lifecycle suites and the Treasure Cove seed callers): 360 passed.
  - `manage.py makemigrations --check --dry-run`: no changes.
  - Vitest (15 files: `features/child-home`, `api/play/homeApi.test.ts`,
    `routes/WelcomeHarbor.test.tsx`, `features/portal/destinations`, the two entry guard tests):
    235 passed. `npx tsc -b`: passed. Ruff, ruff format, Prettier on changed files: clean.
    `scripts/check_engineering_docs.py`: passed.
- **Deferred to merge readiness:** full CI, full lint and format gates, Playwright and browser
  checks of the dashboard, build.
- **Open:** whether staff should be able to feature a catalog Adventure the child can only resume
  (not start) today: it is not featured (deny by default; Continue in its Place still works).
