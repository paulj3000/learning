# MLI-02: island template and published improvement definitions

- **Status:** Development in progress (draft, flag off, local only). Not Development Complete, Integration Complete, Owner QA Passed or Production Ready.
- **Owner:** LAI-10 (LAI-11 scene template, LAI-12 caretaker copy)
- **Ticket:** Trello MLI-02 (#598). Branch `feature/MLI-02-definitions`, stacked on `feature/MLI-02-contracts` (PR #678) until that lands; base `integration/my-living-island`.

## What changed

New app `lai/apps/personal_island/`: `IslandTemplate` and `IslandImprovementDefinition` (staff content, no child data), publish validation (protected server-only keys only, existing quest, one published default per slot, fallback rules, licence-gated assets or a named pending reference), admin with validating publish and retire actions, `seed_my_island` (off with the flag, dry run by default, refuses a non-local database host), and migration 0001. The Treasure Cove pair is held once, on the lighthouse definitions. The lighthouse uses the pending D5 reference: no asset, no stand-in model.

## Checks actually run

`POSTGRES_DB=lai_lai10 pytest apps/personal_island apps/core/tests/test_django_admin.py apps/core/tests/test_backbone.py apps/core/tests/test_ds9_production_independence.py`: 51 passed. `makemigrations --check`: no changes. `ruff check` and `ruff format` clean. No browser, no full suite.

## Open

D5 (asset), D6 (erasure; nothing here touches deletion), D10 (no ADR number used). MLI-03 adds the child-owned models and routes.
