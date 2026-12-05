## AP-05: Featured adventure on the child Home dashboard (Trello #126)

**Status:** Development Complete (LAI 01, 2026-12-05). Not integrated, not owner-accepted, not
merged. Branch `feature/ap-05-featured-adventure` from `main` `28cdb49a`. **Owner review needed
at merge: a new Django model and migration (`FeaturedArea`, `regions` `0012_featured_area`).**

- **What existed:** AP-02's `pickFeatured` (resume an open adventure, return to the last one,
  start a suggested one) and `ChildHomeDashboard`, fed by `GET /children/<id>/home/`. Nothing let
  staff choose the featured adventure. The seasons app's `featured_in_window` is for seasonal
  events and is not reused.
- **Django:** `FeaturedArea` in `apps/regions` (3D Area, optional child-facing headline at most 60
  characters with no dashes, enabled, optional start and end, order), registered in Django Admin
  with the catalog's access rules. `discovery.featured_area` picks the first enabled, in-window
  record whose 3D Area the child can see and play (published, active Place and Island, their band,
  an unlocked Place and Island, a challenge or puzzle for the band, not hidden by a season);
  otherwise none, so locked or unpublished content is never offered. The home API gains an
  additive `featured` field (`{headline, region}` or `null`). `seed_treasure_rush` creates one
  record for Treasure Cove, create-only (a record staff already have is left alone).
- **React:** `homeApi` reads `featured` (a server without it features nothing). `pickFeatured`
  gains a FEATURED kind after RESUME: an open adventure still shows "Keep going", so the card never
  has two competing buttons; otherwise the staff choice shows "Featured adventure" (or the staff
  headline) and a single "Play now" link to `/island/<childId>/explore/<regionId>`. RETURN and
  START follow as before. The rest of the dashboard is unchanged.
- **Docs:** `docs/DATA_MODEL.md` (the model) and `docs/android/ANDROID_API_CONTRACT.md` (the
  field).
- **Tests (by path, PostgreSQL 18):** `test_featured_area.py` (21: the seed, create-only, headline,
  enabled, no record, the window, ordering and fall-through, unpublished, age band, inactive Place,
  a locked Place before and after the child's own unlock, a sibling's unlock, an open session, the
  model's validation, Admin registration) with `test_native_api`, `test_adventure_launch`,
  `test_realm_entry` and `test_treasure_cove_adventure`: 96 passed. Vitest: `homeApi`,
  `child-home` and `WelcomeHarbor`: 25 passed. `npm run typecheck` clean; `ruff format` and
  `ruff check` clean; `makemigrations --check` reports no changes.
- **Deferred to merge readiness (LAI 05):** browser checks at 320, 375, 768 and 1440 px, the
  signed-in journey (acceptance 1, 2 and 6), full suites.
- **Owner decisions:** the new model; whether the featured card should outrank "go back to your
  last adventure" (it does here, as the staff's choice; an open adventure still comes first).
- **Limitations:** the card's picture is the existing emoji fallback until 3D Areas carry published
  art (`thumbnailAssetId` is always null today).
