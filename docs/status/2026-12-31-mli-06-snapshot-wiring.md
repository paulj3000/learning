# MLI-06 snapshot wiring (web)

Branch `feature/MLI-06-snapshot-wiring`, base main f234a26a. Draft PR, not merged.

- `islandSnapshotApi.ts`: `GET children/<id>/island/` (MLI-03), read only, no body, validated against the schema-1 contract (unknown schema version, slot id, state or pending reason is refused).
- `useMyIslandSnapshot.ts`: loads the snapshot once per visit into the scene's source, only for region `my-island` and only with `VITE_LAI_MY_ISLAND_ENABLED=true`. A failed fetch leaves the plain template (every site undeveloped). The source is cleared when the visit ends; a late reply is ignored.
- `ThreeLocationWorldView.tsx`: one hook call. Every other region makes no request.
- Not changed: the web flag default (off), any lai/ code, any asset or manifest.

Checks at this head: react `npm run test` 774 files and 8936 tests pass; typecheck, format:check, golden:check and admin-preview:check pass. UNVERIFIED: a real browser, a real server response, touch and keyboard input.
