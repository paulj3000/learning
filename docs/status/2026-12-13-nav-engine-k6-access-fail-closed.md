# NAV-ENGINE-K6: the engine's destination access fails closed on malformed input

**Status:** Development Complete (LAI 12). Item K6 from LAI-14's review register. Branch
`fix/NAV-ENGINE-K6-access-fail-closed`, baseline `main` `7fb0a05f`. Not merged, not
owner-accepted. Reviewer: LAI-11.

- **What:** `canAccessDestination` (`game/src/navigation/worldGraph.ts`) treated any truthy `open`
  (`"false"`, `1`) as open and threw when `places` or `areas` was missing. Now only
  `open === true` opens. A list that is not an array, or a row that is not an object, gives
  `locked` (no reason, no hint) without throwing. A non-string `reason` or `hint` becomes `null`
  and `missing` keeps only strings. No answer or another version stays `unknown`, as before.
- **No contract change:** the Django body (`GET children/<id>/destinations/`, version 1) and every
  well-formed answer decide exactly as before.
- **Tests (written first, failed before the fix):**
  - `cd game && npx vitest run src/navigation`: 3 files, 46 passed.
  - `cd react && npx vitest run -c vite.local-test.config.ts src/features/portal/destinations`:
    7 files, 135 passed. `tsc -p tsconfig.app.json --noEmit` clean.
- **Docs:** `docs/engineering/navigation/world-graph.md`, access rules.
