## OD-8 (D21): shared humanoid skeleton and animation standard (2026-12-12, `docs/OD-8-character-animation-standard`)

**Status: Development Complete (a standard, docs only). Not owner acceptance.**

- Owner decision OD-8 of 2026-12-12, assigned to LAI 13. Baseline `main` `59c022bd`.
- **New:** `docs/adventures/character-animation-standard.md`. It covers:
  - the skeleton requirements: 17 required semantic joints, a joint map or profile per character, the rest pose, units and 60 joints or fewer;
  - clip naming and the minimum sets for talkable NPCs, walking NPCs and avatars;
  - semantic role mapping: the frozen `ANIMATION_STATES` to the clip vocabulary, with fallbacks;
  - retargeting: offline only in v1.0, OD-7 evidence for animation sources, checks by a person, recorded provenance;
  - compatibility validation (Proposed, advisory);
  - non-humanoid exceptions (generated keyframe characters, creatures, props);
  - the existing characters, which are not converted before release unless needed for function, and Finn.
- **Pointers added:** `docs/adventures/README.md`, `asset-standard.md` §7, `npc-standard.md` §8 and `docs/PLAYER_AVATAR_ASSETS.md`.
- **No ADR.** No runtime contract changes: `ANIMATION_STATES`, `ANIMATION_FALLBACKS`, the clip vocabulary and `animation_map` are unchanged. A runtime retargeter, a vocabulary change or a blocking validator would each need an ADR, with the number reserved first.
- **"Needed for function" check (manager's definition, 2026-12-12):**
  - A `Talk` clip is **not** needed for the 15 Firepeak and North Pole NPCs or Orion, so retargeting waits until after release.
  - New targeted tests: `lai/apps/npcs/tests/test_talk_clip_not_needed_for_function.py` (6 passed) and `react/src/features/npc-manager/animation/npcAnimator.missingTalk.test.ts` (with the existing animator tests, 33 passed). `tsc -b`: 0 errors.
  - **Data defect found, documented, not fixed:** release validation refuses an `animation_map` naming a missing clip and blocks the whole release. Today that hits the Firepeak NPCs whenever their model lacks `Talk`, because `seed_npc_firepeak` doesn't limit the map; it also hits any NPC whose model loses `Talk` after seeding. The fix is to drop `talk` from the map. Proposed follow-up: the Firepeak seed limits its map like the others.
- Finn's technical specification is a draft in #422 (OD-26).
- **2026-12-13 (manager follow-up):** the Quaternius profile no longer names `npc-harbor-master`
  (removed by #419, OD-22). It stays undefined until a CC0-verified Quaternius rig exists. The
  conforming test rig is the original rigged test character on #419 (17 semantic joints, T-pose,
  its own joint map). Added the runtime joint-name sanitising rule (`UpperArm.L` loads as
  `UpperArmL`), checked against the installed three.js.
- **Proposed follow-ups**, each its own ticket: joint-map profiles in code (Mixamo first; Quaternius only with a CC0-verified rig) with tests, using the #419 test rig; the advisory compatibility checks in §6; `suggest_mapping` learning laugh to ReactHappy and sad to ReactConcerned.
- The D21 answer is recorded in `docs/ASSET_OWNER_DECISIONS.md` on PR #407.
- Checks: `make docs-check` and prettier. Docs only, so no tests apply.
- **2026-12-13 (LAI-11 review of `ed1ff170`):** section 2.2 now also covers the loader's
  de-duplication. `GLTFParser.createUniqueName` keeps one name table for node, mesh, light, camera
  and scene names, and adds `_1`, `_2` and so on to a repeated sanitised name. The file's own name
  is kept in `object.userData.name`. A runtime joint map resolves by `userData.name`, or else by
  the sanitised name. Joint names must stay unique after sanitising. The new proposed check
  `rig_joint_name_collision` is added to section 6. Checked against three r0.185.1's
  `GLTFLoader.js` (lines 3703-3713, 4292, 4358-4363) and `PropertyBinding.js` (line 187). #419
  merged (`0dcc4d5b`), so the conforming test rig is on `main`, and `main` `a35f2d60` is merged
  into this branch.
