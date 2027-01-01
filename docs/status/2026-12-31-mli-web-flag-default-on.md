# MLI web flag default ON

Branch `feature/MLI-web-flag-default-on`, base main f234a26a. Draft PR, not merged.

Basis: the owner's 2026-12-31 words "go ahead and turn on MLI as LAI has not been launched", read by the manager as both flags (server default merged in #693). The owner can correct this reading.

- `readMyIslandEnabled`: ON unless `VITE_LAI_MY_ISLAND_ENABLED` is exactly `false`. It stays the single reader. With no `import.meta.env` at all (plain Node: asset generator, content export) it reads OFF, so committed content and models do not depend on the flag.
- Roll back with a rebuild using `VITE_LAI_MY_ISLAND_ENABLED=false`.
- Unit tests run with the flag off (`react/vite.config.ts` `define` in test mode, unless the shell sets it), because the content export, portal gate, scene asset index and manifest suites describe the base world. My Island tests name the flag they need. Default-on and explicit-off cases are tested in `config.test.ts` and `WelcomeHarbor.test.tsx`.
- Finding, not fixed here: a build with the flag on adds the checkpoint `my-island:spawn-dock` at runtime, but the committed content export has no `my-island` region (the export refuses it: unknown region). UNVERIFIED what the server does with a checkpoint save for it. Not changed in this PR.
- Docs updated: CONTRACTS.md, OWNER_QA_CHECKLIST.md, the placeholder provenance line. QA_SETUP.md left to LAI-10's PR (one PR edits it).

UNVERIFIED: real browser, real server.
