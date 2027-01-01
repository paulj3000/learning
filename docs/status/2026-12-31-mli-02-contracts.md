# MLI-02/03: Phase 1 contracts and flags

- **Status:** Development in progress. First small PR so LAI-11 and LAI-12 can build on stable interfaces. Not Development Complete, Integration Complete, Owner QA Passed or Production Ready.
- **Owner:** LAI-10
- **Tickets:** Trello MLI-02 (#598) and MLI-03 (#599). Branch `feature/MLI-02-contracts`, base `integration/my-living-island`.

## What changed

`docs/design/my-living-island/CONTRACTS.md` (flags, slot and definition ids, eligibility rule shape, snapshot schema v1, routes, erasure switch, LAI-13 checklist and answers); `LAI_MY_ISLAND_ENABLED` (default off, added to the DS9 independence `OFF_FLAGS`); `react/src/features/my-island/` (flag reader, snapshot types). No model, migration, route, asset or content.

## Checks actually run

- `python3 scripts/check_engineering_docs.py` passed; `npx prettier --check` on the new files passed.
- `POSTGRES_DB=lai_lai10 pytest apps/core/tests/test_ds9_production_independence.py`: 5 passed. `ruff check` on the two Python files passed.
- `vitest run src/features/my-island`: 2 passed. `tsc --noEmit` clean.

## Open (not decided here)

D5 lighthouse asset (pending reference only, no stand-in model), D6 erasure tombstone, D10 ADR number.
