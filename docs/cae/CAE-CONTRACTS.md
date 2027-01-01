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

`Rig` (key, display name, kind `humanoid|animal|dragon|robot|creature`, status) and `RigVersion` (rig, integer version, `spec` JSON, status `DRAFT|APPROVED|ARCHIVED`, validation report, content hash, created by).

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
| Hierarchy | `hips` is the single root joint. `spine`, `chest`, `neck`, `head` are descendants in that order. An arm chain (upper > lower > hand) descends from `chest` through any number of optional intermediate joints (a shoulder or clavicle is allowed, as in Mixamo `Spine2 > Shoulder > Arm`). A leg chain descends from `hips`. Checked by ancestry, not by direct parent. |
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
| GLB export | glTF 2.0 binary, Y-up, +Z forward, no extras the loader does not read, one animation per clip name. Take names such as `Armature\|mixamo.com` are refused for new `LAI-Humanoid-v1` assets only; existing Mixamo NPC clips keep working unchanged. |

## 5. Attachment sockets (single vocabulary)

Canonical socket ids: `head back hand_left hand_right feet`. This is the Python and `playerAvatarCatalog.ts` list.
`game/src/character/avatar.ts` uses `hand.left` and `hand.right`; its adapter maps `hand.left` to `hand_left` and `hand.right` to `hand_right`. A socket maps to a joint plus an offset (position, rotation, scale) in the rig spec. Optional sockets later: `face`, `hip`, `shoulders`.

## 6. Appearance definitions

All rows are versioned and carry a CAPE `RegistryStatus` value (`NOT_STARTED DRAFT IN_REVIEW APPROVED PUBLISHED ARCHIVED`). "Retired" below means `ARCHIVED`. `RigVersion` uses the same set (`DRAFT APPROVED ARCHIVED`; `APPROVED` is immutable).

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
| `GET children/<id>/avatar/options/` | same | only published, unlocked options per slot. Each option is `{key, label, locked, lockedHint, part}`; `part` is `{kind, ref, colour, socket}`, the same fields as a served part without slot and key, so a picker can preview an unsaved choice. Additive and read-only; locked parts are not offered, so none of their data is sent (revision 3 of `cae.v0`). The answer also carries `appearance`, the same document as `GET avatar/` for the child's effective selection, only when a composed appearance is published (so the parent-token picker can draw its base look) |
| `PUT children/<id>/avatar/selection/` | parent token only in P0 (see section 14, B5) | validated selection; refuses unknown, unpublished, locked or wrong-rig parts; returns the resolved avatar |
| `DELETE children/<id>/avatar/selection/` | same | reset to default |
| `GET play/avatars/<key>/` | child session | published model for an identity (existing; unchanged) |
| Admin (Django Admin and staff API) | group-based | rigs, rig versions, validation, parts, outfits, preview, publish, rollback |

Responses never include another child's data, free text, or identifiers in logs. A selection that fails validation returns a typed error with a child-safe message.

## 8. Selection and unlocks

- Selection persists on a child-owned row (`ChildAvatarSelection`: child, identity key, appearance key, parts by slot, `updated_at`), so the look is the same in every realm. Validation runs on write and on read.
- Unlock rule on a part: `FREE`, or `ITEM(<ItemDefinition key>)` via the Inventory read interface, or `QUEST(<quest key>)` via Quest/Progression read interface. CAE reads ownership and completion; it never grants. Cosmetic rewards are granted by existing reward paths.
- Appearance never changes scoring, awards, movement, difficulty or hints. Reward ledger and progression code do not import CAE.

## 9. CAPE and Trello plan

