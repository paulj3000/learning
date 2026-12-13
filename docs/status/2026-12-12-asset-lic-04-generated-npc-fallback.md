## ASSET-LIC-04: generated stand-ins for the Quaternius NPCs (2026-12-12, `feature/ASSET-LIC-04-generated-npc-fallback`)

**Status: Development Complete. Draft, not merged; the owner decides.** Not owner acceptance.

- Requested by the manager on 2026-12-12, from licence audit C1 (#407): `npc-harbor-master` and `npc-professor-ticktock` (Quaternius Ultimate Modular Men) have no archived CC0 evidence and were retrieved after the QAL change. Baseline `main` `59c022bd`.
- **Change: references only. Nothing is deleted.**
  - Clockwork Harbor: the Harbor Master wears `npc-pip` and Professor Ticktock wears `npc-quill`, so they still look different from each other.
  - Storykeeper Castle: Professor Orion wears `npc-pip` in both the client manifest and `orion_content.MODEL_ASSET_ID`. Not Quill, because Keeper Quill stands in the same castle.
  - Orion's animation map is unchanged (Idle and Wave; Pip has both).
  - The scene asset index, the content export and the golden digest are regenerated.
  - The Quaternius manifest entries and files are kept, so restoring them is a reference change.
- **New guard:** `react/src/features/island-map/three/runtime/licenceFallbackNpcs.test.ts`. No shipped scene uses the withheld models; Clockwork Harbor wears two distinct generated characters; the withheld entries are kept.
- **Not covered here** (each is the owner's or staff's decision):
  - the files are still in `react/public/models/`, so the site still serves them by URL;
  - `seed_npc_orion` is create-only, so an environment already seeded keeps Orion's variant on `npc-professor-ticktock` until staff change the variant's model in Django Admin and publish a release.
- **Tests:**
  - Client, vitest: `island-map`, `npc`, `npc-manager`, `content-export`, `adventures` and `region-play` give 380 files and 4,420 tests passed (after the export refresh). That includes the Clockwork Harbor and Storykeeper Castle parity tests, `castleSupportingNpcs` and the NPC Manager acceptance test.
  - `tsc -b`: 0 errors. `npm run golden:check`: clean after regeneration (digest only).
  - Django, `POSTGRES_DB=lai_lai13`: `apps/npcs` and `apps/catalog` give 804 passed and 1 failed. The failure was a negative fixture that relied on Orion's model lacking `Talk`; it now uses `Walk`. Re-run with the Orion seed tests: 52 passed.
- Deferred to merge readiness: full lint, the full suites, browser and visual checks.
