# Environment sprites and decals (LAI-ENV-05, Trello #277)

Status: Development Complete on `feature/LAI-ENV-05-sprites-decals`, stacked on #227
(LAI-ENV-04). Not merged, not owner-accepted. ADR-074, contract `env-assets/1`.

## Authoring

Two scenery kinds, opt-in, in a source manifest or a Django scene (`regionLayout.ts`):

```ts
{ kind: 'SPRITES', id, spriteAssetId, positions: ClusterPosition[], widthM?, heightM?,
  placement?: 'GROUND' | 'UPRIGHT' | 'BILLBOARD' | 'BILLBOARD_Y' }
{ kind: 'DECALS', id, decalAssetId, positions: ClusterPosition[], widthM?, heightM? }
```

The image's profile supplies size, anchor, placement, alpha, sheet and (for decals) opacity and
rotation. The fields here override size and placement for this item only. A position's `y` is
its ground height; its `rotationY` turns GROUND and UPRIGHT cards and decals; its `scale.x` is a
uniform scale. The `...AssetId` names follow E-7, so Django's regions dependency provider protects
the images from retirement.

## Rendering

| Placement | Drawn as |
|---|---|
| `GROUND` | A flat card lying on the ground, lifted 12 mm, with polygon offset |
| `UPRIGHT` | A fixed vertical card, turned by `rotationY` |
| `BILLBOARD_Y` (default) | Turns about the vertical to face the camera (plants, shells standing up) |
| `BILLBOARD` | Faces the camera fully (sparkles, cloud cards) |
| Decal (v1, E-5) | A flat ground quad, lifted 8 mm, polygon offset, no depth write, drawn after the ground |

- **Batching:** one `InstancedMesh`, so one draw call per item, whatever the number of
  positions. Billboards update their instance matrices only when the camera has moved.
- **Anchor:** image space with the origin at the top left, default `[0.5, 1.0]` (bottom centre),
  so a sprite stands on its position.
- **Size:** the given width and height; or one side and the image's (frame's) aspect; or 1 m wide.
- **Alpha:** `BLEND` is transparent and writes no depth, so overlapping cut-outs blend. `MASK`
  uses `alphaTest`. A sprite with no profile is treated as a cut-out at 0.5. A decal defaults to
  blended.
- **Sheets:** frames run left to right, top to bottom, at `framesPerSecond`, looping or holding
  the last frame. **Under reduced motion the first frame holds.**
- **Quality:** sprites and decals are decor, thinned by the tier's `decorDensity` (every other
  position at LOW).

## Never gameplay

- No collider is added. A sprite or decal never blocks the player.
- Never raycast: the mesh's `raycast` is a no-op, so it is never focused or tapped, and never
  stops a camera or interaction ray. `userData.decorative` marks it.
- A thing a child must not walk through is authored as a placement with its own collision
  (ENVIRONMENT_ASSETS section 3.3).

## Fallbacks and lifecycle

- **Unpublished, retired, unknown, or the wrong role:** nothing is drawn (the contract's "no
  sprite" fallback). Sprites accept `SPRITE`, `BACKDROP` and `PICTURE`; decals accept `DECAL`;
  an image with no profile is accepted for either.
- **No library given to the engine:** nothing is drawn.
- Images load through the same `EnvMaterialLibrary` and texture loader as LAI-ENV-04's
  materials: one cache and one disposal per scene. Each batch clones the shared texture (a
  sheet animates its own copy) and frees its geometry, material and clone with the scene. The
  shared texture is freed by the library's loader.

## Tests

- `runtime/visual/envSprites.test.ts`:
  - sizing and aspect;
  - sheet offsets and animation, and the reduced-motion hold;
  - LOW thinning;
  - the instanced batch, its anchor and its ground lift;
  - billboard facing;
  - no raycast hits;
  - the default cut-out;
  - decal flatness, rotation, depth and opacity;
  - disposal that never frees the shared texture.
- `runtime/envSprites.engine.test.ts`:
  - one instanced mesh per item, with the right roles asked for;
  - LOW thinning;
  - nothing drawn for an unpublished image, a wrong role or no library;
  - decorative only (never raycast);
  - disposed with the scene.
- `regionLayout.test.ts` and `validateLocationManifest.test.ts`: the kinds' form.
