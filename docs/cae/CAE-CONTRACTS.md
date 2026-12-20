# CAE contracts, LAI-Humanoid-v1 and file ownership (cae.v0, PROVISIONAL)

Owner LAI-09. Consumers: LAI-10 (runtime), LAI-11 (admin and player UX), LAI-14 (review). Status: provisional until
LAI-14 reviews and Finn is inspected. Changes after publication go through LAI-09 and are announced to all three.
Nothing here is Owner QA acceptance. ADR-097 (reserved, PR #568) carries the decision text.

## 1. Principles

- **Appearance is separate from identity.** `NpcCharacter` and `PlayerAvatar` keep who a character is. CAE adds how it looks and which rig it uses.
- **Optional and additive.** Every new reference is nullable. A character with no rig and no appearance renders exactly as today (whole-GLB variant). No conversion is needed.
- **Reuse owners.** Files, versions and licences: Asset Library. Publication: CAPE. Behaviour and dialogue: NBDE. Movement and collision: Game Engine. CAE owns appearance, rig compatibility, animation assets and customisation.
- **Server authority.** Children receive only approved and published assets. The client never chooses an appearance it was not offered. Selection is validated by the server against what the child may use.
- **No gameplay effect.** Appearance never touches scoring, movement, difficulty or progression. A test asserts this.
- **Flag.** `LAI_CAE_ENABLED`, default off. Off means today's behaviour exactly.

## 2. Semantic animation states (one table)

Union of `npcs/vocabulary.ANIMATION_STATES` and `avatars/vocabulary.PLAYER_ANIMATION_STATES`. Names are frozen.

`idle walk run jump fall land talk wave point celebrate laugh sad think interact sit climb swim pickup`

| Class | States |
|---|---|
| Required for every rig | `idle` |
| Required by role | NPC talkable: `talk`. Walking NPC: `walk`. Player: `walk`, `jump`. |
| Optional | every other state; absent ones use `ANIMATION_FALLBACKS`, then `idle`, then procedural motion |
| New in cae.v0 (optional, no clip required) | `sit climb swim pickup` (fall back to `idle`) |

State to clip names stay as in `character-animation-standard.md` section 4. Clip names are per rig version; a rig version declares its clips and which state each plays.

## 3. Rig Registry (contract)

`Rig` (key, display name, kind `humanoid|animal|dragon|robot|creature`, status) and `RigVersion` (rig, integer version, `spec` JSON, status `DRAFT|APPROVED|RETIRED`, validation report, content hash, created by).

- **`spec` fields:** semantic joints (name to file joint name), required and optional joints, rest pose (`T|A`), height range (m), up axis, forward axis, unit scale, socket map (section 5), clip vocabulary with required and optional clips, mesh and material rules (section 6), and the animation-library key it uses.
- A `RigVersion` is immutable once `APPROVED`. A fix is a new version. Existing characters keep the version they were validated against.
- Not every rig is humanoid. A non-humanoid rig declares its own joint list and required states; section 4 applies only to `humanoid` rigs (the standard's section 7 exception).
- **Validation** reuses `assets.rig_validation.check_rig`. Registry validation adds: rig-to-model joint map complete; rig-to-clip-set coverage (required states present); no duplicate semantic joint; socket targets exist. Output is a typed report `{code, severity, subject}` and never echoes joint or mesh names into logs.

## 4. LAI-Humanoid-v1 (PROVISIONAL rig spec)

Not permanently approved until Finn is inspected. Until then it is the contract LAI-10 and LAI-11 build against, with licensed temporary humanoid fixtures.

| Item | Rule |
|---|---|
| Skeleton version | `LAI-Humanoid-v1`, `spec_version` 1 |
| Required joints (17) | `hips spine chest neck head leftUpperArm leftLowerArm leftHand rightUpperArm rightLowerArm rightHand leftUpperLeg leftLowerLeg leftFoot rightUpperLeg rightLowerLeg rightFoot` (the D21 semantic joints, each exactly once) |
| Hierarchy | `hips` is the single root joint. `spine` > `chest` > `neck` > `head`. Arms are children of `chest`, legs of `hips`. Each limb is a chain upper > lower > end. |
| Optional joints | `leftToe rightToe leftShoulder rightShoulder jaw leftEye rightEye` and fingers (`<side><Finger><1..3>`), twist joints, tail. They never replace a required joint. |
| Joint names in file | Never renamed. The rig version stores a joint map from semantic name to file name; the `mixamo` and `d21-test-rig` profiles in `rig_validation.PROFILES` are the first maps. A Finn profile is added after inspection. |
| Rest pose | T-pose or A-pose, stated in the spec. Arms within 45 degrees of horizontal. |
| Units and axes | Metres, +Y up, character faces +Z, right-handed, origin between the feet, feet at y = 0. Armature scale 1; import scale baked in. |
| Scale and height | 1.2 to 1.5 m for player avatars; NPC height recorded per variant in metres. No non-uniform rest scale. No scale keys on joints. |
| Limits | 60 or fewer joints, 4 or fewer weights per vertex, weights normalised. |
| Attachment sockets | Defined in section 5; resolved from the joint map, so cosmetics need no extra bones. |
| Animation compatibility | A clip set is compatible when every channel targets a joint in the rig and no clip has root motion. Clips are authored for this rig's rest pose; retargeting between rigs is LAI-10's, and only for rigs with the same required joints. |
| Mesh rules | One skinned mesh sharing the skeleton (preferred) or a few that share it. Modular parts are separate skinned meshes bound to the same joint names, one per slot (section 6). |
| Material rules | Named materials. Swappable roles are `body accent skin hair eyes cloth`. No shared mutable material between instances (runtime clones). Texture side 2048 px or less (advisory). |
| GLB export | glTF 2.0 binary, Y-up, +Z forward, no extras the loader does not read, one animation per clip name, no take names such as `Armature\|mixamo.com`. |

## 5. Attachment sockets (single vocabulary)

Canonical socket ids: `head back hand_left hand_right feet`. This is the Python and `playerAvatarCatalog.ts` list.
`game/src/character/avatar.ts` uses `hand.left` and `hand.right`; its adapter maps `hand.left` to `hand_left` and `hand.right` to `hand_right`. A socket maps to a joint plus an offset (position, rotation, scale) in the rig spec. Optional sockets later: `face`, `hip`, `shoulders`.

## 6. Appearance definitions

All rows are versioned and carry `status DRAFT|IN_REVIEW|APPROVED|PUBLISHED|RETIRED`, matching CAPE (`RegistryStatus`).

- `AppearanceDefinition`: key, rig version, kind `WHOLE` (a pre-authored GLB variant) or `COMPOSED`, base mesh asset, default skin, default parts, `slots` allowed, optional `season`.
- `AppearancePart`: key, `slot` (`skin tone hair face top pants shoes hat backpack accessory held`), kind `MESH|TEXTURE|MATERIAL|COLOUR`, asset reference (Asset Library version), `rig_version` it fits, `socket` for attachments, licence reference, `unlock` rule (section 8), status.
- `Outfit`: key, set of parts (one per slot), `season` optional.
- A published appearance may only reference published asset versions of an approved rig. Retiring a part never removes it from a child's saved selection silently: the selection resolves to the default for that slot.
- Existing NPCs and avatars use `WHOLE` appearances created on first read (virtual, no write); nothing is converted.

## 7. APIs (shape; paths finalised in CAE-01 backend PR)

All under `/api/` with the existing auth. Deny by default; a parent reaches only their own child (404 for another family's child, as everywhere else).

| Route | Who | Purpose |
|---|---|---|
| `GET children/<id>/avatar/` | parent for child | current resolved avatar: identity, rig, appearance, parts, placeholder flag. Extends `child_avatar`. |
| `GET children/<id>/avatar/options/` | same | only published, unlocked options per slot |
| `PUT children/<id>/avatar/selection/` | parent for child, or that child's own session (follows the `ChildGameplaySettings` precedent, ADR-033/077) | validated selection; refuses unknown, unpublished, locked or wrong-rig parts; returns the resolved avatar |
| `DELETE children/<id>/avatar/selection/` | same | reset to default |
| `GET play/avatars/<key>/` | child session | published model for an identity (existing; unchanged) |
| Admin (Django Admin and staff API) | group-based | rigs, rig versions, validation, parts, outfits, preview, publish, rollback |

Responses never include another child's data, free text, or identifiers in logs. A selection that fails validation returns a typed error with a child-safe message.

## 8. Selection and unlocks

- Selection persists on a child-owned row (`ChildAvatarSelection`: child, identity key, appearance key, parts by slot, `updated_at`), so the look is the same in every realm. Validation runs on write and on read.
- Unlock rule on a part: `FREE`, or `ITEM(<ItemDefinition key>)` via the Inventory read interface, or `QUEST(<quest key>)` via Quest/Progression read interface. CAE reads ownership and completion; it never grants. Cosmetic rewards are granted by existing reward paths.
- Appearance never changes scoring, awards, movement, difficulty or hints. Reward ledger and progression code do not import CAE.

## 9. CAPE and Trello plan

- CAPE kinds registered by CAE: `characters/rig`, `characters/appearance`, `characters/part`, `characters/outfit`. Stable ids `characters/<kind>/<key>`. CAE publishes through CAPE; it adds no workflow.
- Trello (after LAI-14 reviews this contract): update DS9-00 (#481) to seven engines; create the CAE-00 epic; create tickets only for gaps in the audit, and attach the existing cards (#132 #134 #99 #77 #465 #246 #127 #217 #139) instead of duplicating.

## 10. File ownership

| Area | Owner | Notes |
|---|---|---|
| `lai/apps/characters/` (new): Rig Registry, rig versions, appearance, parts, outfits, selection service, migrations, CAPE registration | LAI-09 | one migration chain; no edits to other apps' migrations |
| `lai/apps/avatars/` | LAI-09 (backend); LAI-11 reads | additive nullable references only |
| `lai/apps/npcs/` model fields for rig and appearance | LAI-09 (two nullable FKs and a migration); NBDE owns the rest of the app | no change to dialogue, behaviour or releases |
| `lai/apps/assets/rig_validation.py` | Asset Library owns; LAI-09 imports, adds only through a function it exports | no behaviour change to existing checks |
| `lai/apps/characters/api` and serializers | LAI-09 | LAI-11 consumes |
| `game/src/character/` | LAI-10 | engine stays free of React, Django clients and AWS |
| `react/src/features/npc-manager/{animation,api,engine}` and `island-map/three/playerAvatar*.ts` | LAI-10 | extend; do not fork the animator, loader or cache |
| `react/src/features/characters/` (new): Character and Avatar Manager, player customisation UI | LAI-11 | |
| Django Admin registration for CAE models | LAI-11 (admin classes); LAI-09 (models) | |
| `docs/cae/`, `docs/status/cae/` | LAI-09 (contracts, ADR); each lead adds its own status file | |
| Reviews, independent test runs, cross-engine matrix | LAI-14 | |

Shared files (`docs/DECISIONS.md`, `docs/IMPLEMENTATION_STATUS.md`, `lai/config/settings/base.py`, `lai/config/urls.py`): touch only your own lines and keep the diff to a single hunk.

## 11. Test obligations (by owner)

LAI-09: rig and clip compatibility, registry versioning and immutability, validation report, appearance publish and rollback, selection validation (unknown, unpublished, locked, wrong rig), per-child persistence, child isolation (404), unauthorised writes, cosmetic unlock validation, no import of CAE by scoring or progression, migrations forward and backward, existing NPC and avatar behaviour unchanged with the flag off.
LAI-10: shared playback across two rigs, independent instances (no texture or material leakage), disposal, missing-asset fallback, clothing and attachments, reduced motion.
LAI-11: admin and player flows, accessibility, isolation. LAI-14: independent runs.

## 12. Open questions for the owner or LAI-14 (none block P0)

1. Extra player identities beyond the six keys (CHECK constraint and `ChildProfile.avatar_key`) are out of scope for P0.
2. `sit climb swim pickup` have no clips in the standard; adding clip names is a standard change.
3. Finn acceptance only after real assets are inspected. Nothing here claims it.

## 13. Decisions after LAI-11's questions (2026-12-20)

1. **Where a look lives:** a new child-owned model `characters.ChildAvatarSelection` (owner LAI-09). Not a field on `PlayerAvatar` or `ChildProfile`. A child session may write only its own row, only from the child's unlocked and published options.
2. **Model names (ADR-097):** app `lai/apps/characters`; models `Rig`, `RigVersion`, `AppearanceDefinition`, `AppearancePart`, `Outfit`, `ChildAvatarSelection`. Accessories and skins are `AppearancePart` rows (slot `accessory`, `skin`). Each part serves its rig id, a stored compatibility result (`{ok, issues:[{code,severity,subject}]}` from the registry validator) and its attachment socket. LAI-11 reads the stored result and never recomputes it.
3. **Vocabulary:** extended, not replaced. States are the union in section 2 (the 8 player states remain valid). Sockets stay the 5 canonical ids. Colour roles extend `body accent` with `skin hair eyes cloth`. The existing Python and TypeScript mirror tests are extended.
4. **LAI-Humanoid-v1 does not supersede** `d21-test-rig` or the 17 semantic joints. The 17 joints are its required set. `d21-test-rig` and `mixamo` stay as joint-map profiles; a `finn` profile is added after inspection.
5. **CAPE registration** in `cape/contracts.py`: LAI-09 (kinds `characters/rig|appearance|part|outfit`). LAI-11 routes approval and publish through CAPE.
6. **Dependency provider:** LAI-09 extends `avatars/dependencies.py` for the new references.
