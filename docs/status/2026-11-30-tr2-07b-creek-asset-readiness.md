## LAI-07 TR2-07: Crocodile Creek asset readiness, second batch (#137, Trello #293; 2026-11-30, `feature/TR2-07b-creek-readiness`, `main` `d17b530f`)

Status: Development, merged to `main` in #223 (`b3e178f9`, 2026-12-04, with #178), NOT owner accepted. Everything is published in local development
only. No shared storage write, no shared sound release, no AWS call.

- **Readiness record:** `docs/TREASURE_RUSH_2_CREEK_ASSET_READINESS.md`. It covers every required model and
  sound through the eight stages (identified to owner accepted), the LAI 01 runtime handoff, the
  visual and performance audit, the Snappy recommendation, the model and listening checklists, and
  the exact steps for authorized shared publication.
- **Refits (agreed with LAI 01):**
  - `tr2-stepping-stone` now fills the 1.2 x 0.3 x 1.2 m stone box exactly. The engine fits platform models uniformly, so the old file would have drawn at 0.70 x 0.60 m.
  - `tr2-pattern-pad` is now 1.0 m, the width of its placement.
- **New models (CC0, P1, same owner approval):** `tr2-bouncing-coconut` (Kenney Food Kit 2.0), `tr2-checkpoint-flag` (Quaternius) and `tr2-lily-raft` (Kenney, fitted to the raft box).
- **Asset prep (`gltf_prep`):**
  - `fit_box`: a per-axis fit with corrected normals.
  - A positive non-uniform node scale is baked instead of refused.
- **Importer:** a changed prepared size becomes a new version beside the published one.
- **Sound pack:** `apps/assets/sound_packs.py` and `manage.py import_sound_pack` hold all 23 creek files, SHA-256 pinned:
  - the 12 P0 cues from #163;
  - `sfx.chest.open`, `sfx.quest.complete` and `ambient.treasure_rush.jungle` (#252);
  - 8 new P1 cue ids, added to `treasure_rush_cues.py` as optional.
- **Local evidence:**
  - Eight models: published, no validation warnings, about 9,100 scene triangles in all, 442 KB.
  - 23 sounds: published.
  - `seed_treasure_rush_sound` created 23 cues; a local sound release has 0 problems; the creek manifest lists 23 sounds.
- **Licences:**
  - Every file is recorded in `docs/ASSET_LICENCES.md`; the intake checklist has new section 3.6 and new rows in 4.3.
  - No CC0 crocodile exists (all found are CC-BY), so Snappy is an owner decision: commission recommended, stand-in meanwhile.
- **Tests:** see the PR. These suites ran on PostgreSQL 18:
  - `lai/apps/assets` and `lai/apps/audio`;
  - the targeted `test_gltf_prep`, `test_model_packs` and `test_sound_packs`.
- **Not done, by dependency:**
  - Runtime ids in the creek scene (LAI 01, increment 4, after this merges).
  - Views for breakables, rollers and ability pickups (LAI 01 / LAI 04).
  - The waterfall mesh (needs #276).
  - Snappy.
  - 13 of #252's cove cues.
  - Shared publication and the listening pass (owner).
- **Update, 2026-12-01 (second LAI 07 assignment):**
  - **Readiness record:** rebuilt on nine stages, from "declaration exists" to "visually verified in gameplay". It is reconciled against the open Creek PRs #164 to #196: which ids a scene names, what is drawn as a primitive, and which cue plays where.
  - **`tr2-cove-sounds`:** 10 CC0 files, 33 sounds in all. They are learning correct, retry and complete; treasure reveal, key found, reward collected and bridge open; and ocean, cave and wind ambience. That is 13 of #252's 16 required cues; only music is left. Locally there are 33 cues, and local sound release 2 has 0 problems.
  - **Two models, at LAI 01's request:** `tr2-nest-gem` and `tr2-ravine-rock` (a 3 m wall segment). Both are CC0 and published locally. The rock is above the provisional per-placement triangle budget when repeated (section 5).
  - **Agreed with LAI 01:**
    - one bell note per bell;
    - the doubloon model replaces the built coin once published;
    - cue mappings for crates, logs and power-ups after #181;
    - the gate curtain and number post stay stand-ins.
  - **Agreed with LAI 04:** an opt-in `modelId` for the breakable and roller views after #185 (sequenced by LAI 05).
  - **Tests:**
    - `lai/apps/assets` and `lai/apps/audio` on PostgreSQL 18: 1,557 passed;
    - after the model additions, `test_model_packs` 49 passed, and `test_sound_packs` with `test_gltf_prep` passed.
