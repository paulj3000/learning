# Environment materials and surface textures (LAI-ENV-04, Trello #276)

Status: Implemented (`main`): merged to `main` in #227 through #236 (`10ad018c`, 2026-12-04); not
owner-accepted. This is the runtime half of ADR-074 and contract `env-assets/1`
([ENVIRONMENT_ASSETS.md](../../ENVIRONMENT_ASSETS.md)); LAI 07 owns the Asset Library half.

## What it does

A scene can draw an Asset Library **material** or **SURFACE texture** on the geometry the runtime
builds itself, instead of a flat colour or a painted pattern. It is opt-in per item, so no shipped
scene changes.

| Field | On | Meaning |
|---|---|---|
| `materialAssetId` | scenery `FLAT_PLANE` | Ground, sand, water surfaces |
| `materialAssetId` | scenery `BOX` | Walls, quays, building blocks. A textured box is never merged into a static colour batch |
| `materialAssetId` | `MaterialPresetSpec` | Replaces the painted pattern on every built surface (floors, walls, ceilings) using that preset |

The same field is read from a Django scene (`regionLayout.ts`), so region play (Treasure Cove,
Crocodile Creek) can use it. The name follows E-7 (`...AssetId`), so the regions dependency
provider tracks it with no Django change.

## The path from id to pixels

```text
materialAssetId
  -> DjangoAssetResolver (the one resolver; no second registry)
       resolveEnvMaterial(id): a `family: "material"` entry, maps inlined   (envAssets.ts)
       resolve(id, 'image'):   an image entry with its `render` block
  -> MediaAssetLoader: one texture per image version, colour space and wrap from `render`
  -> EnvMaterialLibrary: one MeshStandardMaterial per (id, UV span), per-use texture clones
  -> the mesh's material is swapped once it is ready
```

- **Colour space (E-8):** a `MATERIAL_MAP` (normal, roughness, metalness, occlusion, ORM, opacity)
  is `NoColorSpace`. Every colour image, and an image with no profile, is `SRGBColorSpace`. The
  parser forces linear for the `MATERIAL_MAP` role whatever the field says.
- **Channels:** glTF packing. ORM goes to `aoMap`, `roughnessMap` and `metalnessMap` together, and
  an ORM map drops any separate R/M/O maps. Opacity goes to `alphaMap` (read from G, A2). A normal
  map must be OpenGL: a `DIRECTX` normal is dropped (A1). `height` is ignored in v1.
- **Tiling (E-1):** planes and boxes get **metre UVs** (`metreUvs.ts`), and built surfaces already
  have UVs in units of the preset's `metersPerRepeat`. The texture repeats
  `uvMetres / metresPerRepeat` times per UV unit, so a texel is one size on every face. Where
  neither the material nor the map gives metres, the authored `repeat` counts apply. Rotation is
  about the texture centre. Repeat, offset and rotation are set on a per-use **clone**: clones
  share the image's source, so it is uploaded once.
- **Alpha:** `MASK` sets `alphaTest` to the cutoff, and `BLEND` (or an opacity factor below 1)
  sets `transparent`. `doubleSided` gives `DoubleSide`.
- **Caching (A4):** shared textures are keyed by each image's own `cache.key`, never by the
  material key. The resolver caches a material until its earliest map URL is about to expire,
  then asks again.

## Fallbacks (never an error shown to a child)

| Situation | What is drawn |
|---|---|
| No `materialAssetId` | Exactly as before |
| No library given to the engine (source-controlled regions today) | The authored colour or painted preset |
| Material or texture unpublished, retired, unknown | The authored colour or painted preset |
| An id that is a data map, a sprite or a sky | The authored colour (a data map never paints a surface) |
| A map whose file fails to download or decode | That slot drawn from its factor (base colour) or skipped (normal, ORM) |
| The whole request fails | The authored colour; the id is asked again next visit |
| Anything arriving after the scene is disposed | Nothing is applied or built |

The authored colour is always drawn first and stays until the library material is ready.

## Quality tiers and mobile

- **LOW:** only base colour, emissive and opacity maps are sampled. There is no normal or ORM
  sampling on the weakest devices.
- **MEDIUM and HIGH:** every supported map.
- WebP is the delivery format (E-6); KTX2 stays off. A LOW-tier 512² derivative is proposed by
  LAI 07 as an optional additive field, and the engine will pick it at LOW once it exists.

## Lifecycle and disposal

The engine makes one `EnvMaterialLibrary` per scene, on first use: a scene that names no
`materialAssetId` never makes one. `engine.dispose()` disposes it, which frees its materials,
its texture clones and (for the region-play library, which owns its `MediaAssetLoader`) the
shared textures. The authored colour materials stay owned and freed by the engine, as before.

## Collision

Unchanged. Materials are decorative. A textured `BOX` collides exactly as it did by colour, and
the image profile never supplies collision (ENVIRONMENT_ASSETS section 3.3).

## Tests

- `assets/envAssets.test.ts`: contract parsing, data/colour slot rules, DirectX refusal, ORM
  exclusivity, expiry.
- `api/assets/djangoAssetResolver.test.ts`: render passthrough, material resolution, never a
  file, a texture is not re-requested as a material, unpublished and failed requests.
- `assets/mediaAssets.test.ts`: colour space and wrap per profile, material-map caching by image
  key, disposal, failed-download retry.
- `runtime/visual/envMaterials.test.ts`: maps and packing, per-use repeat and rotation, LOW tier,
  factor fallback, alpha modes, surface-texture path, null fallbacks, disposal, late arrival.
- `runtime/visual/metreUvs.test.ts`: plane and per-face box UVs in metres.
- `runtime/envMaterials.engine.test.ts`: swap on a plane, a static box and a built surface; the
  colour stays without a library or a material; no library for a scene without the field; nothing
  applied after dispose.
- `validateLocationManifest.test.ts` and `regionLayout.test.ts`: the field's form.
- `react/e2e/acceptance/environment-assets.spec.ts` (browser, merge readiness): the real seeded
  library assets (`seed_environment_fixture`, LAI 07, PR #231). A material with an sRGB colour
  map and a linear normal map, roughness 0.8 and 2 m per repeat; a SURFACE texture at 1 m; a
  material whose map is unpublished (that slot drawn from its factor); and an unpublished
  texture (the authored colour). The scene naming them is added in the test only, by patching
  the cove's served scene on its way to the browser; no shipped seed carries it. It reads the
  drawn materials through the e2e probe's `material(name)`. It needs
  `call_command("seed_environment_fixture", verbosity=0)` in `tests/e2e/django_server.py`
  after `ensure_asset_roles` (LAI 05).

## Next (separate PRs)

- **#277 (LAI-ENV-05):** sprites (GROUND, UPRIGHT, BILLBOARD, BILLBOARD_Y), ground decals with
  polygon offset, and sprite sheets.
- **#278 (LAI-ENV-06):** equirectangular and cube skies, image particles, and backdrops.
- **#279 (LAI-ENV-07, LAI 01):** the Treasure Rush reference, which waits on the owner's art
  direction decision.
