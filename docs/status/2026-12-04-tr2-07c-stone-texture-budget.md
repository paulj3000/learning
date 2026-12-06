## LAI-07 TR2-07c: creek stone texture at 256 px (2026-12-04, `feature/TR2-07c-stone-texture-budget`, `main` `85eb24d8`, `bc37052f` merged in); NOT merged

- `model_packs._tr2_pack` takes `max_texture_size` (default 512). The
  `quaternius-pebble-square-tr2` pack sets 256, so the prepared stone GLB drops from 813,288 bytes
  (99% texture) to 99,324 bytes.
- [Creek readiness](../TREASURE_RUSH_2_CREEK_ASSET_READINESS.md): cost table and the creek total
  (about 340 KB) updated.
- A published version is never re-prepared for a texture-only change, so the smaller stone
  reaches a database only through a new import or an owner-approved refit. Nothing published,
  no shared storage, no AWS.
- Tests: `test_model_packs` 49 passed on PostgreSQL 18; ruff clean.
