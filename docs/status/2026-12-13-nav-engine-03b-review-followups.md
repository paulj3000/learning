# NAV-ENGINE-03b review follow-ups: here prefers a markable entity; rule 4 records walk-in zones

**Status:** Development Complete (LAI 12). Follow-ups from LAI 12's peer review of #438
(NAV-ENGINE-03b/c, merged as `84a3486b`). Branch `fix/NAV-ENGINE-03b-review-followups`,
baseline `main` `84a3486b`. Not merged, not owner-accepted.

- **Nit 1 (code):** `resolveObjectiveLocation` (`game/src/navigation/objectiveJoin.ts`) took the
  first row in the child's current destination. A scene-only row (a walk-in zone, `entityId`
  null) listed first could hide a markable entity for the same subject in the same scene. Now a
  row with an entity wins there; a scene-only row alone still names the scene. On today's content
  no subject has two rows in one destination (probe over `objectivePlacementIndex()` during the
  #438 review), so nothing a child sees changes now.
- **Rule 4 (docs):** `docs/engineering/navigation/world-graph.md` now says a subject reached
  through a walk-in zone gives a scene-only row, as #438 asked LAI 12 to confirm.
- **Not done here, from the same review:** nit 2 (reload the guidance preference when `childId`
  changes) would make it differ from the camera and sprint preferences, which load the same way;
  nit 3 (Explorers no longer see #221's mark by default, OD-12) is an Owner QA note on the
  NAV-ENGINE-03 card; nit 4 (`lai:guidance:<childId>` in device storage) is for LAI 08's privacy
  pass.
- **Tests (written first; the new one failed before the fix):**
  - `cd game && npx vitest run src/navigation`: 102 passed; `tsc --noEmit` clean.
  - `cd react && npx vitest run -c vite.local-test.config.ts src/features/region-play
    src/features/portal/destinations src/features/island-map/three/extensions/regionPlay`:
    1083 passed, 2 expected fail (LAI-15's K6 pins, flipped by #449).
  - Prettier and `scripts/check_engineering_docs.py` clean.
