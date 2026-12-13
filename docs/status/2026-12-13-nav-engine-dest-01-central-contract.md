# NAV-ENGINE-DEST-01: destinations through the central contract, and authorization evidence (LAI 12)

- **Directive:** Engine Completion Directive (2026-12-13), items 6 and 7.
- **Branch:** `test/NAV-ENGINE-DEST-01-central-contract`, from `main` `66d91987`.
- **State:** Development Complete. Not merged, not owner-accepted.

## What

- `react/src/test/destinationContract.test.ts`: the guard (no hand-built destination path in the
  3D runtime, portal or region play), with a control and output-parity checks.
- Four hand-built paths moved onto `portalPath` / `locationWorldPath` (same output for ordinary
  ids; a hostile id can no longer add path segments).
- `docs/engineering/navigation/destination-contract-evidence.md`: deny-by-default, fail closed,
  central contract, no progression bypass, and NAV-ENGINE-01/02 reconciled against main.

## Tests (by path)

- react: `src/test/destinationContract.test.ts`, `src/test/engineBoundary.test.ts`,
  `src/features/portal`, all of `src/features/region-play`, `WorldActionPanel` and the adaptive
  entrance tests: 62 files, 823 passed and 1 expected fail (main's `it.fails`). `tsc` clean.
- react `navigationGraphValidation.test.ts` + `src/features/portal/destinations`: 142 passed.
  game `src/navigation`: 45 passed.
- Django (`POSTGRES_DB=lai_lai12`): `test_destination_access.py`,
  `test_navigation_unlock_gates.py`, `test_heart_of_firepeak_security.py`,
  `regions/tests/test_realm_entry.py`: 66 passed.
- Mutation: a hand-built `areaRoute` fails the guard.
