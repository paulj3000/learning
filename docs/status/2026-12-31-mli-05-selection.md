# MLI-05: cosmetic selection and persistence

- **Status:** Development in progress (draft, flag off, local only). Not Development Complete, Integration Complete, Owner QA Passed or Production Ready.
- **Owner:** LAI-10 (LAI-13 security consult, LAI-14 review)
- **Ticket:** Trello MLI-05 (#601). Branch `feature/MLI-05-selection`, stacked on `feature/MLI-03-snapshot` (PR #681).

## What changed

`PUT children/<id>/island/slots/<slot>/` (choose a look: unknown slot or variant is one 400, eligibility recomputed inside the same transaction and before any idempotent answer, 409 `not_eligible` or `stale_revision` with the current snapshot, a retry of an applied change is a 200 no-op); `POST island/appearance/reset/` (every built slot back to its default look, rows kept, revision bumped only for a real change, no earned record touched); the D15 parent switch (`ChildIslandSettings` and its audit, `PUT/GET island/settings/`, parent only, outside the child allowlist, recent sign-in needed to turn it on, read from the database at write time); migration 0003; privacy rows; a migration reversibility test.

## Checks actually run

`POSTGRES_DB=lai_lai10 pytest apps/personal_island`: 65 passed (includes real-thread concurrency tests for two first writes and for a reset racing a choice, the live child-session switch test, and a migrate-to-zero-and-back test). ruff clean. No browser, no full suite. Recent sign-in is mocked in the tests (the helper needs a live Cognito check).

## Open

D5, D6 (no deletion path changed; cascade tested), D10. Eligibility is still the fail-closed placeholder until MLI-04 (#682) is wired into `snapshot.default_evaluator`.
