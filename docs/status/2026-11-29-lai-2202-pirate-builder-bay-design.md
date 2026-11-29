## LAI-01 LAI-2202 Pirate Builder Bay: redesign, assets and dependency plan (2026-11-29, `docs/pirate-builder-bay-redesign`, `main` `1686abf9`)

Status: **Proposed design, documentation only.** Owner priority 3 (2026-11-29). Not implemented; the implementation branch follows once #128 and #112 are stable. Owner decisions PBB-1 to PBB-5 are open.

- New document: [PIRATE_BUILDER_BAY_REDESIGN.md](../PIRATE_BUILDER_BAY_REDESIGN.md). It covers today's bay (audited on `main`), four in-world builder jobs (cargo sort, the Moonlight Bridge, provision sharing, the Explorer sea map), learning by band, accessibility, Pip's fixed story points, assets, dependencies, progress compatibility, proposed tickets PBB-A to PBB-F, and acceptance criteria.
- Key finding: the `pirate-builder-bay` Place's one Django Area is Treasure Cove, so in-world Area puzzles for the bay need a new Place (recommended, PBB-1 A, the Crocodile Creek pattern) or a cove move.
- Stale or conflicting text noted, not changed (other owners' files):
  - `docs/engineering/game-engine/phaser-retirement-audit.md` lines 100-101 still say the parity test runs against the deleted 3D view.
  - `docs/IMPLEMENTATION_STATUS.md` (about lines 180-196) says the bay's front door is not merged; it is on `main` (#132).
- No code changed. Checks: `make docs-check`, `npm run adr:check`.
