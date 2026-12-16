# QA-STAB-01: Asset Engine validation on main (LAI-14, 2026-12-16)

Status: **Development Complete (docs only). Asset Engine: ready with caveats.** Not owner-accepted.
Coordination card: QA-STAB-01 (https://trello.com/c/bwI55pUN).

**Setup**
- Baseline: `main` `5d1653fa`.
- Branch: `qa-stab/lai14-asset-engine`.
- Worktree: `lai-14-asset-management`.
- Database: `lai_lai14` only.
- Nothing was imported, published, uploaded or deployed. No AWS and no network were used. No
  binary was added.

**What this delivers**
- This status file.
- [docs/assets/humanoid-npc-pipeline-review.md](../assets/humanoid-npc-pipeline-review.md): the
  humanoid NPC pipeline review. It feeds the Finn rebuild (section 8).
- One correction to `docs/ASSET_LICENCES.md`: the generated model count is 122, not 112. It
  missed ASSET-LIC-07's 10 vegetation stand-ins.

## 1. Asset validation on `5d1653fa`

**Manifest integrity**
- 122 `ASSET_MANIFEST` entries; every URL resolves to a file.
- 127 model files ship in `react/public/models/`:
  - 122 generated `.gltf` files, all stamped `learning-adventure-island world-asset-pipeline`;
  - 5 third-party `.glb` files (Kenney and KayKit, CC0).
- 5 generated files are on disk but referenced by no manifest URL: `rock`, `foliage-tree`,
  `foliage-tree-lod1`, `ground-tile-stone`, `ceiling-tile`. The manifest documents them as
  one-line revert paths for the Kenney and KayKit swaps. They are a few KB of dead weight, not a
  defect.

**Reproducibility**
- The generator was re-run into a scratch directory, never `public/`.
- All 122 files match the committed ones as JSON. The only byte differences are Prettier
  formatting.

**Integrity**
- All 5 third-party GLBs match the SHA-256 pinned in `docs/assets/licence-evidence/README.md`.

**Fallbacks**
- The missing-asset placeholder, the licence-fallback NPCs, preload, the resolver, pickup looks
  and the cross-realm tests all pass (section 4).

**Budgets** (`lai/apps/assets/budgets.py` counters, advisory under OD-1)
- The largest shipped file is 35.6 KB (`kaykit-floor-wood-large-dark`).
- The most triangles in one file is 400 (`round-window`).
- All shipped models together are 859,292 bytes and 6,045 triangles, against per-file budgets of
  2 MiB and 10,000 or 15,000 triangles. No shipped model breaches.
- The only breach is the quarantined, unshipped `npc-pip-pirate`: 3.3 MB, 73,642 triangles and
  65 joints. It is on the allowlist.
- Library (Django) models are budget-checked at upload. The creek models were measured earlier
  at 9 to 91 KB and 52 to 1,670 triangles.
- Not measured here:
  - per-realm scene totals, with instancing, on the LOW tier;
  - tablet frame rate.
  Both are LAI-2302 and OD-1 device testing.

## 2. Licensing

`manage.py asset_licence_audit --declared --release-evidence --as-of 2026-12-16`:
- 64 declared entries; 52 have complete OD-7 evidence.
- 12 are flagged, and **every one is quarantined**:
  - the 10 Quaternius nature models;
  - `feather`, which is CC-BY-4.0;
  - `npc-pip-pirate`.
- No flagged asset is unquarantined. `not_permitted`, `attribution`, `unconfirmed` and
  `no_licence_id` are all 0.

**Bundled files**
- The 5 GLBs are CC0, with archived evidence and pinned hashes.
- The 2 fonts are OFL-1.1.
- The 122 generated files and `favicon.svg` are original.
- **No unknown or incompatible licence ships. Nothing licence-related blocks the release.**

**Caveat (not blocking today)**
- For models and audio, licence and OD-7 evidence are **report-only at publish**. Only
  quarantined ids, and environmental images, are refused.
- This is safe while nothing is in shared storage (D10 held).
- It becomes a risk at the first shared publication of a third-party model. See owner decision
  D-H1 in the humanoid review.

## 3. Cross-realm checks

- The shared-asset and navigation-metadata tests pass on `5d1653fa`. The `game/src/navigation`
  suite and `react/src/test/crossRealm` are among the runs in section 4.
- A per-realm split of bundled assets by source reference was not useful, because regions
  reference assets through kit helpers. The budget verdict does not depend on it: even all 122
  generated files together are 6,045 triangles.

## 4. Tests (targeted, by path, at `5d1653fa`)

**pytest on PostgreSQL, `POSTGRES_DB=lai_lai14`: 361 passed, 0 failed.** Files:
- `apps/assets/tests/`:
  - `test_model_budgets`, `test_quarantine_invariants`, `test_feather_quarantine`;
  - `test_asset_licence_gate`, `test_font_licences`, `test_pack_licence_evidence`;
  - `test_release_evidence`, `test_source_page_captures`, `test_navigation_metadata`;
  - `test_model_packs`, `test_sound_packs`, `test_gameplay_prop_packs`.
- `apps/catalog/tests/test_bundled_asset_parity`.
- `apps/regions/tests/`: `test_scene_asset_registry`, `test_crocodile_creek_assets`,
  `test_north_pole_assets`.

**vitest with `--maxWorkers=2`: 36 files, 514 passed, 0 failed.** Files:
- `react/src/features/island-map/three/assets/` (every file);
- in `three/runtime/`: `missingModelPlaceholders.engine`, `licenceFallbackNpcs`,
  `navigationGraphValidation`, `validateLocationManifest`, `locationScenePreload.engine`;
- `region-play/pickupLook`, `region-play/regionManifest`;
- `api/assets/djangoAssetResolver`;
- `react/src/test/crossRealm/`, `riggedTestCharacter`;
- `game/src/assetUrls`, `game/src/navigation/`.

**Deferred** to merge or release readiness: Playwright, WebGL and browser checks, full suites,
lint and build. They were not run.

## 5. Asset cards

| Card | List | Release-critical? | Why |
|---|---|---|---|
| z61Oe83W Asset Library (subproject) | Complete | No | Core is merged and locally accepted. What remains is AM-16 and AM-11 |
| BgiQDaKv AM-16 deployed asset delivery | Blocked | **Yes, for any deployed release**; no for local QA | No deployed upload, publish, signed delivery or child-isolation evidence exists. Blocked on LAI-1002 and LAI-1004 |
| dXwiNvVq Treasure Rush audio (16 cues) | Blocked | **Yes, for Treasure Rush audio acceptance** (playthrough section D); no as a functional defect | On `5d1653fa`, 13 of 16 are sourced CC0 and local-only. The 3 music tracks are still unsourced (D1). Nothing is in shared storage (D10). The game is silent-safe |
| Yc6tlxqO feather renders as a key | Owner QA (not moved) | No | The fix is on `main` and its test passes. The CC-BY feather stays quarantined, with the primitive stand-in shown. Only owner visual QA remains |
| BdoYPEQq TR2-07 asset, audio, environment | In Development | Partly | Shares #252's music and D10. Snappy is a stand-in, pending a commission |
| qK4N7L6e LAI-ENV-00 environment | In Development | No | Discretionary expansion, deferred by ENG-V1-00. Terrain blending and art direction are open |

## 6. Owner decisions and deploy steps

**Decisions**
- D1: Treasure Rush music, a commission or CC0 picks.
- D10: shared publication, step by step, or hold until AM-16.
- D-H1: refuse publish of models without OD-7 evidence.
- D-H2: Finn's model source (OD-26 C6).
- D-H3: accept skin validation (character standard section 6).

**Deploy steps for assets.** None are needed for the current `main`. Bundled models and fonts ship
with the web build. Library assets need D10 first. After that, per
`docs/platform/DJANGO_EC2_DEPLOYMENT.md` A8 and the DEPLOY-CHECKLIST-ASSETS runbook (#395), the
owner runs:
1. `asset_licence_audit --declared --release-evidence --as-of <date>`, and records it;
2. the pack import with shared storage;
3. publish;
4. `seed_treasure_rush_sound`;
5. a sound release;
6. an NPC release.
