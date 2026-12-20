# CAE-02: temporary reference humanoids (licence and provenance record)

Owner: LAI-10. Status: temporary, until Finn's commissioned model is inspected. Not a Finn
acceptance. Not art: two boxy figures that prove a rig, a clip set and a look can be separate.

## What they are

| File | Role |
|---|---|
| `react/src/test/fixtures/models/cae/explorer-ada.gltf` | Carries the shared clip set: `Idle`, `Walk`, `Wave`, `Talk`, `Jump` |
| `react/src/test/fixtures/models/cae/explorer-bo.gltf` | No clips of its own: animates only through the shared animation library |

Both are written by `scripts/generate-cae-reference-humanoids.ts`
(`npx tsx scripts/generate-cae-reference-humanoids.ts && npx prettier --write react/src/test/fixtures/models/cae`).
Running it again reproduces both files byte for byte (checked).

## Licence

**Original work of this project. No third-party model, texture, rig, clip or download is used.**
Both files are generated from boxes by the script above, so there is nothing to attribute and
nothing to audit. Each file says so in `asset.extras` (`licence: original`). This follows
ASSET-LIC-09 (owner decision OD-22), which removed the Quaternius characters whose licence could
not be verified, and the existing original rigged fixture (`rigged-test-character.gltf`).

Whether two generated placeholders satisfy "properly licensed humanoid characters" is the
owner's call (see `CAE-OWNER-QA.md`, decision D1). If the owner wants a hand-authored or CC0
pair instead, the runtime needs no change: both go through the same rig check and library.

## Use

Test and demonstration fixtures only. Not in `ASSET_MANIFEST`, never copied to `react/public` or
the site build, not uploaded to the Asset Library.

## Same rig, different people

- Same skeleton: the 17 LAI-Humanoid-v1 joints with identical names, positions and inverse bind
  matrices, T-pose, 1.4 m, metres, +Y up, facing +Z, feet at y = 0, no scale keys.
- Different bodies: different box sizes, proportions, hair (cap vs long hair and ponytail) and
  boots; every material role colour differs (`skin cloth accent hair eyes body`).
- One skinned mesh each, one primitive per material (6 draw calls), no textures, each vertex bound
  fully to one joint.

## Checks run on them

- Server validator (`apps.assets.validation.validate_model`, with `compression=[]`): Ada passes
  with no findings and 17 of 17 joints resolved (`d21-test-rig`). Bo passes with two warnings,
  `no_clips` and `clip_minimum_missing`, which is the point of Bo.
- `caeReferenceHumanoids.test.ts` (7 tests): both pass `checkHumanoidRig`; same joint map;
  different triangle counts and material colours; budgets; the clip set is compatible with both;
  Bo walks, talks, waves and jumps through the library; a Finn-like per-joint map works.
- Browser: both rendered side by side in real WebGL (`react/cae-probe`), Bo waving with Ada's
  clip. See `CAE-02-character-runtime.md` for the numbers.

## Not covered

- No texture (the 8 MB texture budget was not exercised with a real texture).
- No A-pose, no fingers, no face rig, no non-humanoid rig.
- Not run through the live Asset Library upload and publish path (needs LAI-09's rig registry).
