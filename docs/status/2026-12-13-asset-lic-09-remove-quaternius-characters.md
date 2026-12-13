# ASSET-LIC-09: remove the Quaternius characters (OD-22, #395 A11 option B)

- **Status:** Development Complete (agent). Integration, Owner QA and Complete are the owner's.
- **Branch / worktree:** `feature/ASSET-LIC-09-remove-quaternius-characters`,
  `../lai-13-remove-quaternius`
- **Baseline:** `origin/main` `0fc9950b`
- **Owner decision:** OD-22 (2026-12-12 register, `owner-decisions-2026-12-12-four-engine.md`)

## What changed

- Removed `react/public/models/npc-harbor-master.gltf` and `npc-professor-ticktock.gltf` and their
  `ASSET_MANIFEST` entries. No scene used them since ASSET-LIC-04 (licence audit C1).
- New original rigged test fixture,
  `react/src/test/fixtures/models/rigged-test-character.gltf`, written by
  `scripts/generate-rigged-test-character.ts`: one skin, the 17 D21 semantic joints (T-pose;
  `RIGGED_TEST_CHARACTER_JOINT_MAP`), 2 skinned meshes, `Idle`, `Walk`, `Wave`, 1.95 m,
  untextured. Test-only: not in the manifest, never in `react/public`.
  `react/src/test/riggedTestCharacter.ts` loads it through a real `createAssetLoader`.
- `cloneAsset.test.ts`, `characterImports.test.ts` and the LAI-2106 case in
  `createLocationEngine.test.ts` now use that fixture. `characterImports.test.ts` covers every
  bundled skinned character plus the fixture, so a future rigged import is held to the contract.
- `thirdPerson.engine.test.ts` and `validatePlayer.test.ts` use `npc-quill` as the costume id.
- `licenceFallbackNpcs.test.ts` now asserts the models have no manifest entry and no file.
- `scripts/import-character-assets.ts`: `CHARACTERS` is empty; the pruning is kept.
- Regenerated `content/exported/` (assets 114 to 112), the golden vectors and the admin preview
  bundle (it differs from main only by the two removed manifest entries).
- Docs: ASSET_LICENCES (rows removed, removal recorded), ASSET_LICENSING_REPORT, ASSET_SOURCING,
  PLAYER_AVATAR_ASSETS (the Admin QA fixture is now the rigged test character),
  THREE_WORLD_ASSET_CONVENTIONS, bundled-asset-references. Historical reports and status files
  are left as they were.

## D21 conformance (manager follow-up, 2026-12-13)

- The fixture now conforms to the D21 skeleton standard (#411, section 2): exactly the 17
  required semantic joints, each once, T-pose, hips root, no joint scale, at most 4 weights,
  feet at y = 0, facing +Z, left at +X. `react/src/test/riggedTestCharacter.test.ts` checks it.
- It is the test model for #411's joint-map profiles, replacing the removed `npc-harbor-master`.
- Finding: three.js's `GLTFLoader` strips `.` from node names (`UpperArm.L` loads as
  `UpperArmL`), so the fixture uses `_L`/`_R`. A runtime joint map must name the loaded names.

## Deploy ordering (owner)

The content import never deletes, so Django keeps the two `ContentAsset` rows. A database seeded
before #413 still has Professor Orion's variant on `npc-professor-ticktock`. Run deploy step A9
(#395) before, or in the same window as, the first site build without these files.

## Not changed

- `game/src/camera/playerPresentation.test.ts` uses `'npc-harbor-master'` as a plain string
  (no file is loaded). `game/src` is LAI-11's; left for them.

## Tests

See the PR description for the exact commands and counts.
