# Character Skeleton and Animation Standard

- **Status:** Mandatory policy for new humanoid characters (owner decision OD-8, 2026-12-12, which
  answers D21). Sections marked **Proposed** are not implemented and need their own tickets.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-13
- **Related ADRs:** ADR-028, ADR-054, ADR-064, ADR-072 (Accepted)
- **Canonical sources:**
  - `docs/engineering/owner-decisions-2026-12-12-four-engine.md` (OD-7, OD-8; on the manager's branch
    `claude/happy-hopper-nfj7c3`, commit `75fe1209`, until it reaches `main`);
  - [`asset-standard.md`](asset-standard.md) section 7;
  - [`npc-standard.md`](npc-standard.md) section 8;
  - [`docs/PLAYER_AVATAR_ASSETS.md`](../PLAYER_AVATAR_ASSETS.md);
  - [`docs/THREE_WORLD_ASSET_CONVENTIONS.md`](../THREE_WORLD_ASSET_CONVENTIONS.md);
  - `react/src/features/island-map/three/assets/animationVocabulary.ts`;
  - `lai/apps/npcs/vocabulary.py`.

This standard says what a humanoid character's skeleton and clips must be, so that one set of
animations can serve every humanoid character, future characters such as Finn included. It
builds on contracts that already exist and changes none of them:
- the clip vocabulary (`ANIMATION_CLIP_NAMES`);
- the NPC runtime states and fallbacks (`ANIMATION_STATES`, `ANIMATION_FALLBACKS`, frozen by
  ADR-054);
- each NPC model variant's `animation_map`;
- the avatar model requirements.

Where it and a canonical source disagree, raise it with the owner; do not pick one silently.

**No ADR is needed for this document:** it adds rules for new files and no runtime contract. Any
of these would need an ADR, with its number reserved in the `main` registry first:
- a runtime retargeter;
- a change to `ANIMATION_STATES` or the clip vocabulary;
- making the compatibility check in section 6 blocking.

## 1. Scope and timing

- **Applies to:** every new humanoid character that a child sees. That means NPC Manager
  characters, player avatars and any humanoid placed in a scene, from the date of OD-8.
  - Finn is named by the owner as a future character. A technical specification is a draft in
    #422 (`docs/FINN_TECHNICAL_SPECIFICATION.md`, OD-26); Finn conforms to this standard.
  - The Firepeak and North Pole characters have no model files yet, so their files must conform
    when they arrive.
- **Existing characters are not converted before the first production release** unless that is
  needed for function (OD-8). Advanced retargeting and conversion of existing characters are
  post-release (v1.1).
  - **"Needed for function" means** a missing clip breaks a required interaction or leaves an
    NPC unusable; a fallback to idle counts as working (manager, 2026-12-12).
  - **Checked for the 15 Firepeak and North Pole NPCs and Professor Orion (2026-12-12): a `Talk`
    clip is not needed for function**, so no retargeting before release. Without `Talk`, talking
    plays Idle, every reaction still finishes, and every NPC publishes, is placed and answers
    `on_interact` (`lai/apps/npcs/tests/test_talk_clip_not_needed_for_function.py`,
    `react/src/features/npc-manager/animation/npcAnimator.missingTalk.test.ts`).
  - **One data defect, not an animation gap:** release validation refuses an `animation_map`
    that names a clip the model lacks, and that refusal blocks the whole release. It happens
    for any NPC whose model loses `Talk` after seeding. The North Pole, castle and (since #415,
    merge `ddc0bb5e`) Firepeak seeds limit the map to the model's clips when they run. The fix is to drop
    `talk` from the map (a Django Admin edit); no clip is needed. The client already ignores a map entry
    naming a missing clip.
- **Not covered:** non-humanoid characters, which follow section 7.

## 2. The skeleton

| Requirement | Rule |
|---|---|
| Rig | One humanoid skeleton per character, driving one `SkinnedMesh` (preferred) or a few that share it |
| Joints | 60 or fewer (mobile GPU uniform limits, as in `PLAYER_AVATAR_ASSETS.md`), with at most 4 weights per vertex |
| Required joints | The 17 semantic joints in section 2.1, each exactly once |
| Joint map | Every character records which of its joint names is each semantic joint (section 2.2). Joint names in the file are never renamed to fit the game |
| Rest pose | A T-pose or an A-pose, stated in the joint map. Arms within 45 degrees of horizontal |
| Units and axes | Metres, +Y up, facing +Z, origin between the feet, feet at y = 0 (`asset-standard.md` section 5). The armature's own scale is 1, with any import scale baked in |
| Joint transforms | No scale keys on joints, except a clip that deliberately squashes (record it). No non-uniform rest scale |
| Height | Recorded per character in metres. Player avatars are 1.2 to 1.5 m (`PLAYER_AVATAR_ASSETS.md`) |
| Extras | Fingers, eyes, jaw, twist joints, tails and accessories are optional. They must not replace a required joint |
| Attachment points | Head, back, both hands and both feet are found through the joint map, so cosmetics need no extra bones |

