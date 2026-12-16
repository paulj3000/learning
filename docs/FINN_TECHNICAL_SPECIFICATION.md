# Finn: Technical Specification

> **Finn's creative design is approved by the owner (OD-26), not by this document.** Species,
> look, personality, voice, story role and where Finn appears are the owner's decisions. This
> specification is technical only: it says what any approved design must meet, and it approves
> nothing.

- **Status:** Proposed (docs-only draft for owner review; owner decision OD-26)
- **Owner:** Project owner
- **Last reviewed:** 2026-12-14
- **Related ADRs:** ADR-054, ADR-064, ADR-072 (Accepted); ADR-049 (Proposed)
- **Related tickets:** OD-26, OD-8 (D21), OD-7 (D20), OD-1
- **Canonical sources:**
  - [`docs/adventures/npc-standard.md`](adventures/npc-standard.md);
  - [`docs/adventures/asset-standard.md`](adventures/asset-standard.md);
  - [`docs/adventures/character-animation-standard.md`](adventures/character-animation-standard.md),
    the character skeleton and animation standard (OD-8, D21; #411, merge `810d3ba0`);
  - [`docs/PLAYER_AVATAR_ASSETS.md`](PLAYER_AVATAR_ASSETS.md);
  - [`docs/THREE_WORLD_ASSET_CONVENTIONS.md`](THREE_WORLD_ASSET_CONVENTIONS.md);
  - [`docs/ASSET_LICENCES.md`](ASSET_LICENCES.md).

This document says what Finn must be **technically** so that the owner's creative design can be
built without new architecture. It does not design Finn. Finn's species, look, personality,
voice, story role and where Finn appears are the owner's to approve (OD-26). Every place where
those choices change the technical answer is marked **Owner choice**.

**Finn is not a first-release requirement** (OD-26). Nothing here is scheduled before v1.0, and
nothing in v1.0 waits on it.

## Feature Identifier

`CHAR-FINN-01` (owner decision OD-26, 2026-12-12). Specification due 2026-12-18. Implementation is
post-release (v1.1) unless the owner schedules it earlier.

## Objective

Finn is a future character who must work with the shared engines as they are: the Asset Library
for the model, the NPC Manager for behaviour, dialogue and placement, the speech app for voice,
and the shared skeleton and animation standard (D21) for the rig and clips. Finn needs no new
runtime contract, no new animation vocabulary and no new dependency.

## Business or Educational Value

- A named character the owner has asked for, built to the D21 standard from the start. That is
  what the standard is for: a second humanoid can then reuse Finn's clips without retargeting
  work.
- It proves the D21 checklist end to end on a new character before the Firepeak, North Pole and
  avatar models arrive.

## Owner Choices (creative design)

These are open. The technical consequence of each is given, so the owner can choose knowing the
cost.

| Choice | Options | Technical consequence |
|---|---|---|
| **C1. Body type** | Humanoid, or a creature (for example an animal or a fish) | Humanoid: the D21 skeleton (section R2) and shared clips. Creature: the D21 section 7 exception, with its own joint-map profile; humanoid clips are never retargeted onto it, and states without a natural motion fall back to `idle` |
| **C2. Role** | A: NPC (recommended). B: a second companion beside Chatty. C: a seventh player-avatar identity | A uses only existing systems. B and C change product scope and data (see "Role options"), so each needs its own owner approval and ticket |
| **C3. Speaking** | Voiced (Polly through the speech app), or text-only | Voiced needs a `speech.VoiceProfile` and the ADR-049 path. Text-only needs nothing new |
| **C4. AI-assisted dialogue** | Authored only, or AI-assisted within an approved persona | AI-assisted needs a persona under `npc-standard.md` sections 5 and 6, and authored fallbacks for every line. Authored only needs neither |
| **C5. Where Finn appears** | Which realm, place and adventure | NPC placement is a Django Admin edit (ADR-054 item 4). An adventure that gives Finn a quest role follows that adventure's specification |
| **C6. Source of the model** | Commissioned original, made in-house, or a licensed third-party model | Section R6. A commissioned or in-house original is preferred, because it needs no third-party evidence |
| **C7. Look** | Proportions, palette, clothing | Height range and budgets (R2, R5) apply whatever the look. No weapon props and no combat poses |

## Role options

| | A. NPC (recommended) | B. Companion | C. Player-avatar identity |
|---|---|---|---|
| What exists | NPC Manager: `npcs.NpcCharacter` (the profile of one canonical `catalog.NpcDefinition`), `NpcModelVariant` (model and `animation_map`), dialogue, `NpcPlacement`, releases | One companion, Chatty: `users.CompanionType`, the AI `generateCompanionTurn` route and the speech `COMPANION` kind (CLAUDE.md section 6) | Six identities (`FOX`, `OWL`, `OTTER`, `DRAGON`, `ROBOT`, `MERMAID`), fixed by migration `avatars.0002` |
| New code | None. Staff author Finn in Django Admin | A new `CompanionType` value, companion selection, AI route and safety copy, and the parent explanation for a second companion: a product change | A new `avatar_key` value, a migration, child-profile picker copy and tests: a data change |
| Clips (D21 section 3) | Talkable NPC: `Idle`, `Talk` (required) | As a talkable NPC, plus whatever the companion UI plays | `Idle`, `Walk`, `Jump` (required) |
| Recommendation | **Use this.** It fits OD-26 (not first release) and adds no scope | Only with an owner decision on product scope | Only with an owner decision; the avatar list is a parent-facing choice |

The rest of this document assumes role A. Where B or C differ, it says so.

## Requirements

### R1. One character, one asset

- Finn is one `ContentAsset` of kind `character` in the Asset Library, id `npc-finn` (role A) or
  `player-finn` (role C). The first upload is version 1; later changes are new versions, and a new
  version keeps every clip the asset already declares (`asset-standard.md` section 7).
- Delivered through the Asset Library, not bundled in `react/public/models`. A bundled copy would
  need a manifest entry, a ledger row and the parity test; nothing needs that here.
- Role A: an `NpcModelVariant` references the asset. A release freezes it in `NpcReleaseAsset`.

### R2. Skeleton (humanoid; D21 section 2)

| Requirement | Finn |
|---|---|
| Rig | One humanoid skeleton driving one `SkinnedMesh` (preferred) or a few sharing it |
| Joints | 60 or fewer; at most 4 weights per vertex |
| Required joints | The 17 semantic joints (hips, spine, chest, neck, head; both upper arms, lower arms and hands; both upper legs, lower legs and feet), each exactly once |
| Joint map | Recorded (profile or per-joint) in the model's sourcing record and in `docs/ASSET_LICENCES.md` until the metadata field exists (D21 section 2.2, Proposed) |
| Rest pose | T-pose or A-pose, stated in the joint map |
| Units, axes | Metres, +Y up, facing +Z, origin between the feet, feet at y = 0, armature scale 1 |
| Height | Role A: recorded, chosen to read beside the existing NPCs (about 1.0 to 1.9 m; **Owner choice**, C7). Role C: 1.2 to 1.5 m in game |
| Attachment points | Head, back, both hands and both feet resolvable through the joint map |

A creature Finn (C1) follows D21 section 7 instead: its own rig, its own joint-map profile, the
same clip names and state mapping, and fallbacks for states it cannot perform.

**Note on profiles.** D21 section 2.2 defines the Mixamo skeleton as the first profile and says
the Quaternius character profile is not to be defined until a CC0-verified Quaternius rig exists
(its only model was removed by #419, OD-22). A new profile is added only with a test model. If
Finn's rig comes from a known source, its profile is added with Finn as the test model; otherwise
Finn records a per-joint map. The conforming test rig on `main` is the original rigged test
character (`react/src/test/fixtures/models/rigged-test-character.gltf`, 17 semantic joints).

### R3. Clips (D21 section 3)

| | Required | Recommended |
|---|---|---|
| Role A, talkable NPC | `Idle`, `Talk` | `Wave`, `Point`, `Celebrate`, `ReactHappy`, `ReactConcerned`, `Walk` |
| Role A, walks around | add `Walk` | `Run` |
| Role C, player avatar | `Idle`, `Walk`, `Jump` | `Fall`, `Land`, `Run`, `Celebrate`, `Point`, `Wave` |

- Exact vocabulary names, case-sensitive, one clip per name. No exporter take names.
- `Idle`, `Walk`, `Run`, `Talk` and `Fall` loop seamlessly.
- In place: no root motion.
- Every channel targets Finn's own joints or nodes.
- Gentle motion only: no combat, weapon, fall-over or distress clips.
- `Idle` and `Talk` read well at low amplitude, for reduced motion.

### R4. State mapping (role A; D21 section 4)

Staff set `NpcModelVariant.animation_map` to:

| State | Clip |
|---|---|
| `idle` | `Idle` |
| `talk` | `Talk` |
| `walk`, `run` | `Walk`, `Run` (if present) |
| `wave`, `point`, `celebrate` | `Wave`, `Point`, `Celebrate` (if present) |
| `laugh` | `ReactHappy` (set by hand; not suggested automatically) |
| `sad` | `ReactConcerned` (set by hand) |

The map names only clips the file has. Release validation refuses a map that names a missing clip,
and that refusal blocks the whole release (D21 section 1).

### R5. Geometry, materials and budgets

- Advisory budgets (OD-1, warnings only): about 15,000 triangles and 2 MB for a character.
- One self-contained GLB or glTF, within the upload limits (`asset-standard.md` section 5).
- Materials per `asset-standard.md` section 6. The project's characters are mostly flat-colour; a
  textured Finn is allowed, and the look is the owner's (C7).
- Runtime: one `AnimationMixer` per placed instance, cloned with `cloneAssetScene` (skinned, so
  each placement gets its own skeleton; `THREE_WORLD_ASSET_CONVENTIONS.md`). No LOD unless a
  measurement shows a need.

### R6. Licensing and provenance (OD-7)

- **Preferred: an original model** (commissioned or made in-house). Record the creator, the date,
  the licence (`original` or `proprietary`) and the commission terms in the provenance.
  - A commission's terms must grant the project the right to use, modify and ship the model.
  - The commission's paperwork is the owner's. No agent buys or commissions anything.
- **A third-party model or animation** needs the full OD-7 record: source URL, name and creator,
  archived licence evidence in `docs/assets/licence-evidence/`, date obtained and a permitted
  licence id.
  - Nothing from quaternius.com taken after its licence change.
  - Mixamo motion follows D21 section 5: used in the game, raw files not redistributed, and the
    account recorded.
  - A model whose authorship cannot be shown (the `npc-pip-pirate` precedent) does not ship.
- Retargeted clips record their source, licence, tool, rest pose and checker in the model's
  `modifications` (D21 section 5).

### R7. Dialogue, AI and voice (role A)

- Dialogue, personas, safety restrictions and authored fallbacks follow `npc-standard.md` sections
  4 to 6 and 13, and CLAUDE.md sections 6 and 7.
  - Finn never claims to be human, conscious or lonely, and never asks for private information.
  - Every AI-assisted line has an authored fallback.
- Voiced (C3): a `speech.VoiceProfile` with a stock Polly voice. **No voice cloning of any real
  person** (CLAUDE.md section 12). Muted, blocked or failed audio shows text only.
- Age bands: lines in three versions where the realm's NPCs do (Sprouts, Pathfinders, Explorers).

### R8. Accessibility

`npc-standard.md` section 12 and `NPC_MANAGER_ACCESSIBILITY.md`: 56 px targets, one-tap
activation, captions, focus return, no dismissal timers, icon plus text prompts. Decorative motion
stops or simplifies under reduced motion.

## Nonrequirements

- Not in the first production release (OD-26).
- No runtime retargeter, no new clip names, no change to `ANIMATION_STATES` (each would need an
  ADR).
- No conversion of existing characters to match Finn.
- No new framework or runtime dependency, and no purchase by an agent.
- No second companion or seventh avatar identity unless the owner chooses role B or C.

## Architecture

No new architecture. Finn uses:

| Need | Existing system |
|---|---|
| Model storage, versions, validation, animation inspection | Asset Library (`lai/apps/assets`, ADR-064) |
| Behaviour, dialogue, placement, releases | NPC Manager (`lai/apps/npcs`, ADR-054) |
| Client loading | Shared asset resolver and loader; `cloneAssetScene` |
| Animation | `createNpcAnimator` (`npc-manager/animation/npcAnimator.ts`) with `ANIMATION_FALLBACKS` |
| Voice | Speech app (ADR-049, Proposed) and the Sound Manager `voice` channel |

## Dependencies

| Dependency | State | Blocks |
|---|---|---|
| Owner creative approval (C1 to C7) | Open | Everything after this document |
| D21 standard (#411) | Merged (`810d3ba0`); mandatory policy except its sections marked Proposed | Nothing |
| Model source (C6) and its evidence | Open | Upload |
| D21 compatibility validation (section 6) | Proposed, separate ticket | Nothing; the checks in "Testing Strategy" are done by hand until it exists |
| Joint-map metadata field (D21 section 2.2) | Proposed | Nothing; recorded in the ledger meanwhile |

## Data Models

No new models or fields for role A. Rows created by staff: `ContentAsset` and `AssetVersion`;
Finn's catalog `NpcDefinition` and its NPC Manager `NpcCharacter`; `NpcModelVariant` (with
`animation_map`), dialogue rows, `NpcPlacement`, and optionally `speech.VoiceProfile`. Role C adds one `avatar_key` value by migration.

## API Contracts

Unchanged. Finn reaches the client through the existing NPC release snapshot and asset resolver.

## Frontend Changes

None for role A. Role C adds Finn to the avatar picker and its copy. Role B needs a design of its
own.

## Security Implications

- No child data in any of Finn's assets, logs or prompts.
- Prompts and outputs for AI-assisted lines go through Django's AI pipeline only, with schema
  validation and authored fallbacks.
- Licence and provenance as R6. A model with unverifiable provenance does not ship.

## Parallel Work Packages

After C1 to C7 are approved:
- **WP-A, model.** Source or commission the model and rig; author the clips (R2, R3, R5).
- **WP-B, content.** Write the dialogue lines in three age bands, the persona if AI-assisted, and
  the authored fallbacks (R7).

## Serial Work Packages

1. Owner approves the creative design (C1 to C7).
2. WP-A and WP-B in parallel.
3. Intake: upload to the Asset Library, check the validation report and animation inspection,
   record the joint map and provenance, publish locally.
4. NPC authoring: variant and `animation_map`, dialogue, placement; validate the release.
5. Owner QA: in-scene check on a target tablet, voice and accessibility.

## Testing Strategy

Automated, existing:
- Asset validation and the animation inspector: no `unknown_clip` or `generic_clip_name` warning,
  no duplicate clips, declared clips present, advisory budgets reported.
- NPC release validation: the `animation_map` names only clips the model has.
- The NPC animator's fallback tests already cover missing optional clips.

Automated, new in the intake PR:
- A test that loads Finn's published version through the real loader and checks the R2 and R3
  facts: one skin, 60 joints or fewer, the 17 semantic joints resolved through the recorded map,
  feet at y = 0, height in range, the required clips present, no clip outside the vocabulary, and
  two placements getting separate skeletons.
  - The rig contract in `react/src/features/island-map/three/assets/characterImports.test.ts` is
    the pattern. It is on `main` since #419 and runs against the original rigged test character;
    run against Finn's file it gives the content and loader round-trip checks for free.

By a person, recorded in the PR (D21 section 5, for any retargeted clip): feet do not slide in
`Idle`, `Talk` or `Walk`; hands do not pass through the body; loops are seamless; scale reads
right beside the existing characters; reduced motion reads well.

## Acceptance Criteria

- [ ] C1 to C7 approved by the owner and recorded on the ticket.
- [ ] OD-7 evidence for the model and every animation source (or the original-work record).
- [ ] One skin, 60 joints or fewer, the 17 semantic joints resolved, rest pose stated (or the
      creature exception recorded).
- [ ] Metres, +Y up, facing +Z, feet at y = 0, armature scale 1, height recorded.
- [ ] Required clips for the role, vocabulary names, seamless loops, in place, no combat.
- [ ] `animation_map` as R4, and the NPC release validates.
- [ ] Advisory budgets checked and any warning explained.
- [ ] Dialogue in three age bands with authored fallbacks; AI persona approved if used.
- [ ] Accessibility minimums met; reduced motion checked.
- [ ] Owner QA passed.

## Deployment Implications

None from this document. Uploading Finn to a shared environment and publishing an NPC release are
staff actions in Django Admin. No agent deploys, uploads to S3 or publishes there.

## Owner Decisions Required

1. C1 to C7 above, the creative design.
2. Role A unless the owner decides otherwise; B or C each open a scope decision.
3. Whether Finn's model is commissioned (and by whom), made in-house or licensed.
4. When Finn is scheduled (post-release by default).
