# TR2-02: Crocodile Creek's back link opens Treasure Cove (GitHub #194)

Status: Development Complete (not integrated, not owner accepted).
Branch: `fix/tr2-creek-cove-link` from `origin/main`. Found by LAI 05's browser acceptance on main.

## Defect

"Go back to Treasure Cove" in Crocodile Creek went to `/island/<child>` (the harbor): the region
manifest reader always built `altNav.to = ''`, and only the label was authored.

## Change

- `regionManifest.ts`: `copy.altNavRegionId` (a well-formed region id) makes the link
  `explore/<regionId>`. Anything else, and every scene without it, keeps the harbor.
- Crocodile Creek's copy names `treasure-rush-cove`.
- `fill_missing_copy` in the Creek seed adds copy keys an older region lacks, never changing
  a key that exists (staff wording stays, ADR-047). No layout version bump, so the open v3 to v6
  stack is unaffected.
- Treasure Cove is unchanged: its scene has no `altNavRegionId`, so its link still goes to the
  harbor.

## Tests

- Vitest: `regionManifest.test.ts` (default harbor, named region, malformed names refused),
  `crocodileCreekRegion.test.ts` (Creek goes to the cove), `treasureCoveView.test.tsx`: 43 passed.
- Django on PostgreSQL 18: `test_crocodile_creek_play.py`, `test_crocodile_creek_layout.py`:
  31 passed (an older region gains the key once; staff wording kept).
- Typecheck, oxlint, prettier, ruff check and format: clean.

Deferred: browser check of the link (LAI 05's acceptance run).
