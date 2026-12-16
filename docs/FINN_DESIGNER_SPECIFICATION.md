# Finn: 3D Character Specification for the Designer

- **Status:** Proposed, for owner review. Nothing purchased or commissioned.
- **Audience:** an external 3D artist (modelling, rigging, animation, export).
- **Intended budget:** USD 250 (owner's figure). Nothing is bought, commissioned or contracted
  without the project owner's written approval. No agent purchases or commissions anything
  (`docs/FINN_TECHNICAL_SPECIFICATION.md` R6).
- **Basis:** main `5d1653fa`. Every rule below cites the repository file it comes from. Where the
  repository has no value, the text says **owner to agree** and gives a clearly marked proposal.
- **Creative design is not decided here.** Finn's species, look, personality and story role are
  the owner's choices C1 to C7 (`docs/FINN_TECHNICAL_SPECIFICATION.md`, "Owner Choices"). This
  document assumes the recommended options: **C1 humanoid**, **C2 role A (a talkable NPC)**,
  **C6 commissioned original**. If the owner chooses otherwise, the sections marked *Role C* or
  *Creature* apply instead.

## 1. Purpose

Finn must drop into the game's existing pipeline with **no custom code**: the file is uploaded to
the Asset Library, checked automatically, and played by the shared NPC animator. The same rules
apply to every future humanoid character, so a file that meets this document can share
animations with other conforming characters
(`docs/adventures/character-animation-standard.md`, the "D21" standard, OD-8).

## 2. Deliverables

| # | File | Notes |
|---|---|---|
| 1 | `npc-finn.glb` | glTF 2.0 binary, one file, self-contained: mesh, skin, every animation clip and every texture embedded. No external files or URLs (`docs/adventures/asset-standard.md` section 5) |
| 2 | Editable source, for example `finn.blend` | The rigged, animated master scene, with every action named as in section 5 |
| 3 | Source textures | Full-resolution layered or flat PNG/JPEG (and any texture-painting project files) |
| 4 | Joint map | A short table: for each of the 17 semantic joints (section 4.2), the exact joint name in the file; plus the rest pose (T-pose or A-pose) and Finn's height in metres (D21 section 2.2) |
| 5 | Provenance statement | Section 9: who made it, when, tools used, and a statement that no third-party or AI-generated material is included (or the evidence for any that is) |
| 6 | Turnaround renders | Front, side, back and three-quarter views, plus a short video or GIF of each clip, for review |

A self-contained `.gltf` (every buffer and image as an embedded `data:` URI) is also accepted, but
GLB is preferred (`docs/PLAYER_AVATAR_ASSETS.md`, "Model requirements"). FBX, `.blend`, archives
and compressed models are **not** accepted for upload (`asset-standard.md` section 5); the
`.blend` is a source deliverable only.

## 3. Scale, orientation and origin

| Rule | Value | Source |
|---|---|---|
| Units | 1 unit = 1 metre | `asset-standard.md` section 5 |
| Up axis | +Y up (the glTF default; Blender's "+Y Up" export option) | same |
| Facing | Finn faces **+Z** (glTF forward) | D21 section 2 |
| Origin | On the ground, centred between the feet | D21 section 2; `asset-standard.md` section 5 ("ground-pivoted") |
| Feet | Soles at y = 0 in the rest pose | D21 section 2 |
| Armature scale | 1, with any import scale applied (baked) | D21 section 2 |
| Transforms | Apply all object transforms before export; no non-uniform rest scale on any joint | D21 section 2 |
| Height | **Owner choice (C7)**, roughly 1.0 to 1.9 m so Finn reads beside the existing NPCs; record the final height | `FINN_TECHNICAL_SPECIFICATION.md` R2 |

The automatic checks warn if the model is more than 100 m or less than 0.02 m across
(centimetre export), if its lowest point is not at y = 0, if its footprint is not centred on the
origin (tolerance 0.05 m or 10% of the size), or if it is more than 1.5 times deeper than it is
tall (lying down) (`lai/apps/assets/validation.py`, `_check_conventions`).

## 4. Skeletal rig

### 4.1 General

| Rule | Value | Source |
|---|---|---|
| Skeleton | One humanoid skeleton, driving one skinned mesh (preferred) or a few skinned meshes sharing it | D21 section 2 |
| Joint count | 60 or fewer (mobile GPU limit) | D21 section 2; `PLAYER_AVATAR_ASSETS.md` |
| Influences | At most 4 joint weights per vertex | D21 section 2 |
| Weights | Normalised: each vertex's weights sum to 1. Every skinned vertex has weights | D21 section 6; D-H3 `skin_weights_not_normalized` |
| Rest pose | T-pose or A-pose, arms within 45 degrees of horizontal; state which in the joint map | D21 section 2 |
| Root | `hips` is the skeleton root | D21 section 2.1 |
| Joint scale | No scale keys on joints (unless a clip deliberately squashes, which must be stated) | D21 section 2 |
| Extras | Fingers, eyes, jaw, twist joints and accessory joints are optional, within the 60-joint limit. They must never replace a required joint | D21 section 2 |
| Morph targets | Not required. Use skeletal animation; add shape keys only if the owner asks (for example a mouth shape for `Talk`) | Proposal; the pipeline is skeleton-based (D21) |

### 4.2 The 17 required semantic joints

Each must exist **exactly once**. Left and right are Finn's own. The recommended names are those
of the project's conforming test rig (`react/src/test/riggedTestCharacter.ts`,
`RIGGED_TEST_CHARACTER_JOINT_MAP`; file `react/src/test/fixtures/models/rigged-test-character.gltf`),
which the automatic check (`d21-test-rig` profile in `lai/apps/assets/rig_validation.py`) recognises
without a custom map.

| Semantic joint | Recommended name | Semantic joint | Recommended name |
|---|---|---|---|
| hips | `Hips` | leftUpperLeg | `UpperLeg_L` |
| spine | `Spine` | leftLowerLeg | `LowerLeg_L` |
| chest | `Chest` | leftFoot | `Foot_L` |
| neck | `Neck` | rightUpperLeg | `UpperLeg_R` |
| head | `Head` | rightLowerLeg | `LowerLeg_R` |
| leftUpperArm | `UpperArm_L` | rightFoot | `Foot_R` |
| leftLowerArm | `LowerArm_L` | | |
| leftHand | `Hand_L` | | |
| rightUpperArm | `UpperArm_R` | | |
| rightLowerArm | `LowerArm_R` | | |
| rightHand | `Hand_R` | | |

A Mixamo-style skeleton (`mixamorig:Hips` and so on) is also a recognised profile (D21 section
2.2), but its motion files carry their own terms; see section 9.

### 4.3 Joint naming rules

- Use letters, digits and underscores only. The game's loader removes `.`, `:`, `/`, `[` and `]`
  and turns spaces into `_`, so `UpperArm.L` would load as `UpperArmL` (D21 section 2.2).
- Every name (joints, meshes, the scene, any node) must be **unique after that clean-up**. A
  clash makes the loader add `_1` and breaks the joint map. Do not name a mesh `Hips`.
- Attachment points (head, back, both hands, both feet) are found through the joint map, so no
  extra attachment bones are needed (D21 section 2).

## 5. Animation clips

### 5.1 Names

Clip names are **exact and case-sensitive**, one clip per name, chosen only from this vocabulary
(`lai/apps/assets/validation.py` `CLIP_VOCABULARY`;
`react/src/features/island-map/three/assets/animationVocabulary.ts`):

`Idle`, `Walk`, `Run`, `Jump`, `Fall`, `Land`, `Talk`, `Wave`, `Point`, `Celebrate`,
`ReactHappy`, `ReactConcerned`, `Open`, `Close`, `Activate`

- Any other name warns (`unknown_clip`) and the game will not play it.
- Exporter default names such as `Armature|mixamo.com|Layer0`, `ArmatureAction`, `Action.001`
  or `Take 001` warn (`generic_clip_name`). Rename every Blender action before export.
- Two clips with the same name are refused (`duplicate_clip`). Names are at most 64 characters.

### 5.2 Required and recommended set (role A, talkable NPC)

| Clip | Status | Loops? | Description (gentle motion only) |
|---|---|---|---|
| `Idle` | **Required** | Loop | Calm breathing and weight shift; reads well at low amplitude |
| `Talk` | **Required** | Loop | Speaking gestures; must read well at low amplitude (reduced motion) |
| `Wave` | Recommended | One-shot | Friendly greeting |
| `Point` | Recommended | One-shot | Points ahead, toward a goal |
| `Celebrate` | Recommended | One-shot | Happy, gentle cheer (no jumping off the ground needed) |
| `ReactHappy` | Recommended | One-shot | Pleased reaction (used for the `laugh` state) |
| `ReactConcerned` | Recommended | One-shot | Mild, kind concern (used for `sad`); never distress |
| `Walk` | Recommended (required if Finn walks around) | Loop | In-place walk cycle |
| `Run` | Optional, for a walking NPC | Loop | In-place run cycle |

Source: D21 section 3; `FINN_TECHNICAL_SPECIFICATION.md` R3. *Role C (player avatar)* would
instead require `Idle`, `Walk`, `Jump`, with `Fall`, `Land`, `Run`, `Celebrate`, `Point`, `Wave`
recommended (`PLAYER_AVATAR_ASSETS.md`).

### 5.3 Animation rules

- **Loops:** `Idle`, `Walk`, `Run`, `Talk` (and `Fall`) loop seamlessly: first and last pose
  match (D21 section 3).
- **In place, no root motion:** the hips do not travel horizontally; the game moves the character
  (D21 section 3).
- **Own targets only:** every animation channel targets a joint or node in Finn's own file. Delete
  channels for bones that do not exist (D21 section 3).
- **Content:** no combat, weapons, falling over or distress. Gentle, friendly motion for children
  aged 3 to 8 (D21 section 3; `asset-standard.md` section 7).
- **Blending:** the game crossfades between clips over 0.2 seconds and plays one-shots once,
  holding the last frame briefly before returning to `Idle`
  (`react/src/features/npc-manager/animation/npcAnimator.ts`, `CROSSFADE_SECONDS`). Start and end
  one-shots near the `Idle` pose so blends look natural.
- **Frame rate and length:** not set by the repository. **Proposal (owner to agree):** 30 fps;
  `Idle` 2 to 4 s; `Talk` 2 to 3 s; one-shots 1 to 2 s.

### 5.4 How the game uses the clips (NPC Manager state mapping)

Staff set this map in Django Admin (`NpcModelVariant.animation_map`). The designer only needs the
clip names to match. If a clip is missing, the game falls back automatically
(`lai/apps/npcs/vocabulary.py`, `ANIMATION_FALLBACKS`; D21 section 4).

| Game state | Clip | Falls back to, if missing |
|---|---|---|
| `idle` | `Idle` | (none) |
| `talk` | `Talk` | idle |
| `walk` | `Walk` | idle |
| `run` | `Run` | walk, idle |
| `wave` | `Wave` | talk, idle |
| `point` | `Point` | wave, talk, idle |
| `celebrate` | `Celebrate` | laugh, wave, jump, idle |
| `laugh` | `ReactHappy` | celebrate, talk, idle |
| `sad` | `ReactConcerned` | idle |
| `think` | (no clip in the vocabulary) | idle |

Looping states are `idle`, `walk`, `run`, `talk`, `think` and `fall`; the rest play once
(`LOOPING_ANIMATION_STATES`).

## 6. Materials and textures

| Rule | Value | Source |
|---|---|---|
| Material model | glTF PBR metallic-roughness (three.js `MeshStandardMaterial`) | `PLAYER_AVATAR_ASSETS.md` |
| Style | Most project characters are flat-colour; a textured Finn is allowed. Look is the owner's (C7) | `FINN_TECHNICAL_SPECIFICATION.md` R5 |
| Image formats | PNG or JPEG only, embedded in the GLB. No WebP, AVIF or KTX2 inside the model | `asset-standard.md` section 6; `validation.py` (`image_type`) |
| Texture size | Power-of-two sides (512, 1024, 2048). Keep as small as the view needs | `asset-standard.md` section 6 |
| Material count | **Proposal (owner to agree):** 3 materials or fewer, one atlas preferred (the player-avatar rule) | `PLAYER_AVATAR_ASSETS.md` |
| Maximum texture size | Repository has no NPC value. **Proposal (owner to agree):** base colour 1024 x 1024, 2048 x 2048 maximum; optional normal map at the same or half size (the player-avatar rule) | `PLAYER_AVATAR_ASSETS.md` |
| Extensions | Only those the game supports. None is needed; prefer none. Allowed by policy: `KHR_materials_unlit`, `KHR_texture_transform`, `KHR_mesh_quantization`, `KHR_materials_emissive_strength` and other listed material extensions. **Refused:** Draco, meshopt (`EXT_`/`KHR_meshopt_compression`), `KHR_texture_basisu`, `EXT_texture_webp`, `EXT_texture_avif`, `EXT_mesh_gpu_instancing`, and any unlisted extension | `processing/lai_processing/processors/gltf/extension_policy.py` |
| Heavy effects | Avoid transmission, volume and similar heavy extensions | `PLAYER_AVATAR_ASSETS.md` |

Note: `PLAYER_AVATAR_ASSETS.md` still lists WebP as allowed for avatar textures; the newer
`asset-standard.md` section 6 (owner, 2026-11-22) refuses embedded WebP. Use PNG or JPEG.

## 7. Budgets

| Item | Limit | Kind | Source |
|---|---|---|---|
| Triangles | 15,000 for a character | Advisory warning (`budget_triangles`) | `lai/apps/assets/budgets.py`, OD-1 |
| File size | 2 MiB (2,097,152 bytes) | Advisory warning (`budget_file_size`) | `budgets.py`, OD-1 |
| Upload limit | 50 MB | Hard limit (`too_large`) | `asset-standard.md` section 5 |
| Joints | 60 | Advisory warning (`rig_joint_count`, D-H3) | D21 section 2 |
| Influences per vertex | 4 | Advisory warning (`rig_too_many_influences`, D-H3) | D21 section 2 |
| Textures | No repository value; see section 6 proposal | Advisory warning above 2048 px (`texture_budget`, D-H3, proposed value) | Owner to agree |

Advisory budgets never refuse an upload, but every warning must be explained at review. Aim well
under them: the existing NPC characters are about 5,000 to 7,700 triangles
(`PLAYER_AVATAR_ASSETS.md`).

## 8. Three.js compatibility notes

- Each placed copy of Finn is cloned with `cloneAssetScene` (which uses `SkeletonUtils.clone` for
  skinned meshes) and gets its own `AnimationMixer` (`docs/THREE_WORLD_ASSET_CONVENTIONS.md`,
  "Runtime loading, cloning and the cache"). The rig must therefore be a standard glTF skin; no
  custom constraints, drivers or IK need to survive export. **Bake** all constraints and IK into
  the clips.
- Skeletal animation only; no morph-only (shape-key-only) rigs unless the owner asks.
- No cameras, lights, empties used as helpers, or unused nodes in the export.
- No external URIs, no scripts, nothing outside the file (`asset-standard.md` section 5).
- No compression (Draco, meshopt, KTX2): the validator refuses them on `main`.
- One default scene containing the character.

## 9. Licensing, rights and provenance

- **Preferred: a fully original, commissioned model** (`FINN_TECHNICAL_SPECIFICATION.md` R6).
  The commission terms (the owner's paperwork, not the designer's or an agent's) must give the
  project either work-for-hire ownership or an exclusive, perpetual, worldwide licence covering
  commercial use, modification, and redistribution of the model inside the app. Recorded licence
  id: `original` or `proprietary` (`lai/apps/assets/licences.py`, `PERMITTED`).
- **Written provenance (OD-7):** the designer supplies creator name, date, tools, and a statement
  of originality. The project records it in `docs/ASSET_LICENCES.md` (OD-7 release evidence).
- **No third-party material** (base meshes, rigs, textures, motion libraries such as Mixamo or
  Quaternius) unless each item comes with its own OD-7 evidence: source URL, name and creator,
  archived licence, date obtained and a permitted licence id (CC0-1.0, OFL-1.1, original,
  proprietary). No CC-BY, NC, ND or SA. Mixamo motion is used in-game only, raw files not
  redistributed, account recorded (D21 section 5). Nothing from quaternius.com after its licence
  change (D20).
- **No AI-generated models, textures or motion** without the owner's prior written sign-off
  (`docs/ASSET_INTAKE_CHECKLIST.md`: "No AI-generated model or texture without the owner's
  sign-off"). Say so in the provenance statement either way.
- **Original design:** nothing resembling a character from another game or franchise
  (`ASSET_INTAKE_CHECKLIST.md`). No weapons, no combat poses (R5, C7).
- A model whose authorship cannot be shown does not ship (`FINN_TECHNICAL_SPECIFICATION.md` R6).

## 10. Blender export checklist

1. Scene units: Metric, unit scale 1.0. Finn stands on the ground at the origin, facing the
   direction that exports as +Z (Blender -Y forward with the default glTF exporter "+Y Up").
2. Apply all transforms (location, rotation, scale) on the mesh and the armature; armature scale 1.
3. Check the rest pose (T or A) and record it.
4. Weight paint: limit to 4 influences per vertex, normalise all, remove empty vertex groups.
5. Rename every action to an exact vocabulary name; delete unused or test actions. Push each to an
   NLA track (or use "Actions" export) so every clip exports.
6. Remove root motion: hips keep a fixed horizontal position in every clip.
7. Bake IK and constraints into keyframes; remove channels for bones not in the file.
8. Check loop clips: first frame equals last frame.
9. Export glTF 2.0, format **glTF Binary (.glb)**, "+Y Up" on, apply modifiers, include skinning
   and animation, **no** Draco compression, **no** cameras, **no** lights, images as PNG or JPEG
   (not WebP).
10. Re-import the GLB into a clean Blender scene, or open it in a glTF viewer, and check scale,
    facing, clips and textures.

## 11. Delivery and acceptance process

1. Designer delivers the files in section 2 to the owner (not committed to Git by the designer).
2. Project staff upload `npc-finn.glb` in Django Admin (Asset Library, kind `character`). Server
   validation runs; any error rejects the file, and the findings are returned to the designer.
3. Staff review warnings, the animation inspection and the 3D preview (scale, clips, look).
4. Manual review (section 12) by a person, recorded in the pull request.
5. Up to two revision rounds for validation errors or failed manual checks. **Proposal (owner to
   agree):** include this in the commission terms.
6. Owner acceptance after an in-scene check on a target tablet
   (`FINN_TECHNICAL_SPECIFICATION.md`, "Serial Work Packages" step 5). Payment terms are the
   owner's.

## 12. Acceptance checklist

"D-H3" is the automated rig validator (`lai/apps/assets/rig_validation.py`,
`docs/processing/GLB_VALIDATION.md`); its codes follow D21 section 6. Blocking codes reject the
upload; warnings are report-only for `character` assets. Existing codes are in
`lai/apps/assets/validation.py` and `budgets.py`.

| Requirement | How verified |
|---|---|
| GLB, glTF 2.0, readable | Automated (existing validation: code `gltf_version`, `unreadable`, `malformed_model`) |
| Self-contained, no external files or URLs | Automated (existing validation: code `external_resource`) |
| Within the 50 MB upload limit | Automated (existing validation: code `too_large`) |
| Textures PNG or JPEG only | Automated (existing validation: code `image_type`) |
| No unsupported or compression extensions | Automated (existing validation: code `unsupported_extension`, `needs_decoder`) |
| Default scene with geometry | Automated (existing validation: code `no_scene`, `no_geometry`) |
| Every skin joint is a valid node | Automated (D-H3 rig validation: code `skin_joint_invalid`) |
| No joint listed twice in a skin | Automated (D-H3 rig validation: code `skin_joint_duplicate`) |
| Valid skeleton root | Automated (D-H3 rig validation: code `skin_skeleton_invalid`) |
| Valid inverse bind matrices | Automated (D-H3 rig validation: code `skin_inverse_bind_invalid`) |
| Weighted meshes have a skin | Automated (D-H3 rig validation: code `skin_missing_for_weights`) |
| JOINTS/WEIGHTS attributes well-formed | Automated (D-H3 rig validation: code `skin_attribute_invalid`) |
| Joint indices in range | Automated (D-H3 rig validation: code `skin_joint_index_out_of_range`) |
| Weights valid (no negative or invalid values) | Automated (D-H3 rig validation: code `skin_weights_invalid`) |
| Every clip channel targets an existing node | Automated (D-H3 rig validation: code `clip_target_missing`) |
| Character is skinned (one humanoid rig) | Automated (D-H3 rig validation: code `rig_missing`) |
| 60 joints or fewer | Automated (D-H3 rig validation: code `rig_joint_count`) |
| At most 4 influences per vertex | Automated (D-H3 rig validation: code `rig_too_many_influences`) |
| Weights normalised | Automated (D-H3 rig validation: code `skin_weights_not_normalized`) |
| 17 semantic joints present, resolved by name | Automated (D-H3 rig validation: code `rig_joint_unmapped`) |
| Joint names unique after loader clean-up | Automated (D-H3 rig validation: code `rig_joint_name_collision`) |
| Clip channels target only Finn's own scene | Automated (D-H3 rig validation: code `clip_target_outside_scene`) |
| In place, no root motion | Automated (D-H3 rig validation: code `clip_root_motion`) |
| Loop clips seamless | Automated (D-H3 rig validation: code `clip_loop_seam`) plus Manual review |
| Required clips `Idle` and `Talk` present | Automated (D-H3 rig validation: code `clip_minimum_missing`) |
| Texture size within the agreed budget | Automated (D-H3 rig validation: code `texture_budget`, proposed, advisory) |
| Clip names from the vocabulary | Automated (existing validation: code `unknown_clip`) |
| No exporter take names | Automated (existing validation: code `generic_clip_name`) |
| No duplicate or unnamed clips | Automated (existing validation: code `duplicate_clip`, `unnamed_clip`) |
| Has animation clips at all | Automated (existing validation: code `no_clips`) |
| Metres (not centimetres) | Automated (existing validation: code `scale_suspect`) |
| Feet at y = 0 | Automated (existing validation: code `origin_not_at_base`) |
| Origin centred between the feet | Automated (existing validation: code `origin_off_centre`) |
| +Y up (not lying down) | Automated (existing validation: code `orientation_suspect`) |
| Triangles within 15,000 (advisory) | Automated (budgets.py: code `budget_triangles`) |
| File within 2 MiB (advisory) | Automated (budgets.py: code `budget_file_size`) |
| Facing +Z | Manual review |
| Height in the agreed range, reads beside existing NPCs | Manual review (D21 `rig_height` stays manual) |
| Rest pose T or A, stated in the joint map | Manual review |
| Joint map and provenance delivered | Manual review |
| Power-of-two textures, 3 materials or fewer (proposal) | Manual review (`texture_budget` reports only oversized sides, not power-of-two or materials) |
| Deformation quality (elbows, knees, shoulders, hips) | Manual review |
| Animation look: gentle, friendly, readable at low amplitude | Manual review |
| No clipping: hands do not pass through the body | Manual review |
| Feet do not slide or sink in `Idle`, `Talk`, `Walk` | Manual review |
| Loop seams invisible in motion | Manual review |
| Artistic fit with the island and the owner's approved design | Manual review (owner) |
| No weapons, combat or distress content | Manual review |
| Original work; no third-party or AI-generated content without evidence or sign-off | Manual review (OD-7 evidence in `docs/ASSET_LICENCES.md`) |
| Works in scene on a target tablet, reduced motion reads well | Manual review (owner QA) |
