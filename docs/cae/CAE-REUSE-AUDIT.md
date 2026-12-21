# CAE-01 reuse audit (LAI-09, 2026-12-20)

Baseline `integration/deep-space-nine` @ `f9c676b9`. Read-only; no code changed. ADR-097 (reserved by draft PR #568).
Rule: extend what exists; no competing implementation. Everything below was read in this worktree.

## What exists and who owns it

| Capability | Where | CAE decision |
|---|---|---|
| Player avatar identity (6 fixed keys FOX..MERMAID), model, scale, facing offset, `animation_map`, colour materials, attach points, DRAFT/AVAILABLE/DISABLED, placeholder fallback | `lai/apps/avatars` (`PlayerAvatar`, `services.child_avatar`, `validation`, contract-mirror test) | **Extend.** Stays the child-facing identity table. Gains an optional rig and appearance reference. Keys and `ChildProfile.avatar_key` unchanged. |
| NPC identity and models: `NpcCharacter`, `NpcModelVariant` (model asset, pinned version, portrait, `animation_map`, availability), `NpcVariantAsset` (extras with `attach_point`), releases | `lai/apps/npcs` (NBDE owns behaviour/dialogue) | **Extend, never fork.** Variant gains an optional rig and appearance reference. NBDE keeps behaviour, dialogue and personality. |
| Animation state vocabulary and fallbacks (`ANIMATION_STATES`, `ANIMATION_FALLBACKS`) and the player state set (`PLAYER_ANIMATION_STATES`, `DEFAULT_CLIPS`) | `npcs/vocabulary.py`, `avatars/vocabulary.py` (two lists, mirrored in React) | **Unify** as one semantic-state table in the CAE contract, with both existing lists as views of it. |
| Rig/skin/clip validation (17 semantic joints, profiles `d21-test-rig` and `mixamo`, 60 joints, 4 weights, loop seams, root motion, texture budget) | `lai/apps/assets/rig_validation.py` (DH-3, 745 lines), run inside `validate_model` | **Reuse as the validator core.** The Rig Registry wraps it. LAI-Humanoid-v1 is a registered rig whose joint map is a profile here. |
| Character and animation standard (D21: skeleton, clips, retargeting, non-humanoid exceptions) | `docs/adventures/character-animation-standard.md` | **Source of truth for LAI-Humanoid-v1.** The rig spec formalises it; nothing in it is contradicted. |
| Asset files, versions, licensing, publish | `apps.assets`, `apps.catalog.ContentAsset` | **Asset Library owns files.** CAE stores references only. |
| Publication workflow | `apps.cape` (`ContentRegistryEntry`, batches, previews, dependency edges) | **CAPE owns publication.** CAE registers its content kinds with CAPE; no second workflow. |
| Runtime: animator (state to clip, crossfade, procedural fallback), loader (asset library, bundled fallback), model cache (lease, skeleton-safe clone, disposal) | `react/src/features/npc-manager/{animation/npcAnimator.ts, api/npcModelLoader.ts, engine/npcModelCache.ts}` | **LAI-10 reuses and extends.** `disposeObjectResources` and `ownedSkeletons` are the isolation primitives. |
| Player runtime: facing, placeholder, attachment slots, asset ids | `react/src/features/island-map/three/playerAvatar.ts`, `playerAvatarCatalog.ts`; engine port `game/src/character/avatar.ts` (`AvatarDefinition`, `AVATAR_SOCKETS`, `AvatarLoaderPort`) | **LAI-10 owns.** Engine stays React-free (ADR-020). |
| Child look (colours) | `react/src/features/island-map/avatarAppearance.ts` | **Fallback only.** Used when no appearance is configured. |
| Finn designer spec | `docs/FINN_DESIGNER_SPECIFICATION.md` (Proposed) | **Input** to LAI-Humanoid-v1 finalisation. |

## Gaps (what is genuinely new)

1. No Rig Registry: rig identity is implicit in a profile name and a model's joints.
2. Appearance is whole-model only: no skins, tones, hair, faces, clothing, accessories, outfits or seasonal variants.
3. One rig per character, never shared: no shared animation library across rigs, no compatibility check between a clip set and a rig.
4. Two attachment-slot vocabularies: `hand_left` (Python and `playerAvatarCatalog.ts`) versus `hand.left` (`game/src/character/avatar.ts`).
5. Avatar selection is one string, with no server-validated options, unlocks, preview or reset.
6. No content kinds for CAE in CAPE.

## Existing cards (reuse, do not duplicate)

#132 JMP-01c and #134 JMP-01e (GLB avatar models; their work is the `avatars` app, and the content is Finn/art), #99 AUTH-02 (family login and avatar selection; selection UI it needs is consumed from CAE), #77 AP-08 (Explorer customisation; becomes CAE player customisation), #465 GE-MIG-07, #246 T246 (dependency registry for NPCs and avatars; already `avatars/dependencies.py`), #127 and #217 (camera and animation, owned by the game engine), #139. Trello edits are listed as a plan in `CAE-CONTRACTS.md` section 9 and made after review.

## Risks

- Baseline checks on `f9c676b9` show two CI failures (LAI-13 is investigating). No CAE PR relies on them.
- `PlayerAvatar` has a CHECK constraint on the six keys; extra identities need a migration, which is deliberately out of scope for P0.
