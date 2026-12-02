## LAI-07: realm redesign asset inventory and reuse plan (2026-12-01, `docs/LAI-07-realm-asset-inventories`, `main` `d17b530f`)

Status: Planning (docs only). NOT merged. Nothing is sourced, purchased or commissioned.

- **New:** `docs/REALM_REDESIGN_ASSET_INVENTORY.md`, covering four redesigns:
  - Storykeeper Castle 2.0 (Enchanted Gardens), from PR #177 and issue #176;
  - North Pole 2.0 (Great Toy Workshop), from PR #170;
  - Firepeak 2.0 (Lava River Crossing), from PR #182;
  - the Pirate Builder Bay redesign, from `PIRATE_BUILDER_BAY_REDESIGN.md`.
- **Model once:** one asset per shared mechanic, re-tinted per realm. The shared items are the checkpoint flag, answer stone, pad, spring, breakable, bump target, instanced collectible, power-up boots, raft, roller, lever, crane and recovery puff. Generic sounds are reused as the same file under each realm's own cue.
- **Corrections for the realm leads:**
  - North Pole and Firepeak cite a Creek "crate, spring pad and flag" from #163. The crate is the bundled `crate`, the spring is `tr2-spring-lily`, and the flag is `tr2-checkpoint-flag` (#178).
  - Firepeak's slice uses rafts that its asset document does not list.
  - `sc2-lost-letter` is a model (the instanced pickup, stand-in `tr2-doubloon`). LAI 02 added its row on #177.
- **Owner decisions listed:**
  - commissions for characters and hero props;
  - music;
  - importing the Kenney Castle, Fantasy Town and Dungeon kits (CD-16);
  - `npc-pip-pirate.glb` provenance;
  - art direction for environment textures.
- **Checks:** `make docs-check`.
