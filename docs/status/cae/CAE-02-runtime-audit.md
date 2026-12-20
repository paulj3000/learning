# CAE-02 character runtime: audit of the existing runtime

Date: 2026-12-20. Agent: LAI-10. Branch: `feature/CAE-02-character-runtime` at baseline
`f9c676b9` (`integration/deep-space-nine`). Read-only audit; no code changed, no tests run.
Not built against LAI-09's contracts or `LAI-Humanoid-v1`, which are not published yet.

## What exists and is reused as is

| Piece | Where | What it gives CAE |
|---|---|---|
| `NpcAnimator` | `react/src/features/npc-manager/animation/npcAnimator.ts` | Pure Three.js mixer controller: base locomotion layer plus one priority overlay, 0.2 s crossfade, state to clip by `animationMap`, then `ANIMATION_FALLBACKS`, then idle, procedural motion for clipless models, reduced motion, `setTimeScale`. Already used by NPCs and the player avatar. |
| Animation vocabulary | `npc-manager/contracts/vocabulary.ts` | 13 semantic states (idle walk run talk wave point celebrate think sad laugh jump fall land), fallback chains, priority bands. Mirrors `lai/apps/npcs/vocabulary.py` under a drift test. |
| `cloneAssetScene` | `island-map/three/assets/cloneAsset.ts` | Skeleton-safe clone (`SkeletonUtils.clone`) so each instance has its own skeleton. Shares geometry, materials and textures with the cached source. |
| `NpcModelCache` | `npc-manager/engine/npcModelCache.ts` | Reference-counted, capacity-limited cache; lease per placement; evicts and disposes an owned source once. `ownedSkeletons` and `disposeObjectResources` are the disposal helpers. |
| `npcModelLoaderFrom/For` | `npc-manager/api/npcModelLoader.ts` | Load by pinned `assetId@version`, bundled-id fallback, abort handling, `release()` disposing cloned skeletons once. |
| `applyAvatarColors` | `island-map/three/playerAvatar.ts` | The only per-instance material path today: clones a named material before recolouring and returns the copies to dispose. |
| `AvatarEquipment`, sockets | `game/src/character/avatar.ts` | Socket bookkeeping (`head`, `hand.left`, `hand.right`, `back`), attach by bone name, rebind after a model swap. Engine side, no React. |
| Django models | `lai/apps/npcs/models.py` | `NpcCharacter`, `NpcModelVariant` (model asset, pinned version, portrait), `NpcVariantAsset` (extras with `attach_point`). Owned by NBDE/NPC Manager. |

## Gaps (what CAE-02 has to add, in order)

1. **Two player-avatar implementations.** `react/.../three/playerAvatar.ts` (434 lines, the live
   one, with `attachPoint(slot)` and `applyAvatarColors`) and `game/src/character/avatar.ts`
   (`createAvatarController`, `AvatarEquipment`, used by `standardEngine`). Their sockets and
   placeholder names overlap. The runtime must expose one appearance/attachment API and have
   both call it, not add a third.
2. **No per-instance material isolation for NPCs.** `cloneAssetScene` shares materials with the
   cache, so two NPCs on one rig can only differ by model. A skin or tone change on a shared
   material would leak into every instance and the cache. Needed: a per-instance material layer
   (clone on write, record owned copies, dispose them with the instance), generalising
   `applyAvatarColors`.
3. **No texture swap or mesh swap.** Nothing replaces a map or a mesh part by slot. Needed:
   named appearance slots on a rig (body, hair, face, top, pants, shoes), each swappable.
4. **NPC `extras` are parsed but never attached.** `extras[{role, asset, attachPoint}]` exist in
   the contract and DB (`types.ts`, `parse.ts`) but no runtime code attaches them. This is the
   hook for hats, backpacks and held objects on NPCs.
5. **Sockets are a fixed four.** Hat, hand left and right, back. Held objects, hair and
   backpacks need the attachment-node list to come from the rig spec, not a constant.
6. **No rig identity or compatibility check.** A clip applies to any skeleton by track name, so
   a mismatched clip silently does nothing. Needed: a rig id plus version on a loaded model,
   a check of required bones and required clips against `LAI-Humanoid-v1`, and a clear fallback
   (placeholder or idle) on failure. Waits for LAI-09's spec and registry.
7. **No shared animation library.** Clips live inside each model file. Needed: a library keyed by
   rig id and semantic state, loaded once, bound to any compatible skeleton. Retargeting only
   where names differ and a mapping is declared; no automatic retargeting guesses.
8. **Disposal contract is split.** The cache never disposes clone-shared resources; the avatar
   disposes its own copies; skeletons are disposed by the lease. CAE needs one instance object
   whose `dispose()` is idempotent and covers skeletons, material copies, attached items and
   mixer, with a leak test (counts of geometries, textures and materials before and after).
9. **Reference humanoids.** The only rigged fixture is `react/src/test/fixtures/models/rigged-test-character.gltf`.
   A temporary, properly licensed humanoid pair (same rig, different looks) must be chosen and
   its licence recorded before it is committed. No new dependency is needed for any of this.

## Proposed build order (each a small PR into `feature/CAE-00-character-avatar-engine`)

1. `CharacterInstance` runtime: wraps clone, animator, material layer, attachments and
   disposal; no new rig knowledge. Tests: two instances, same source, independent pose,
   independent materials, disposal counts, reduced motion.
2. Appearance slots and per-instance materials/textures; swap and restore.
3. Attachment nodes and modular clothing/accessories (also attaches NPC `extras`).
4. Shared animation library and compatibility validation, against LAI-09's rig spec.
5. NPC and player adoption behind the existing loader (existing characters unchanged), then
   perf (budget per instance, texture reuse) and the two-NPC demo.

Steps 1 to 3 do not depend on LAI-09's contracts and can start now. Step 4 waits for them.

## Constraints kept

No new dependency, no change to the NPC contract or Django models without LAI-09's contracts,
no touch of `main`, `integration/nge-phase3` or the owner's QA baseline, child data never in
logs, appearance never affects scoring, movement or difficulty.
