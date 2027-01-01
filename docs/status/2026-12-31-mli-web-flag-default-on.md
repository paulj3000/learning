# MLI web flag default ON

Branch `feature/MLI-web-flag-default-on`, base main f234a26a. Draft PR, not merged.

Basis: the owner's 2026-12-31 words "go ahead and turn on MLI as LAI has not been launched", read by the manager as both flags (server default merged in #693). The owner can correct this reading.

- `readMyIslandEnabled`: ON unless `VITE_LAI_MY_ISLAND_ENABLED` is exactly `false`. It stays the single reader. With no `import.meta.env` at all (plain Node: asset generator, content export) it reads OFF, so committed content and models do not depend on the flag.
- Roll back with a rebuild using `VITE_LAI_MY_ISLAND_ENABLED=false`.
- Unit tests run with the flag off (`react/vite.config.ts` `define` in test mode, unless the shell sets it), because the content export, portal gate, scene asset index and manifest suites describe the base world. My Island tests name the flag they need. Default-on and explicit-off cases are tested in `config.test.ts` and `WelcomeHarbor.test.tsx`.
- Finding, not fixed here: a build with the flag on adds the checkpoint `my-island:spawn-dock` at runtime, but the committed content export has no `my-island` region (the export refuses it: unknown region). UNVERIFIED what the server does with a checkpoint save for it. Not changed in this PR.
- Docs updated: CONTRACTS.md, OWNER_QA_CHECKLIST.md, the placeholder provenance line. QA_SETUP.md left to LAI-10's PR (one PR edits it).

UNVERIFIED: real browser, real server.

## Review follow-up (LAI-14 on 18cbfc4c)

- **What the island scene preloads, flag on (finding 3):** nothing, by design. The manifest has no buildings, props or model scenery (ground and site plates are built in code) and the slots extension declares no `assetIds`; any landmark model loads lazily from the child's snapshot through `loadModel`, and under D5 the lighthouse shows no model in a production build. So the scene asset index correctly lists no assets for `my-island`. The committed index stays the base-world index (generated flag-off), so plain-Node generators stay byte-identical. The preload and index tests now say this: the island case expects an empty list, the base index excludes the island, and a new test checks the island lists no static assets when the build has it.
- **Flag-on test path (b):** `npm run test:island` (in `react/`) runs the island, discovery, manifests, portal gate, realm leave and revisit, scene asset index and Welcome Harbor suites with `VITE_LAI_MY_ISLAND_ENABLED=true`, and a test proves the flag really was on. `npm run test` now runs it after the normal run, so the existing CI step `npm run test` covers it; no workflow file was edited. Base-world assertions were made island-aware (portal list adds `route:world`, castle writing room order is over the base checkpoints, island registration tests follow the flag). The content-export suites are not in the flag-on set on purpose: the export runs in plain Node where the island is off, and the export cannot hold an island region (no server region, confirmed by LAI-10).
- **Owner-visible (c):** a default web build now shows "Visit My Island" on the child's Welcome Harbor page, unless built with `VITE_LAI_MY_ISLAND_ENABLED=false`. With no seeded island content the island opens as the plain template (every site calm and undeveloped).
