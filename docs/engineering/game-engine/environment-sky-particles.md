# Environment skies and particle images (LAI-ENV-06, Trello #278)

Status: Development Complete on `feature/LAI-ENV-06-sky-particles`, stacked on #232
(LAI-ENV-05) and #227 (LAI-ENV-04). Not merged, not owner-accepted. ADR-074, contract
`env-assets/1`.

## Skies

`environment.skyAssetId`, and `skyAssetId` on an environment variant (a variant's wins when its
requirements hold, like its colour and lighting). It is read from source manifests and from Django
scenes (`scene.environment.skyAssetId`).

| Profile `sky.layout` | Drawn as |
|---|---|
| `EQUIRECTANGULAR` (2:1), or no layout | The image, mapped as an equirectangular background (a clone; the image is shared) |
| `CUBE_STRIP` (6:1) | Six faces cut on a canvas into a `CubeTexture`, +X, -X, +Y, -Y, +Z, -Z |
| `CUBE_GRID` (3:2) | Row 1 +X, -X, +Y; row 2 -Y, +Z, -Z (A3) |

- `backgroundColor` stays the fallback. It is drawn until the sky loads, and for good when the
  sky is unpublished, retired, not a `SKY` image, a cube of the wrong aspect, or when no canvas
  is available.
- The sky is static, so there is nothing to change under reduced motion. Fog never touches the
  background. The sky ribbons (atmosphere) draw in front of it as before.
- A 2048×1024 sky is about 11 MB of GPU memory with mipmaps. That is in LAI 07's budgets (#226),
  and LOW may use a 512² variant once `variants.low` exists.

## Particle images

The existing `MOTES` effect gains two optional fields:

- `particleAssetId`: a `PARTICLE` image drawn on every mote, untinted, with the profile's
  `particle.blending` (`NORMAL` or `ADDITIVE`) and opacity. Until it loads, and when it is
  unpublished, the motes stay plain points in `color`.
- `riseSpeed`: metres per second up (smoke, embers) or down, if negative (ash, petals). Each mote
  wraps within `minY..maxY`, and a frame at time `t` is still a pure function of `t`.

Both reuse the mote field, so the tier caps apply (`maxMotesPerEffect`, none at LOW), and the
motes hold still under reduced motion. Django scenes may now author `scene.layout.effects`
(`MOTES` only).

Weather stays `atmosphere.precipitation` (unchanged). An animated sheet on a particle is not used
in v1: points draw frame 0. Animated sprites are `SPRITES` with a sheet (LAI-ENV-05).

## Not in this change

**Terrain blending** (several ground textures blended by a mask) needs a blend or splat map that
`env-assets/1` does not describe: no role, slot or channel rule. It needs a contract change with
LAI 07 and an owner decision before any engine work. Recorded as a blocker on #278.

## Tests

- `runtime/visual/envSky.test.ts`: strip and grid face rectangles, the aspect refusal,
  equirectangular mapping on a clone, cube cutting with six faces, null without a canvas, and
  disposal.
- `runtime/visual/motes.test.ts`: rise and wrap (up and down), motion over time, and the image
  drawn untinted with its blending, opacity and clone disposal.
- `runtime/envSkyParticles.engine.test.ts`:
  - the sky replaces the colour, and the embers get their image;
  - the colour and plain points stay for an unpublished image or the wrong role;
  - a variant's sky wins.
- `regionLayout.test.ts` and `validateLocationManifest.test.ts`: effects parsing, sky and
  particle ids, `riseSpeed` bounds, and a sky-only variant.
- `react/e2e/acceptance/environment-assets.spec.ts` (browser, merge readiness): the fixture's
  `e2e-env-sky` and `e2e-env-spark` (#231). The sky becomes an sRGB texture background, and the
  motes draw the spark untinted at MEDIUM. The scene is patched in the test only. The e2e probe
  gains `background()`.
- `lai/apps/regions/tests/test_dependencies.py`: sky, particle, sprite, decal and material ids
  are found by the dependency walk, and a published sky or particle reference blocks retirement.
