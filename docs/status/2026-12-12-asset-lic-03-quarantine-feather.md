## ASSET-LIC-03: quarantine the CC-BY `feather` (2026-12-12, `feature/ASSET-LIC-03-quarantine-feather`)

**Status: Development Complete. Draft, not merged. Whether it ships is the owner's decision.** Not owner acceptance.

- Requested by the manager on 2026-12-12, from the OD-9 licence audit (#407, section 6). Baseline `main` `59c022bd`.
- **Change:** `feather` is added to `lai/apps/assets/licences.QUARANTINED`, with its reason. Nothing is deleted. The pack declaration, the ledger row and any imported but unpublished version all stay.
- **Effect:**
  - `publish_version` refuses every version with `provenance_required`. That covers the Admin, commands and pack imports, including `import_treasure_rush_environment --category feather --publish --licence-confirmed`, which could publish it before this change.
  - Because nothing can publish, the asset never gets a default version, so the region catalog's `deliverable` stays false.
- **What children see: nothing changes.** The feather has never been published, so the Pirate's Leap Parrot Feather pickup (`cove-leap-feather`) already draws the procedural feather (`regionPlayScene` `FEATHER_NAME`, `pickupLook`). It keeps doing so, and its id, pickup key and reward are unchanged.
  - **Caveat:** an environment where a feather version was *already* published would keep showing it, because quarantine blocks new publishes and does not retract old ones. The ledger records it as never published, but deployed environments were not checked (OD-9 escalation).
- **Tests**, with `POSTGRES_DB=lai_lai13`:
  - new `apps/assets/tests/test_feather_quarantine.py`: quarantined; the declared row reports `quarantined`; no publish even with confirmed provenance; never deliverable; a CC0 model still publishes;
  - updated `test_gameplay_prop_packs.py`: a confirmed import now imports and refuses to publish;
  - updated `test_asset_licence_gate.py`: the declared-inventory expectations;
  - the new and updated files plus `test_pip_pirate_quarantine.py`, `test_pirates_leap.py` and `test_environment_catalog.py`: 85 passed;
  - client, unchanged code on `main`: `pickups.engine.test.ts` and `pickupLook.test.ts`, 14 passed.
- **Docs:** `ASSET_LICENCES.md` (feather row) and `ASSET_LICENSING_REPORT.md` section 5.
- **To lift it:** a reviewed change removes the entry, after a CC0 replacement or an owner decision under ADR-028.
- Deferred to merge readiness: full lint, the full suites.
