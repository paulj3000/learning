# CAE-03 audit: existing admin, avatar picker and cards (LAI-11, 2026-12-20)

Branch `feature/CAE-03-avatar-management` at baseline `f9c676b9` (integration/deep-space-nine). Read-only audit; no application code changed. Nothing here is Owner QA acceptance. Build waits for LAI-09's contracts (ADR-097, `LAI-Humanoid-v1`, Rig Registry, appearance registry).

## 1. What exists and is reused (extend, do not duplicate)

| Area | Where | What it does today | CAE-03 use |
|---|---|---|---|
| Player avatar catalogue | `lai/apps/avatars` (`PlayerAvatar`, ADR-057, `docs/PLAYER_AVATAR_ASSETS.md`) | Six fixed identity rows (FOX, OWL, OTTER, DRAGON, ROBOT, MERMAID), each pointing at a published model in the Asset Library: pinned version, scale, facing, `animation_map`, `customization` JSON (`colorMaterials`, `attachPoints`), thumbnail, DRAFT/AVAILABLE/DISABLED status | The base layer. Keep identity keys and back-compat; extend, do not replace |
| Admin for it | `avatars/admin.py` | Readiness check, clip list, effective clip map, "children receive" preview from the same function the API uses, link to the Asset Library preview, `make_available` / `disable` gated by `avatars.publish_playeravatar`, no add or delete | Becomes one section of the Character and Avatar Manager |
| Served answer | `avatars/services.py` (`describe`, `child_avatar`), `GET children/<id>/avatar/` (`ChildScopedAPIView`, parent bearer only, game-runtime cookie deliberately excluded) | Only AVAILABLE rows whose model resolves to a PUBLISHED version; otherwise the placeholder | Extend the answer with appearance data; keep published-only and child scoping |
| Contract mirror | `avatars/vocabulary.py` mirrors `playerAvatarCatalog.ts` (`test_contract_mirror.py`) | Animation states (8), attachment slots (head, back, hand_left, hand_right, feet), colour roles (body, accent) | Reconcile with CAE's semantic animation list (adds talk, wave, point, think, sit, climb, swim, pick-up) through LAI-09's contract |
| NPC characters | `lai/apps/npcs` (`NpcCharacter`, `NpcModelVariant`, `NpcVariantAsset`, `admin_characters`, `admin_animation`, `animation_inspection`, releases) | Variants with `animation_map`, asset links, validate/publish/rollback/retire through `NpcRelease` | NPC appearance assignment must go through variants and releases, not a second path (NBDE owns behaviour) |
| Rig validation | `lai/apps/assets/rig_validation.py` (D-H3), `docs/FINN_DESIGNER_SPECIFICATION.md` (Proposed) | 17 semantic joints, skin and clip checks, profiles `d21-test-rig` and `mixamo` | Rig compatibility info in the admin reads these findings; `LAI-Humanoid-v1` comes from LAI-09 |
| Publishing | `lai/apps/cape` (`ContentRegistryEntry`, `PublicationBatch`, `PreviewSession`, `ContentDependencyEdge`, engine registration in `contracts.py`) | Registry, batches, isolated preview, cross-engine dependency edges | Approval and publish for appearances and outfits go through CAPE; register a CAE engine, do not build a parallel workflow |
| Dependency registry | `avatars/dependencies.py`, `assets/dependencies.py` (#246) | Blocks retiring an asset while an avatar or NPC uses it | Add skin, outfit and accessory references to the provider |
| Seasons | `lai/apps/seasons` (`SeasonalEvent`) | Seasonal events | Seasonal appearance config references these events, not a new calendar |
| Child state | `ChildProfile.avatar_key` (`users/models.py:202`), `ChildGameplaySettings` (`game_sessions`, ADR-033/077; owner decision 2026-12-05: a child session may write only its own narrow field) | A parent picks one of six keys in `ChildProfileForm`/`AVATAR_OPTIONS`; per-child settings exist | Persist the look on the child profile side (own table, `ChildOwnedModel`), child may write only own allowed choice; deny by default |
| Unlock interfaces | `inventory` (`InventoryItem`, `GrantedRule`), `progression` (`WorldChange`, `WorldState`), `quests` (QPE) | Server-side grants and world changes | Cosmetic unlocks consume these; no new reward path |
| Client avatar | `react/src/features/player-avatar/playerAvatarSource.ts`, `island-map/avatarAppearance.ts`, `three/playerAvatarCatalog.ts` | Loads the published model by asset ref, placeholder fallback, colours on cloned materials, attach points | Runtime composition is LAI-10's; CAE-03 supplies the picker UI and the data |

## 2. Gaps (what CAE-03 must add)

1. No admin page lists rigs, skins, outfits, accessories or NPC appearances together. Only the six player rows and NPC variants exist, in separate places.
2. No model for skins, clothing, accessories, outfits, seasonal variants or per-child look. `customization` JSON only holds colour roles and attach points, with no ownership, unlock or approval.
3. No child-facing customization UI. The only choice is the parent's six-key pick at profile creation. The 3D preview is not built.
4. No unlock path for cosmetics. No ownership table.
5. No production GLBs and no licence rows: every child still sees the placeholder. #132 is Blocked on the owner's art sourcing decision, which is the same blocker as #134. Finn is external; temporary licensed humanoid fixtures come from LAI-10/LAI-09.
6. Persistence and isolation tests for a look do not exist.

## 3. Cards (reuse, do not duplicate)

| Card | List | State | Plan |
|---|---|---|---|
| #132 LAI-JMP-01c (3D GLB avatars) | Blocked | Catalogue, API, renderer, doc merged via #28's commits in #44 `09bf988e`. No GLB, no licence rows. The art decision is pending | Keep as the art and catalogue card; CAE-03 builds on it. Note the dependency |
| #134 LAI-JMP-01e (production avatar models) | Backlog | Art deliverable (60 bones or fewer, Idle/Walk/Jump, attachment nodes) | Overlaps Finn and `LAI-Humanoid-v1`; reconcile the spec so there is one rig contract |
| #99 LAI-AUTH-02 (family login, avatar selection) | Backlog | Deferred by the owner on 2026-11-27 (independent child sign-in replaced it); nothing built | Not CAE scope; only "avatars shown on child selection" touches it |
| #77 AP-08 (Explorer avatar customization) | Backlog | The only card for cosmetic selection with ownership and unlock rules; nothing built | Becomes the player-customization epic under CAE; reuse it, do not open a duplicate |
| #246 Dependency registry | Owner QA | Merged; avatars are already a provider | Extend the provider for the new references |
| #366/#367 (camera_view sync) | Blocked | Sets the precedent for a narrow child-writable setting | Same pattern for the child's look |

## 4. Constraints carried into the design

- Curated, approved and published assets only. No uploads, no marketplace, no real-money purchases, no manipulative rewards, no timers (CLAUDE.md, #132, #77).
- A look never changes scoring, movement, difficulty or any gameplay.
- Parent token only, as today. A child session, if added, writes only its own look from the list of unlocked choices.
- Deny by default, no child PII in logs, one child's look never reaches another.
- Existing six avatars keep working with no conversion.
- Desktop and mobile width; keyboard and screen-reader operable; reduced motion; no colour-only cues; large touch targets.

## 5. Proposed CAE-03 work plan (starts when LAI-09 publishes the contracts)

1. **Now (no dependency on the contracts):** this audit. Test DB `lai_lai11_cae`. Report.
2. **Admin (P1):** one Character and Avatar Manager that extends the existing `PlayerAvatar` and NPC variant admins. It adds read-only rig info, clip preview, a "children receive" preview, a skin/outfit/accessory list, attachment config and NPC appearance assignment, with approval and publish via CAPE and rollback.
3. **Player customization (P1):** a curated picker with a preview before confirm, a default and a reset, persistence in a `ChildOwnedModel` with a server-validated choice, and the same look in every realm.
4. **Unlockables and seasonal (P2):** grants through inventory/progression/QPE interfaces, and appearances tied to `SeasonalEvent`.
5. Tests per brief: persistence, child isolation, unauthorized selections, unlock validation, published-only, invalid-asset rejection, back-compat, accessibility. Targeted by path only.

## 6. Questions for LAI-09 and the manager

1. Contract shape: appearance, skin, outfit and accessory definitions, rig id and compatibility result, and where the child's selection lives. Is it a new CAE model or a field on `PlayerAvatar`/`ChildProfile`?
2. Does `LAI-Humanoid-v1` replace the `d21-test-rig` profile and the 17 semantic joints, or extend them?
3. Is the CAPE engine registration for CAE LAI-09's or mine?
4. Art decision (owner): CC0 sourcing or commission for the six avatars. Until then, curated options are limited to colours and temporary fixtures.
5. Should a child be allowed to change their own look, or parent-only first? Recommend a child session may change its own look among unlocked, published options, following the `camera_view` precedent.