- CAPE engine `cae` (contract `cae.v0`) registers kinds `rig-version`, `appearance-definition`, `appearance-part`, `outfit`. Stable ids are `cae/<kind>/<key>` (a rig version's key is its id). Status moves are made only by `characters/publishing.py`, which mirrors each move into CAPE's registry entry; CAPE's revision workflow is tied to catalog revisions, so CAE adds no second workflow.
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

1. **Where a look lives:** a new child-owned model `characters.ChildAvatarSelection` (owner LAI-09). Not a field on `PlayerAvatar` or `ChildProfile`. Who may write it is settled in section 14 (B5): the parent token only, in P0.
2. **Model names (ADR-097):** app `lai/apps/characters`; models `Rig`, `RigVersion`, `AppearanceDefinition`, `AppearancePart`, `Outfit`, `ChildAvatarSelection`. Accessories and skins are `AppearancePart` rows (slot `accessory`, `skin`). Each part serves its rig id, a stored compatibility result (`{ok, issues:[{code,severity,subject}]}` from the registry validator) and its attachment socket. LAI-11 reads the stored result and never recomputes it.
3. **Vocabulary:** extended, not replaced. States are the union in section 2 (the 8 player states remain valid). Sockets stay the 5 canonical ids. Colour roles extend `body accent` with `skin hair eyes cloth`. The existing Python and TypeScript mirror tests are extended.
4. **LAI-Humanoid-v1 does not supersede** `d21-test-rig` or the 17 semantic joints. The 17 joints are its required set. `d21-test-rig` and `mixamo` stay as joint-map profiles; a `finn` profile is added after inspection.
5. **CAPE registration** in `cape/contracts.py`: LAI-09 (engine `cae`, kinds `rig-version|appearance-definition|appearance-part|outfit`). LAI-11 routes approval and publish through CAPE.
6. **Dependency provider:** LAI-09 extends `avatars/dependencies.py` for the new references.

## 14. Revision 2 (answers to LAI-14's review, 2026-12-20)

**B1 Status.** Section 6 now uses CAPE's `RegistryStatus` values; `RETIRED` is `ARCHIVED`. `RigVersion` uses the same set.

**B2 One publication authority per kind.** A child receives an item only if every gate passes. CAPE is the publication workflow and the single authority for new CAE kinds; the two older gates are kept for existing content and are checked, never replaced.

| Kind | Decides publication | Also checked on every child response |
|---|---|---|
| Rig, RigVersion | `publishing.approve_rig`, mirrored to CAPE (`cae/rig-version/<id>`), `APPROVED` | not served to children directly |
| Part, Outfit, composed Appearance | `publishing.publish`, mirrored to CAPE (`cae/appearance-part`, `outfit`, `appearance-definition`), `PUBLISHED` | rig version approved; asset version published (Asset Library); unlock rule; flag |
| Whole-GLB NPC variant (existing) | `NpcRelease` (unchanged) | asset version published; variant availability |
| Player identity model (existing) | `PlayerAvatar.status AVAILABLE` and `publish_playeravatar` (unchanged) | asset version published |
The child API is tested against each gate: one test per row where the gate is closed and the item is refused.
`LAI_CAE_ENABLED` off bypasses none of the old gates: the whole-GLB NPC variant and player identity rows keep `NpcRelease` and `PlayerAvatar.status` exactly as today, and each has a gate-closed test with the flag off as well as on.

**B3 Hierarchy and validation strictness.** Shoulders and other intermediate joints between `chest` and the arm are allowed (ancestry rule in section 4). Registry validation is stricter than `check_rig`, in two tiers: for a new `LAI-Humanoid-v1` asset, a missing required joint, a duplicate semantic joint, a broken ancestry, or a clip target outside the rig is a **reject**; for a legacy asset (existing NPC or avatar on the `mixamo` or `d21-test-rig` profile, no rig registered) the same findings are **warnings** and nothing is blocked. `check_rig`'s own errors (`skin_*`, `clip_target_missing`) stay blocking as today.

**B4 Player customisation and non-humanoid identities.** P0 customisation covers humanoid-compatible identities only. Every part declares the `rig_version`(s) it fits; the options API offers a part only if it fits the child's identity rig. A child whose identity has no registered humanoid rig (for example Dragon) keeps their whole model plus the existing colour roles, and sees no part options until a rig for that identity is registered. Extra identities stay out of scope (section 12).

**B5 Who writes the selection.** Parent token only in P0. A child session writes nothing: the game-runtime cookie stays excluded from the avatar routes. Child-session writes (the `camera_view` precedent) require an explicit owner decision; if wanted, the manager escalates. This replaces the child-write line in section 13.1 and I am telling LAI-11.

**B6 Ownership and erasure.** `ChildAvatarSelection` derives from `ChildOwnedModel` (no second child-owned base, CLAUDE.md section 20) and cascades with the child. Tests: erased with the child; never present in another family's response.

**N1** Migration leaf for `avatars`, `npcs` and `characters` is named in the first migration PR on top of the DS9 leaf. `makemigrations --check` must be clean and the chain reversible. The CAE migrations go on LAI-13's NGE and DS9 ordering matrix.
**N2** ADR-097 carries the one-line justification under the ADR-033 one-backbone rule: the characters app stores rig and appearance references no existing app holds. Added to the ARCHITECTURE app list in the backend PR.
**N3** `RigVersion` immutability is enforced: a model `save` guard once `APPROVED`, a stored `content_hash` of the spec JSON checked on read, and a test for both.
**N4** `game/src/character/avatar.ts` defines `head hand.left hand.right back` only. LAI-10 extends `AVATAR_SOCKETS` with `feet` (and the adapter maps `hand.left` to `hand_left`). This is part of the contract.
**N5 Runtime budgets (provisional, advisory until measured by LAI-10):** at most 1 part per slot per character; 12 parts per character; 30,000 triangles and 12 draw calls per character; 8 MB decoded texture memory per instance; 2048 px texture side; 8 simultaneous composed characters in view. LAI-10 may propose changes with measurements.
**N6 Unlock reads.** One adapter, `characters/unlocks.py`, is the only code that reads inventory and quest state. It uses the read functions LAI-11 audited (inventory items granted by `GrantedRule`, and `WorldState`); the backend PR names the exact functions. An import-direction test asserts `scoring`, `progression`, `inventory` and `quests` do not import `characters`.
**N7 WHOLE appearance keys** are derived, not stored: `whole:npc:<NpcModelVariant pk>` and `whole:avatar:<PlayerAvatar avatar_key>`. A saved selection may reference them, and they resolve through the existing variant or avatar row.
**N8** The spelling is `pickup` everywhere.
**N9 Flag matrix.** With `LAI_CAE_ENABLED` off the behaviour equals today's. Tested under each NGE mode M0 to M3 (nge.v0 section 12).

**Backend PR checklist (from LAI-14):** the PR description names the migration leaf for `avatars`, `npcs` and `characters`, the exact inventory and quest read functions used by `characters/unlocks.py`, and the first run of the import-direction test (it must fail when a forbidden import is added, then pass).

## 15. Publication workflow decision (ADR-097 exception, owner decision 2026-12-20)

**Question.** CAPE is the contracted publication authority, but its machinery (review workflow, `PublicationBatch`, preview isolation, revision history) runs on `catalog.ContentRevision`. CAE rows (appearance definitions, parts, outfits, rig versions) have a `status` column and no revisions.

**Option A (chosen for P0).** `characters/publishing.py` is a small fixed-move state machine that mirrors every move into CAPE's `ContentRegistryEntry` (`cae/<kind>/<key>`). Recorded as an exception to CLAUDE.md section 20 with these limits and safeguards:

- One writer of `status`: a model-level guard on appearances, parts and outfits refuses a status change on save, `update`, `bulk_update` or `bulk_create` unless it comes from `publishing` (rig versions keep their own guard). A scanner test fails if another module writes `status`. The Django Admin form cannot change it either.
- Content is frozen once APPROVED or PUBLISHED (fields and the rig-version and outfit-part sets). To edit: roll back, reopen to DRAFT (publish permission), edit, resubmit for review.
- Append-only `CaeStatusEvent` (stable id, from, to, actor, content hash). Rigs are recorded too.
- Minimal rollback: `revert_to(current, previous)` withdraws the published row and republishes a previous approved row of the same slot in one transaction, with two audited events. Needs the publish permission and every readiness guard.
- Not provided: content history beyond the event log, restore of arbitrary earlier content, batch publish, preview isolation.

**Option B (follow-up, Trello card #585 "CAE-14").** Model CAE kinds as `ContentRevision` kinds (ADR-047) and publish through CAPE. Gives revisions, restore, batch publish and preview isolation, and removes the exception. Estimate (LAI-09, rough): 8 to 12 working days for one engineer, mostly (1) a revision body schema and importer per kind, (2) moving the freeze, guards and `selection` readers onto published revisions, (3) migrating `CaeStatusEvent` history, (4) admin and API changes for LAI-11, (5) a second review round with LAI-14. Risk: it touches `catalog` and the child-facing selection path after LAI-10 and LAI-11 have built on A, so it should land before their final merge or be deferred until after the mid-February 2027 target. Recommendation: stay on A for P0.

## 16. Answers to LAI-10 (socket offsets, joint map, vocabulary, clip source; 2026-12-20)

All of these are optional additions to `LAI-Humanoid-v1` (`cae.v0` stays provisional); an existing spec without them stays valid, and they are inside the content hash.

1. **Socket offsets.** `spec.socket_offsets`: socket id (declared in `spec.sockets`) to `{position: [x,y,z] metres, rotation: [x,y,z] Euler degrees, scale: [x,y,z] > 0}`. Each key is optional (defaults 0, 0, 1). Served to the runtime as `rig.socketOffsets`.
2. **Joint map.** `spec.joints` already is the semantic-to-file-name map. The resolved appearance on `GET /api/v1/children/<id>/avatar/` now carries `appearance.rig` with `joints`, `sockets`, `socketOffsets` and `clips`. Finn gets its map when its rig version is approved; the d21 and mixamo profiles remain the fallback in the runtime only.
3. **Vocabulary.** `sit climb swim pickup` stay in `characters.vocabulary.ANIMATION_STATES` (18 states). `npcs.vocabulary.ANIMATION_STATES` was 13 and became 18 with D4 (GitHub PR #635, the five names `interact sit climb swim pickup`): the NPC and the react npc-manager TS lists moved together and `test_vocabulary.py` pins that they equal the CAE table. The shared library keys by the CAE list and mirrors it in `game/src/character` with its own mirror test against `characters.vocabulary`.
4. **Clip set.** `spec.clips` carries `required`, `optional`, `names` (state to clip name inside the file, default: the state name) and `library_ref` (the Asset Library id of the shared animation GLB for this rig). The file is served like any model by the asset resolver; the runtime receives `rig.clips.libraryRef` and loads it through the existing asset client. Clip files are Asset Library assets, versioned and licensed there.

## 17. Child avatar customisation (owner decision 2026-12-30, ADR-097; supersedes B5 for these routes)

A child may change their own look from their own child session (ADR-075, `X-LAI-Child-CSRF`) only while the parent has switched `ChildProfile.avatar_customization_enabled` on. The switch is off by default. The game-runtime cookie is never accepted.

| Route | Parent token | Child session |
|---|---|---|
| `GET avatar/options/` | yes | only while the switch is on |
| `PUT avatar/selection/` `{parts:{slot:key}}` | yes | only while the switch is on |
| `DELETE avatar/selection/` (204) | yes | only while the switch is on |
| `GET`/`PUT avatar/customization/` `{childMayChange: bool}` | yes | never (401) |

- Flag `LAI_CAE_ENABLED` off: 404 for everyone (after authentication). No credential: 401. Another family's child, or a sibling for a child session: 404.
- A child session with the switch off: 403 with the stable code `avatar_customization_off` on all three child routes.
- Options carry `customization: {childMayChange: bool}` for parent and child alike (cae.v0 revision 4, additive).
- The same offered-only validation applies to every write. Last write wins, parent or child; the parent stops child changes by turning the switch off, which does not change the current look.
- `AvatarChangeEvent` records actor (PARENT or CHILD), action (SELECT, RESET, SWITCH_ON, SWITCH_OFF) and time. It holds no part keys and no text, and is not exposed by these routes.
- No uploads, no free text, no effect on scoring, difficulty or progression.
