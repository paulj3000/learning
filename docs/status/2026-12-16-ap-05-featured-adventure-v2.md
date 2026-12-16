# AP-05 v2: staff-chosen featured adventure on the child Home dashboard

**Status:** Development Complete (draft PR). Not merge-ready until full CI and independent peer
review. Not owner-accepted, not merged, not deployed. LAI-14. Branch
`feature/ap-05-featured-adventure-v2`, baseline `main` `5d1653fa`. Replaces PR #263
(`feature/ap-05-featured-adventure`, head `a93a17a1`), which stays open, superseded pending
verification. Owner authorization: Trello QA-STAB-01, 2026-12-16 (reconcile and modernize; draft
PRs only; no merge, no deploy, no live or shared database change). Original card bYyvs39k.

- **Existing model check:** no equivalent on `main`. The only "featured" concept is
  `seasons.SeasonalEvent.featured_in_window`, which highlights Realms and Places of a seasonal event
  on the Realm Explorer; it cannot point at one 3D Area for the Home dashboard. So the approved
  `FeaturedArea` model is added in `apps/regions`.
- **Migration:** `regions.0012_featured_area` (after `0011_doubloon_pickups`, the latest on
  `5d1653fa`). Additive only: one new table with a foreign key to `WorldRegion` and a check
  constraint on its own window. No change to any existing table, no data migration.
- **Django Admin:** `FeaturedAreaAdmin`, with the catalog admin access rules (ADR-034): active staff
  view, add and change; delete only as the catalog rules allow; everyone else is refused.
- **API:** `GET children/<id>/home/` gains `featured` (`{headline, region}` or null), additive. Deny
  by default: only an enabled, in-window record whose Area this child may enter now (published,
  band, unlocked Place and Island, seasons, prerequisites, a challenge or puzzle for the band, or
  an open session). The route stays child-scoped (a parent sees only their own children).
- **Seed:** `seed_treasure_rush` creates one **disabled** record for Treasure Cove, create-only.
  Enabling it by default is an owner decision (QA-STAB-01, 2026-12-16); staff enable it in Admin.
- **Dashboard order (pure, `react/src/features/child-home/featured.ts`):** `pickFeatured`: (1)
  Continue an unfinished adventure, (2) the staff-featured adventure, (3) return to the previous
  adventure, (4) start a new one; `dashboardCard` adds loading, error and empty.
- **Navigation:** `featuredHref` uses only the Navigation Engine (`portalPath`,
  `destinationForRegion`, `resolveDestination`). A band whose registry entry is an Adventure opens
  the Adventure page, whose entry gate (entry contract v1) decides; Continue opens the 3D Area the
  child left open. No new route, URL builder or session handling.
- **Tests run (by path, PostgreSQL database `lai_lai14`):**
  - `lai/apps/game_sessions/tests/test_featured_area.py`: 24 passed.
  - Regression: `test_native_api.py`, `regions/tests/test_realm_entry.py`,
    `regions/tests/test_hierarchy.py`, `users/tests/test_tenant_isolation.py`: 95 passed.
  - Treasure Cove seed callers (9 files): 149 passed.
  - `manage.py makemigrations --check --dry-run`: no changes.
  - Vitest (15 files: `features/child-home`, `api/play/homeApi.test.ts`,
    `routes/WelcomeHarbor.test.tsx`, `features/portal/destinations`, the two entry guard tests):
    225 passed. `npm run typecheck`: passed.
- **Deferred to merge readiness:** full CI, lint and format gates, Playwright and browser checks
  of the dashboard, build.
- **Open:** whether staff should also be able to feature a catalog Adventure directly (it would
  open through `adventureEntryHref`); whether the seed should create the Treasure Cove record
  enabled; routing review requested from LAI-12.
