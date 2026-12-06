## LAI-2202: Pirate Builder Bay Wave 2 dependency refresh (design only)

**Status:** Development Complete (docs only). Not implemented and not owner approved. Branch
`docs/pbb-dependency-refresh-wave2` from `main` `28cdb49a`. Owner's Wave 2 brief, LAI 01
Priority 2: design, content preparation and audits of what exists. No route change, and Phaser
is not retired.

- **`docs/PIRATE_BUILDER_BAY_REDESIGN.md` section 7, states brought up to date:**
  - #112: the content data is merged (PR #245, `2e71a9d3`); the 3D scenes are still open, after
    the Creek owner gate;
  - ER-06 host wiring #183: merged; the parent control is #258 (open);
  - ER-10 carry: its first slice is agreed in the capability matrix, but it is not built on
    `main` and has no open PR. It belongs to the Game Engine initiative (LAI 04).
- **Unchanged:** PBB-1 to PBB-5 stay the owner's decisions.
- **What exists today (audit, by path on `28cdb49a`):** `phaserParity`, the `IslandLocationPage`
  route tests and the runtime manifests pass (Vitest, 645 passed). The bay still offers Phaser
  first for Sprouts and 3D as a preview, as LAI-2202 describes. `make docs-check` passes.
