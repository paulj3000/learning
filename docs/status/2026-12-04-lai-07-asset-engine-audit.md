## LAI-07 Asset Engine audit, proposed budgets and realm inventory (2026-12-04, `docs/LAI-07-asset-engine-audit`, `main` `85eb24d8`, `bc37052f` merged in); docs and one script fix, draft, NOT merged

- [ASSET_ENGINE_AUDIT.md](../ASSET_ENGINE_AUDIT.md): the capability inventory against main,
  LAI-ENV-01 to 03 reconciled (all on main through #116, no runtime consumer yet), the processing
  status (LAI-LAMBDA code on main through #71, nothing deployed, compression off), the lifecycle
  by asset kind, duplication findings and the production blockers.
- [ASSET_PERFORMANCE_BUDGETS.md](../ASSET_PERFORMANCE_BUDGETS.md): **proposed** per-asset and
  per-Area budgets. LAI 04 agreed them (with its changes) on 2026-12-04; the owner has not
  approved them. Not in effect.
- [ASSET_REALM_INVENTORY.md](../ASSET_REALM_INVENTORY.md): every realm's assets, a prioritized
  missing-asset list, recommended CC0 packs (most already on disk, not imported) and the
  licence blockers (`npc-pip-pirate`).
- Stale "not merged" statements corrected in ENVIRONMENT_ASSETS, ADR-074 and ADR-066 to 071,
  ASSET_LIBRARY and the pre-2026-11-29 history in IMPLEMENTATION_STATUS. `glb_baseline.py` fixed (it raised `TypeError` on main).
- Tests: `make docs-check` passed; `glb_baseline.py` ran on the ten creek GLBs; ruff clean.
  Nothing deployed, nothing published, no AWS.
- Final as a requirements handoff (owner's brief, 2026-12-04): section 9 of the audit lists
  R1 to R14 for the Asset Engine initiative. LAI 07 builds none of them and does not extend the
  audit further. Status entries moved from `IMPLEMENTATION_STATUS.md` to this file (Option A).
