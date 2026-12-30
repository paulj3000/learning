# CAE artist guide: delivering a humanoid character (Blender and GLB)

Owner LAI-09. Status: draft, written 2026-12-31. The numbers and names below were read from
`lai/apps/assets/rig_validation.py` and `docs/cae/HUMANOID-RIG-ANIMATION-COMPATIBILITY.md`. The
Blender menu advice is general practice and was **not verified against this repository's pipeline or a
specific Blender version**; the check that decides is the Asset Library upload (it runs
`rig_validation`). Delivering a file does not publish it and does not confirm a licence. Ada and Bo are
local reference fixtures only (ADR-098); no avatar model exists yet.

## 1. What you deliver

- One `.glb` per character (glTF 2.0 binary, no external references) and your `.blend` source.
- Its animation clips, either inside the model or in a separate shared clip file on the same skeleton.
- A short provenance note: your name, date, tools and references, and that no third-party model,
  texture or AI-generated source was used (or a list of what was). The licence is confirmed by the
  owner in Django Admin with this evidence archived; you do not publish anything.

## 2. The skeleton (humanoid, `LAI-Humanoid-v1`)

17 joints, each exactly once, with this hierarchy:

`hips` (the root) with `spine`, `chest`, `neck`, `head` descending in that order (an extra joint between two of them is allowed: the check is ancestry, not direct parent); the left and right
arm chains (`UpperArm`, `LowerArm`, `Hand`) descend from `chest`; the left and right leg chains
(`UpperLeg`, `LowerLeg`, `Foot`) descend from `hips`. Extra joints (fingers, tail, ears) are allowed;
the limit is 60 joints in total.

Naming: keep your file's joint names; we map them. Two naming schemes already have profiles in code
and need no extra work: the Mixamo skeleton (`mixamorig:` prefix) and the Blender `Name_L` / `Name_R`
style used by the test rig (`Hips`, `Spine`, `Chest`, `Neck`, `Head`, `UpperArm_L`, `UpperArm_R`, and so
on; case and punctuation are ignored, so `UpperArm.L` matches). Any other naming needs a joint map
delivered with the model.

Sockets: `head`, `back`, `hand_left`, `hand_right`, `feet` are resolved from the joints above. Keep
the head and the upper back clear so hats and backpacks can sit there.

## 3. Space, scale and mesh

- Metres, +Y up, the character faces +Z, right-handed, origin between the feet.
- Armature scale 1, no non-uniform scale on any bone at rest, no scale keys on joints.
- Height 1.2 to 1.5 m for a player avatar; an NPC's height is recorded per variant.
- At most 4 skin weights per vertex, weights normalised so each vertex sums to 1.
- Texture side 2048 px or less (advisory). Two triangle figures exist, both advisory: the **upload
  check warns at 15,000 triangles** for a character (`assets/budgets.py`, `TRIANGLE_BUDGETS['character']`;
  a warning, never a refusal, and the model file may be at most 2 MiB), and the **CAE runtime budget is
  30,000 triangles and 12 draw calls per character** (`CAE-CONTRACTS.md` N5, provisional). Aim under
  the upload figure: 8,000 is plenty for a stylised child character.
- Name the materials. Separate materials for the roles that can be recoloured: `body`, `accent`,
  `skin`, `hair`, `eyes`, `cloth`.

## 4. Animation

- Clip names follow the state names (`Idle`, `Walk`, `Run`, `Jump`, `Fall`, `Land`, `Talk`, `Wave`, and
  so on; for `interact` the player convention accepts `Point`, `Wave` or `Activate`). `idle` is the
  only required state; missing states fall back (for example `run` to `walk` to `idle`).
- Minimum sets: a talkable NPC needs `Idle` and `Talk`; a player avatar needs `Idle`, `Walk` and
  `Jump`.
- `Idle`, `Walk`, `Run`, `Talk` and `Fall` must loop seamlessly: the first and last frames match
  within a few degrees and a centimetre.
- **No root motion:** the hips must not travel horizontally more than about 10 cm over a clip. The
  game moves the character; the clip only poses the body.
- Every animation channel must target a joint in the skeleton.
- The model's own clip for a state wins over the shared library clip.

## 5. Exporting from Blender (general practice, unverified for this pipeline)

Apply scale and rotation on the mesh and armature, apply modifiers, export glTF 2.0 as `.glb` with
+Y up, include skinning and animations, no cameras or lights, and check that the armature's
animations came out as separate named clips. Then re-import the `.glb` once to confirm the joint names
and clip names survived.

## 6. What happens next (not your job, for expectations)

1. The file is uploaded to the Asset Library, which runs the rig and clip checks and shows warnings.
2. Errors are fixed in your file or reported; the validator is not loosened to fit a file.
3. A draft rig version, an appearance and parts are created and approved, and publication goes through
   the publishing service only.
4. The owner confirms the licence. Until then the model is not served to children (except the
   ADR-098 reference fixtures, locally).
5. Any later fix to an approved rig is a new version.

## 7. Not verified here

The exact warnings the upload shows, the Blender export dialog, and file-size limits (the upload page
shows its current limit for 3D models). Nothing in this guide is Owner QA or Finn acceptance.
