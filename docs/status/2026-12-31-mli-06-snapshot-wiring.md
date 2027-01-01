# MLI-06 snapshot wiring (web)

Branch `feature/MLI-06-snapshot-wiring`, base main f234a26a. Draft PR, not merged.

- `islandSnapshotApi.ts`: `GET children/<id>/island/` (MLI-03), read only, no body, validated against the schema-1 contract (unknown schema version, slot id, state or pending reason is refused).
- `useMyIslandSnapshot.ts`: loads the snapshot once per visit into the scene's source, only for region `my-island` and only with `VITE_LAI_MY_ISLAND_ENABLED=true`. A failed fetch leaves the plain template (every site undeveloped). The source is cleared when the visit ends; a late reply is ignored.
- `ThreeLocationWorldView.tsx`: one hook call. Every other region makes no request.
- Not changed: the web flag default (off), any lai/ code, any asset or manifest.

Checks at this head: react `npm run test` 774 files and 8936 tests pass; typecheck, format:check, golden:check and admin-preview:check pass. UNVERIFIED: a real browser, a real server response, touch and keyboard input.

## Browser-level check: NOT RUN (UNVERIFIED)

Chromium would not start on the author's machine (missing system libraries: libnspr4, libnss3, libnssutil3, libsmime3, libasound); nothing was installed. CI's End-to-end job does not cover the island. Until a browser run happens, the island's real rendering, the fetch in a browser, touch and keyboard are UNVERIFIED.

Spec idea, to run later with the repo's acceptance harness (`react/e2e/acceptance`, config `playwright.acceptance.config.ts`, helpers `parentWithChild`, `signInAs`, `test` from `support/fixtures`). Web flag on, screenshots at deviceScaleFactor 1:

1. Fetch fails: the real e2e Django has no seeded island, so `GET children/<id>/island/` answers 404 (allow it with `problems.allowStatus(/\/island\/$/, 404)`). Open `/island/<childId>/explore/my-island`; expect that 404, a visible canvas, and no error text (`/error|went wrong|not found/i`). Screenshot the plain template.
2. Fetch succeeds: `page.route` fulfils only that one GET with a schema-1 snapshot (five slots in order; `lighthouse` state `ready` with one default option whose `assetRef` is `{kind:'pending', pendingReason:'D5_LIGHTHOUSE_ASSET'}`; the others `undeveloped`). Expect 200, a visible canvas, and a screenshot that differs from case 1 (the ready plate at the lighthouse site).

Run: `cd react; LAI_E2E_PYTHON=<venv python> LAI_E2E_POSTGRES_DB=lai_e2e_<name> LAI_E2E_DJANGO_PORT=<p> LAI_E2E_VITE_PORT=<p> VITE_LAI_MY_ISLAND_ENABLED=true npx playwright test -c playwright.acceptance.config.ts <spec>`.
