# MLI-03: personal island snapshot and authorization

- **Status:** Development in progress (draft, flag off, local only). Not Development Complete, Integration Complete, Owner QA Passed or Production Ready.
- **Owner:** LAI-10 (LAI-13 security consult, LAI-14 review)
- **Ticket:** Trello MLI-03 (#599). Branch `feature/MLI-03-snapshot`, stacked on `feature/MLI-02-definitions` (PR #679) and the contract PR #678; base `integration/my-living-island`.

## What changed

`ChildIslandSelection` (child-owned, one row per child and slot, cascades with the child; migration 0002); the read-only `GET children/<id>/island/` snapshot (schema v1: five slots in fixed order, states undeveloped, ready, built; retired choices resolve to the fallback; no eligibility stored); the `ChildScopedAPIView` route, 404 after authentication when `LAI_MY_ISLAND_ENABLED` is off, throttle scope `my_island` (120/min, one request to open the island); the route is on `CHILD_SESSION_ROUTES` (GET only); privacy inventory row; read-time re-check of an asset's published version. Eligibility is an injected evaluator that fails closed (nothing eligible) until MLI-04 supplies the real one by changing `snapshot.default_evaluator`.

## Checks actually run

`POSTGRES_DB=lai_lai10 pytest apps/personal_island apps/users/tests/test_child_session_routes.py test_child_data_inventory.py test_child_session_isolation_sweep.py apps/core/tests/test_django_admin.py test_backbone.py test_ds9_production_independence.py`: 89 passed. `makemigrations --check`: no changes. ruff check and format clean. No browser, no full suite.

## Open

D6 erasure (no deletion path changed; the cascade is tested), D5 asset (pending references only), D10 (no ADR number). PUT and reset (MLI-05) are not here; MLI-04 supplies eligibility.
