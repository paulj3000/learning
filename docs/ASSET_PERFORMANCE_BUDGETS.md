# Asset performance budgets (proposal)

Status: **Proposed** by LAI 07 on 2026-12-04, for LAI 04's agreement and the owner's approval.
Until both are given, [asset-standard section 15](adventures/asset-standard.md) stands: there is
no approved project-wide numeric budget, and each adventure states and measures its own. This
document proposes the defaults those statements should start from, so that every realm doesn't
invent its own numbers.

The numbers come from what has been measured on main (section 4), not from a device lab. They
are ceilings for authoring and intake, not targets to fill.

## 1. Per-asset budgets (checked at intake)

The Asset Library already enforces the hard upload limits: 50 MB per model, 10 MB per image
(4096 px a side, 16 Mpx), 20 MB per audio file (ASSET_LIBRARY section 21). The budgets below are
far tighter. An asset over budget can still be stored, but its readiness record names the
exception and who accepted it, as was done for `tr2-ravine-rock`
([creek readiness](TREASURE_RUSH_2_CREEK_ASSET_READINESS.md), section 5).

| Asset class | Triangles | Textures | Prepared file | Animation |
|---|---|---|---|---|
| Repeated prop (placed more than 5 times, or instanced) | ≤ 1,000 | ≤ 512² (or none: vertex colours or a palette) | ≤ 150 KB | none |
| Single prop or landmark | ≤ 5,000 | ≤ 1024², one material where possible | ≤ 500 KB | none, or one simple loop |
| Collectible or pickup (instanced) | ≤ 500 | none or ≤ 256² | ≤ 60 KB | engine-driven (spin, bob), not baked |
| NPC or character | ≤ 10,000 | one ≤ 1024² atlas | ≤ 1.5 MB | ≤ 64 joints; ≤ 8 clips; idle, talk and react are required (NPC standard) |
| Player avatar | ≤ 12,000 | one ≤ 1024² atlas | ≤ 2 MB | per [PLAYER_AVATAR_ASSETS](PLAYER_AVATAR_ASSETS.md) |
| Tiling surface texture (SURFACE, MATERIAL_MAP) | n/a | 1024² WebP; 512² at LOW (section 3) | ≤ 300 KB per map | n/a |
| Sky (SKY) | n/a | 2048 × 1024 equirectangular WebP | ≤ 600 KB | n/a |
| Sprite, decal, backdrop | n/a | ≤ 512² (backdrop ≤ 1024 wide) with alpha | ≤ 150 KB | n/a |
| Particle | n/a | ≤ 256² | ≤ 40 KB | n/a |
| Sound effect | n/a | n/a | ≤ 3 s, ≤ 100 KB MP3 | n/a |
| Ambience loop | n/a | n/a | ≤ 60 s, ≤ 1 MB, streamed | n/a |
| Music track | n/a | n/a | ≤ 3 MB, streamed | n/a |

Textures are powers of two. Colour maps are sRGB and material maps linear; the ImageProfile
records this, so the engine never guesses (ADR-074).

## 2. Per-Area budgets (measured in play)

An Area is what is loaded at once. These are measured with the engine's `renderer.info` (draw
calls, triangles, textures, geometries). The `?debug` switch (GE debug flag) shows them on screen.
Measure on LOW and on MEDIUM, at the busiest view of the Area.

| Measure | MEDIUM (tablet default) | LOW (auto on ≤ 4 cores or ≤ 4 GB) |
|---|---|---|
| Triangles in view | ≤ 150,000 | ≤ 80,000 |
| Draw calls | ≤ 150 | ≤ 100 |
| Unique textures resident | ≤ 40 | ≤ 24 |
| Estimated GPU texture memory | ≤ 128 MB | ≤ 64 MB |
| Skinned characters animating at once | ≤ 4 | ≤ 2 |
| Initial download before first play (models, textures, cue sounds; ambience and music stream after) | ≤ 8 MB | ≤ 5 MB |
| First playable frame on the target tablet over 10 Mbit/s | ≤ 5 s | ≤ 8 s |
| Frame rate in the busiest view | 60 fps target, never under 30 fps | 30 fps sustained |

Texture memory is estimated as width × height × 4 bytes × 1.33 for mipmaps: a 1024² texture is
about 5.6 MB on the GPU whatever its WebP size. This is why the LOW tier uses half-size images
(section 3). It is also the main reason to evaluate KTX2 (section 5).

## 3. Quality tiers and library images

`renderQuality.ts` sets the size of runtime-generated textures (64, 128, 256 px) and the
pixel-ratio cap. Library images are separate. The proposal:

- MEDIUM and HIGH use the published 1024² image.
- LOW uses a 512² derivative produced by the existing image conversion (ADR-068), stored as a
  derived artifact of the same version. It is not a second asset, so the library still holds one
  copy of each image.
- Until the derivative exists, LOW uses the 1024² image. The LOW decor thinning (`decorDensity`)
  still applies.

This needs LAI 04 to read the variant from the resolver entry. It is not built. It is listed as
a dependency of LAI-ENV-04 and LAI-ENV-10.

## 4. Measured baselines on main

| Scene | Library models | Draw calls (models) | Triangles | Model download | Source |
|---|---|---|---|---|---|
| Treasure Cove, everything published | 18 unique, 218 instances | 31 | about 77,000 (vegetation about 30,000) | 2.1 MB | ASSET_LIBRARY, Treasure Rush environment section |
| Crocodile Creek, P0 and P1 models | 10 | not yet measured | about 36,000 with about 16 rock segments; LAI 01 plans about 8 (about 13,000 for the rock) | 541 KB | creek readiness, section 5 |

Both are well inside the MEDIUM and LOW Area budgets. Neither has been measured on a target
tablet. LAI 05's device pass (LAI-ENV-10) should record `renderer.info` and frame rate for both
on LOW and MEDIUM.

## 5. Compression

Meshopt geometry compression and KTX2 (Basis) textures are **not enabled**. ADR-070 keeps GLB
optimization opt-in, and the engine's loaders must have the matching decoders before any
compressed file is served. The LAI-LAMBDA-010 benchmark status and the recommendation are in
[ASSET_ENGINE_AUDIT](ASSET_ENGINE_AUDIT.md), section 4. Nothing in this document turns
compression on.

## 6. How a budget is checked

1. **Intake:** the import report (`import_model_pack`, `import_image_pack`, `import_sound_pack`)
   records triangles, texture sizes and file size. The reviewer compares them with section 1 and
   records any exception in the realm's readiness document.
2. **Area:** the adventure specification's performance table (template section 20) is filled in
   from section 2. Measure with `?debug` on LOW and MEDIUM.
3. **Device:** LAI 05 measures on the target tablet at merge readiness (LAI-ENV-10). This is
   never claimed from desktop numbers.