### 2.1 Semantic joints

These are the required joints. They follow the widely used humanoid naming (hips to toes)
recognised by common retargeting tools. They are the game's labels, not names a file must use.

| Group | Required (17) | Optional |
|---|---|---|
| Body | `hips` (the skeleton root), `spine`, `chest`, `neck`, `head` | `upperChest`, `jaw`, `leftEye`, `rightEye` |
| Arms | `leftUpperArm`, `leftLowerArm`, `leftHand`, `rightUpperArm`, `rightLowerArm`, `rightHand` | `leftShoulder`, `rightShoulder`, finger joints |
| Legs | `leftUpperLeg`, `leftLowerLeg`, `leftFoot`, `rightUpperLeg`, `rightLowerLeg`, `rightFoot` | `leftToes`, `rightToes` |

Left and right are the character's own.

### 2.2 The joint map

- A character's joint map has three parts: a profile name, its rest pose, and one entry per
  semantic joint giving the file's joint name.
- A rig from a known source can name a **profile** instead of listing every joint. A profile is
  one table in code with its own test.
  - The profile to define first is the Mixamo skeleton (`mixamorig:*`, as on `npc-pip-pirate`).
  - **The Quaternius character skeleton profile is untested and not to be defined yet.** Its
    only model, `npc-harbor-master`, was removed by #419 (OD-22, licence audit C1; merge `0dcc4d5b`). It is defined
    only once a Quaternius rig with CC0 evidence from before the licence change (D20) is in the
    project to test it with.
  - A new profile is added only with a test model.
  - **Conforming test rig (on `main` since #419, merge `0dcc4d5b`).** The original rigged test character,
    `react/src/test/fixtures/models/rigged-test-character.gltf`, has exactly the 17 required
    semantic joints in a T-pose, with its own joint names and a joint map
    (`RIGGED_TEST_CHARACTER_JOINT_MAP` in `react/src/test/riggedTestCharacter.ts`). It is
    test-only and never ships. The joint-map code, and the section 6 checks when they are built,
    test against it.
- **Joint names after loading.** three.js's `GLTFLoader` renames nodes as it loads them
  (`GLTFParser.createUniqueName`):
  - **Sanitising** (`PropertyBinding.sanitizeNodeName`): every whitespace character becomes `_`,
    then `[`, `]`, `.`, `:` and `/` are removed. So a file's `UpperArm.L` is `UpperArmL` at
    runtime, and `mixamorig:Hips` is `mixamorigHips`.
  - **De-duplication:** one name table covers node, mesh, light, camera and scene names. A second
    use of the same sanitised name becomes `name_1`, then `name_2`, and so on. A bone `Hips` next
    to a mesh `Hips` can load as `Hips_1`, and so can two bones that differ only by a removed
    character (`UpperArm.L` and `UpperArmL`).
  - **The original name is kept:** for a named node, GLTFLoader stores the file's own name in
    `object.userData.name`.

  A runtime joint map resolves a joint by `object.userData.name` (the file's own name), or else
  by the sanitised name. Every joint name must stay unique after sanitising, across all node,
  mesh, light, camera and scene names in the file, so that the loader never adds a `_N` suffix
  (check `rig_joint_name_collision`, section 6).
- **Where it is recorded (Proposed).** It belongs in the model version's metadata, next to the
  animation inspection (`metadata["animation_inspection"]`, ADR-064). Until that exists, it is
  recorded in the character's sourcing record and in `docs/ASSET_LICENCES.md`.

## 3. Clips

- **Names.** Clips use exact names from the vocabulary, case-sensitive and one clip per name:
  `Idle`, `Walk`, `Run`, `Jump`, `Fall`, `Land`, `Talk`, `Wave`, `Point`, `Celebrate`,
  `ReactHappy`, `ReactConcerned`, `Open`, `Close`, `Activate`.
  - A name outside the vocabulary warns (`unknown_clip`) and is not played by name.
  - An exporter's take name, such as `Armature|mixamo.com|Layer0`, warns (`generic_clip_name`)
    and is never suggested for a state.
- **Minimum sets for a new humanoid:**

| Character type | Required | Recommended |
|---|---|---|
| A talkable NPC | `Idle`, `Talk` | `Wave`, `Point`, `Celebrate`, `ReactHappy`, `ReactConcerned`, `Walk` |
| A walking NPC | add `Walk` | `Run` |
| A player avatar | `Idle`, `Walk`, `Jump` (`PLAYER_AVATAR_ASSETS.md`) | `Fall`, `Land`, `Run`, `Celebrate`, `Point`, `Wave` |

- **Loops.** `Idle`, `Walk`, `Run`, `Talk` and `Fall` loop seamlessly: the first and last poses
  match.
- **No root motion.** Clips play in place. The game strips horizontal hip travel anyway
  (`PLAYER_AVATAR_AND_CAMERA.md`), but a file must not rely on that.
- **Targets.** Every channel targets a joint of the character's own skeleton or a node of its own
  scene. There are no tracks for bones the model does not have.
- **Content.** No combat, weapon, fall-over or distress clips (`asset-standard.md` section 7).
  Gentle motion only.
- **Reduced motion.** A decorative clip may be skipped or simplified. `Talk` and `Idle` must read
  well at low amplitude.

## 4. Semantic role mapping

NPCs play **states**, and the model supplies **clips**. Both vocabularies are frozen as they are.
For a model that meets this standard, the default mapping is:

| State (`ANIMATION_STATES`) | Clip | Fallback if the clip is missing (`ANIMATION_FALLBACKS`) |
|---|---|---|
| `idle` | `Idle` | none (a model with no clips gets procedural motion) |
| `walk` | `Walk` | idle |
| `run` | `Run` | walk, idle |
| `talk` | `Talk` | idle |
| `wave` | `Wave` | talk, idle |
| `point` | `Point` | wave, talk, idle |
| `celebrate` | `Celebrate` | laugh, wave, jump, idle |
| `laugh` | `ReactHappy` | celebrate, talk, idle |
| `sad` | `ReactConcerned` | idle |
| `think` | none in the vocabulary today | idle |
| `jump`, `fall`, `land` | `Jump`, `Fall`, `Land` | per `ANIMATION_FALLBACKS` |

- Staff still record the mapping in `NpcModelVariant.animation_map`, through the variant form.
  The animation inspection's `suggest_mapping` suggests only exact or case-insensitive name
  matches. The table above is the mapping a conforming model should end up with.
- **`laugh` to `ReactHappy` and `sad` to `ReactConcerned` are not suggested automatically,**
  because the names differ. Staff set them by hand.
  - **Proposed:** teach `suggest_mapping` these two pairs, as advisory suggestions only.
- Player avatars play clips by name directly, with no state map.

## 5. Retargeting

Retargeting means putting clips made for one skeleton onto another. For example, Talk, Point and
Wave from a CC0 animation library could go onto a CC0 NPC model (D21).

- **Offline only in v1.0.** Retargeting is done in a DCC tool (Blender) as authored work,
  locally, in its own PR.
  - The clips are baked onto the target character's own skeleton and exported in its file.
  - The game does no runtime retargeting. A runtime retargeter is post-release work and needs an
    ADR.
- **Inputs must be licensed under OD-7.** The animation source needs the same evidence as any
  third-party asset: source URL, name and creator, archived licence evidence, date obtained and
  licence id.
  - A Quaternius library also needs proof it was CC0 when taken (D20).
  - Mixamo motion may be used inside the game. Its raw files are not redistributed, and the
    account it was made under is recorded.
- **Both skeletons resolve the required semantic joints (section 2.1).** A clip that animates an
  optional joint the target lacks loses only that joint's motion.
- **Checks after a retarget, by a person, recorded in the PR:**
  - the feet do not slide or sink in `Idle`, `Talk` or `Walk`;
  - the hands do not pass through the body;
  - the loop is seamless;
  - the height and proportions look right beside the existing characters;
  - reduced motion reads well.
- **Record for each retargeted clip,** in the model's provenance (`modifications`): the source
  library and clip, its licence, the tool and version, the rest pose used, and who checked it.

## 6. Compatibility validation (Proposed)

Implemented in part by D-H3 (`lai/apps/assets/rig_validation.py`; codes and severities in
`docs/processing/GLB_VALIDATION.md` section 8). The convention checks below report only until
the owner decides otherwise (like OD-1's advisory budgets). Two differences from this table:
`clip_target_missing` (a track for a node that does not exist) is a blocking error, because the
file is invalid glTF; and the checks run for every `character`, since no asset is marked humanoid
yet. `rig_missing` covers the skin and `rig_joint_count` the joint count; more than 4 weights per
vertex is `rig_too_many_influences`. `rig_height` is not automated (manual review).

When a model version is uploaded for an asset whose kind is `character` and that is marked
humanoid, the existing model validation and the animation inspector (`asset.analyze_animation`,
ADR-064) would also report:

| Check | Code (proposed) |
|---|---|
| A skin is present, with 60 joints or fewer and at most 4 weights per vertex | `rig_missing`, `rig_joint_count` |
| Every required semantic joint resolves through the joint map or profile | `rig_joint_unmapped` |
| Every joint name stays unique after sanitising, across all node, mesh, light, camera and scene names, so the loader adds no `_N` suffix (section 2.2) | `rig_joint_name_collision` |
| Every clip channel targets a node in the model | `clip_target_missing` |
| Loops start and end on the same pose, within a tolerance | `clip_loop_seam` |
| No horizontal hip travel over a set distance | `clip_root_motion` |
| The minimum set for the character's type (section 3) is present | `clip_minimum_missing` |
| The rest height is within the declared range | `rig_height` |

What exists today and stays as it is:
- `unknown_clip`, `generic_clip_name`, duplicate-clip refusal and `missing_clip` for declared
  clips;
- the advisory budgets (OD-1).

## 7. Non-humanoid exceptions

These characters are outside the humanoid skeleton rule. They still use the clip vocabulary and
the state mapping, and any state they cannot perform falls back through `ANIMATION_FALLBACKS`.

| Kind | Examples in the project | Rule |
|---|---|---|
| Generated, keyframe-only characters (TRS tracks, no skeleton) | `npc-pip`, `npc-quill`, `npc-buzz`, `companion-chatty` | Allowed (`THREE_WORLD_ASSET_CONVENTIONS.md`). Clips are named from the vocabulary. No joint map |
| Creatures with their own rigs | Ember (dragon), Snowball (reindeer calf), Snappy (crocodile), Buzz (bee) | A creature skeleton with its own joint map profile when it has one. Humanoid clips are never retargeted onto it. States without a natural motion fall back (Snowball's `talk` falls back to idle by design) |
| Props that animate | Chests, doors, levers | Not characters: `Open`, `Close`, `Activate` only |

A new non-humanoid character states which exception it uses in its sourcing record.

## 8. Existing characters (not converted before release unless needed for function)

| Character | Rig today | Conforms? | Before the first release |
|---|---|---|---|
| `npc-harbor-master`, `npc-professor-ticktock` (Quaternius) | Humanoid skeleton, `Idle`, `Walk`, `Wave` | Skeleton yes; no `Talk` | Removed by #419 (OD-22, licence audit C1; merge `0dcc4d5b`). No work |
| `npc-pip-pirate` | Mixamo skeleton | Skeleton yes; no `Talk` | Quarantined (licence). No work |
| `npc-pip`, `npc-quill`, `npc-buzz`, `companion-chatty` | Generated, keyframe-only | Exception (section 7) | None |
| Firepeak (5) and North Pole (9) characters, Professor Orion, the 6 player avatars | No files yet | Must conform when sourced | Sourced to this standard, with OD-7 evidence |
| Finn | Technical specification drafted (#422) | Must conform | Not scheduled (not a first-release requirement, OD-26) |

## 9. Checklist for a new humanoid character

- [ ] OD-7 licence evidence recorded for the model and for every animation source.
- [ ] One skin, 60 joints or fewer, all 17 required semantic joints resolved (profile or joint
      map), and the rest pose stated.
- [ ] Metres, +Y up, facing +Z, feet at y = 0, armature scale 1, height recorded.
- [ ] Clips named from the vocabulary, the minimum set for its type present, loops seamless, in
      place, no combat.
- [ ] `animation_map` set to the section 4 mapping (NPCs).
- [ ] Any retargeting recorded (section 5) and checked by a person.
- [ ] Advisory budgets checked (OD-1): about 15,000 triangles and 2 MB for a character.
