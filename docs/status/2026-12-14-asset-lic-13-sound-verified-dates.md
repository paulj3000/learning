## ASSET-LIC-13: each sound's licence-check day; the two orphaned generated files removed (2026-12-14, `fix/ASSET-LIC-13-sound-verified-dates`)

**Status: Development Complete. Not owner acceptance.**

- The manager's follow-up to the OD-9 licence audit (#407): close C3 and C4. Baseline `main`
  `4fb05b36`.
- **C3.** `sound_packs.SoundFile` gains `licence_verified_on` (empty means the pack's date). It
  goes into `provenance()["licenceVerifiedOn"]`. The creek pack's 12 P0 cues now record
  2026-11-29 and the other 11 record 2026-11-30, the ledger's check days. `_obtained_on` becomes
  `_checked_on`, which sets the check day and the (approximate, `ledger-check`) date obtained
  together, as #444's rule requires.
  - **No migration.** `SoundFile` is a frozen dataclass, not a Django model.
  - **Deploy:** no schema or data step. The sound import is idempotent and skips files already
    imported, so versions already imported anywhere keep their recorded 2026-11-30. Only fresh
    imports carry the corrected day. Release evidence is unaffected: it reads `obtainedOn`,
    which #444 already records per batch.
- **C4.** I removed `react/public/models/forest-bush.gltf` (4,059 bytes, SHA-256 `c2727c82…`) and
  `forest-tree.gltf` (4,217 bytes, `4f09fb7f…`). Evidence:
  - They are original files with the generator stamp, last touched by `eadcec50` (2026-10-24).
    `scripts/generate-world-assets.ts` no longer writes them, and neither the manifest, the
    content export, `react/src`, `game/` nor `scripts/` names them.
  - The only `forest-tree` strings in code are Heart of Firepeak entity ids
    (`fh-forest-tree-N`), which use the asset `firepeak-tree`.
  - No test needs them. `test_model_budgets` skips files the manifest does not name.
    `test_pack_licence_evidence` checks only `kenney-` and `kaykit-` files. The native and deploy
    tests glob `*.glb` or use temporary directories.
  - They are not a licence record: there is no ledger row.
  - Four docs listed them as orphans, and each now says they were removed.
- **Not changed (manager):** `docs/images/prodigy.png` and its ledger row (the owner decides),
  and `npc-pip-pirate` (the owner decides).
- **Tests:**
  - `test_acquisition_dates.py`: 118 passed. The new tests are a creek check (12 on 2026-11-29,
    11 on 2026-11-30) and a pack-default check (cove). The ledger-check rule is tightened from
    `obtainedOn <= licenceVerifiedOn` to equality.
  - With the provenance change reverted, 13 tests fail.
