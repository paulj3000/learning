## LAI-07 licence ledger corrections (2026-12-04, `docs/LAI-07-licence-ledger-corrections`, `main` `ad3f4873`); docs only, NOT merged

Corrections to `docs/ASSET_LICENCES.md` found by the realm gaps audit (PR #246, section 5):
- generated `.gltf` count 108 → 112 (counted 2026-12-04);
- the KayKit Dungeon Remastered archive moves from "on disk, nothing imported" to the shipped
  archives, because its two floor slabs ship (no commit pinned);
- "Where they are used" adds Fossil Ridge (`rock`), Treasure Cove (`rock`, `foliage-tree`,
  `ground-tile-stone`) and Orion's use of `npc-professor-ticktock`;
- the `campfire` and `feather` source SHA-256 pins from `model_packs.py` are recorded;
- the palm and nature-pack ids are spelled in full so a search finds them.

No licence changed; nothing published. Tests: `make docs-check`.
