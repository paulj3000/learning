# Initial Data Model

This is a conceptual schema. It is implemented as Django models in `lai/apps/` on PostgreSQL 18; the
"Django ..." sections below map each concept to its Django app, model and constraints.

## Engine ownership (Phase 18)

Per `docs/ARCHITECTURE.md`'s "Platform engine boundaries" section, each
model below is authoritative to exactly one engine. Other engines may read
it but write through the owning engine's functions/api module only.

| Model | Owning engine |
|---|---|
| `ParentProfile`, `ChildProfile`, `ParentConsent` | Account/Platform (no single engine — foundational to all) |
| `CompanionProfile` | AI Tutor Engine |
| `IslandLocation`, `WorldChange`, `ChildWorldState` | World Engine |
| `LearningObjective` | Learning Engine |
| `AdventureTemplate`, `AdventureStepDefinition`, `AdventureSession`, `CoopSession`, `AdventureAction` | Adventure Engine |
| `SkillEvidence`, `SkillProgress` | Mastery Engine |
| `ChildStoryProgress` (and content-pack `StoryDefinition`/`StoryChapter`/`StoryScene`) | Story Engine |
| `ChildNpcState` (and content-pack `NpcDefinition`) | NPC System (Phase 23) |
| `ChildInventory` (and content-pack `ItemDefinition`/`CollectibleSet`/`RewardTable`) | Reward/Economy Engine (Phase 24) |
| `ChildQuestState` (and content-pack `QuestDefinition`) | Quest Engine (Phase 25) |
| `AIInteractionAudit` | AI Tutor Engine |
| `SafetyEvent` | Cross-cutting safety pipeline (`docs/AI_AND_CHILD_SAFETY.md`), not exclusive to any one engine |

The Teaching Engine (Phase 21, a pure derivation over Mastery Engine data —
see `docs/ARCHITECTURE.md`), Interaction Engine (Phase 22), and
Parent/Educator Engine (Phase 30, composes read views only) own no models
listed above.

## ParentProfile
- `id`
- `ownerUserId`
- `displayName`
- `timezone`
- `createdAt`
- `updatedAt`

Authorization: owner only; admin read only when explicitly required.

## ChildProfile
- `id`
- `parentProfileId`
- `nickname` or display alias
- `ageBand`: `SPROUT | PATHFINDER | EXPLORER`
- `birthYearMonth` optional and discouraged unless needed
- `avatarKey`
- `avatarPhotoKey` optional: a parent-uploaded photo used as this child's
  profile icon, or none when the child uses their `avatarKey` character
  (the default). In Django this is a `users.ChildPhoto` row (below)
- `interests`: string array from curated values
- `readingMode`: `VOICE_FIRST | READ_ALONG | INDEPENDENT`
- `sessionMinutes`: retired (ADR-053); removed from Django by migration `users.0007`.
- `active`
- timestamps

Authorization: owning parent. Child-facing client access occurs within the authenticated parent session and must be constrained by application routes.

### Child profile photos

**Django (LAI-0904, ADR-042).** On the Django platform the pointer is a `users.ChildPhoto` row
(id, opaque storage key, status, size, SHA-256, dimensions). The bytes live in the separate private
bucket `LaiChildPhotos-<env>` under `children/<child uuid>/<photo uuid>`, and the deprecated
`ChildProfile.avatar_photo_key` column is unused. See `docs/platform/CHILD_PHOTO_STORAGE.md`.
The browser never holds bucket credentials; it uploads and reads the photo only through the
child-scoped Django route `children/<id>/photo/` (`react/src/features/child-profile/djangoPhotos.ts`).

Handling rules that the code enforces
(`react/src/features/child-profile/avatarPhoto.ts`, and Django's `photo_validation.py`, which strips
metadata again on the server):

- A photo is always optional, parent-uploaded, and removable at any time.
- The browser centre-crops and re-encodes the picture to a 256px JPEG
  before upload, which bounds object size and strips all EXIF metadata,
  including GPS coordinates from a phone camera.
- Nothing is uploaded until the parent saves the profile, so an abandoned
  form stores no photo.
- Replacing a photo writes a new object (fresh UUID) and deletes the old
  one after the profile row is saved, never before.
- Deleting a child profile deletes the photo object first and aborts the
  deletion if that fails (`deleteChildProfileData`), so "delete my child's
  data" cannot report success while the picture survives.
- The photo is never included in AI prompt context, and no AI route or
  backend function is granted access to the bucket.

## ChildQuestState
- `id`
- `childProfileId`
- `questId`: an authored `QuestDefinition.id`
- `status`: `ACTIVE | COMPLETED`
- `currentStageId`
- `completedStageIds`: string array
- `completedObjectiveIds`: string array, including optional objectives
- `startedAt`, `lastUpdatedAt`, `completedAt`

Authorization: owning parent; admin read only.

This row is deliberately small because **quest progress is derived, not
reported** (`src/features/quests/types.ts`). Whether an objective is
complete is recomputed from state other engines already own - a completed
`AdventureSession`, a `WorldChange`, a `ChildInventory` item, a
`ChildNpcState` memory flag, a `SkillProgress` status - so this model
records only what cannot be derived: that the child accepted the quest,
which stage they reached, and when they finished.

Three consequences worth keeping when this model changes:

- **Save/resume is free and cannot drift.** There is no event log here to
  fall out of sync with the world, so reopening the journal recomputes the
  child's real position, including credit for work done while the quest sat
  untouched.
- **`AVAILABLE` is not a stored status.** A quest with no row is available
  when its prerequisites pass, so authoring a new quest offers it to every
  eligible child with no backfill.
- **Nothing here is child-authored.** Every stored id is authored content
  (CLAUDE.md section 13); no free text, and nothing a child typed or said.

Quest content itself (`QuestDefinition`, stages, objectives, branches) stays
in source control under `src/features/quests/content/`, matching the
existing preference for authored content over DB rows.

## ParentConsent

Not implemented on `main` (gate G9 open). The proposed design, the child data inventory it covers
and the open owner and legal questions are in
[platform/PARENT_CONSENT_PRIVACY_DESIGN.md](platform/PARENT_CONSENT_PRIVACY_DESIGN.md). The
unmerged child sign-in branch (#119) scopes consent per child and purpose, not per parent; the
field list below is the original Amplify-era sketch and is kept until the model lands.

- `id`
- `parentProfileId`
- `consentType`
- `version`
- `granted`
- `grantedAt`
- `revokedAt`

## CompanionProfile
- `id`
- `childProfileId`
- `companionType`: initially `CHATTY_PARROT`
- `displayName`
- `cosmeticState` JSON or typed fields
- `lastGreetingAt`

## IslandLocation
Content-managed reference data:
- `id`
- `slug`
- `title`
- `description`
- `minimumAgeBand`
- `status`
- `sortOrder`
- `worldSlug` (Phase 29): which world this place belongs to. Required, so a
  new location cannot land on the home island by omission.

### World and travel content (Phase 29)

`WorldDefinition` and `WorldContentPack` (`src/features/worlds/`) are
source-controlled content, not database models, following the same pattern
as `IslandLocation` and the Phase 19 curriculum graph above. Phase 29
deliberately adds **no new persisted model at all**:

- **Identity** stays `ChildProfile`. One child, one profile, every world.
- **Inventory** stays `ChildInventory`. One backpack, every world; the world
  an item came from is read from that world's content pack, never stored on
  the row.
- **Where a child has been** is an ordinary `WorldChange`
  (`changeType: 'TRAVEL'`, `changeKey: 'ARRIVED_AT_<WORLD>'`,
  `sourceSessionId: 'travel:<world-slug>'`), written through the Adventure
  Engine's existing `recordWorldChangeOnce`. Arriving somewhere is a thing
  that happened to the world, which is exactly what that model records.

See ADR-009 in `docs/DECISIONS.md` for why per-world persistence was
rejected rather than deferred.

## LearningObjective
- `id`
- `domain`: literacy, numeracy, science, creativity, social-emotional, executive-function
- `code`
- `title`
- `description`
- `ageBands`
- `difficultyLevel`

### Curriculum content (Phase 19): the structured successor to this list

`Subject`, `Grade`, `Domain`, and `Skill` (`src/features/curriculum/types.ts`)
are the Learning Engine's structured successor to this flat list, per
`docs/ROADMAP.md` Phase 19: Subject -> Grade -> Domain -> Skill, with
prerequisites, difficulty, and representations. Same "content packs are
not database models" pattern as below: source-controlled content, not DB
rows, queried through pure functions
(`src/features/curriculum/queries.ts`). `Skill.id` values reuse the
existing `code` strings above (already written to `SkillEvidence`/
`SkillProgress` as `learningObjectiveCode`), so no data migration was
needed to add this structure on top. The current seed
(`src/features/curriculum/content/mathGrade1To2.ts`) is one vertical
slice only — grade 1-2 mathematics, enough to cover the numeracy skills
"Repair the Moonlight Bridge" already teaches — not a full curriculum;
the flat list above still governs every other domain until they get the
same treatment.

## AdventureTemplate
- `id`
- `locationId`
- `slug`
- `title`
- `summary`
- `version`
- `status`: draft, review, published, retired
- `ageBands`
- `learningObjectiveIds`
- `estimatedMinutes`
- `entryStepId`
- `safetyTopic`
- `contentConfig`

## AdventureStepDefinition
Prefer content definitions checked into source control for MVP. If persisted:
- `id`
- `templateId`
- `stepType`
- `promptKey`
- `allowedActions`
- `validationConfig`
- `nextStepRules`
- `fallbackContent`

## AdventureSession
- `id`
- `childProfileId`
- `templateId`
- `templateVersion`
- `status`: active, paused, completed, abandoned, safety_stopped
- `currentStepId`
- `difficultyState`
- `coopSessionId` optional, set when this child's session is part of a
  `CoopSession` (see below)
- `startedAt`
- `completedAt`
- `lastActivityAt`
- `lifecycleRequestId` optional: the client request id of the entry-gate operation that opened this
  attempt (unique per child; ADR-085)
- `endedReason`: blank, or why an ABANDONED attempt ended (`START_OVER`, `CHECKPOINT_INVALID`);
  only an ABANDONED attempt has one (check constraint)
- `checkpointId` optional: the attempt's authored scene checkpoint (`<region>:<spot>`), attempt
  state only; the persistent place checkpoint is `WorldState.lastCheckpointId`

An adventure *attempt* is one `AdventureSession`. Attempts are never deleted: Start Over abandons the
open attempt and Play Again opens a new one beside the completed ones (ADR-085).

## CoopSession

See `docs/DECISIONS.md` ADR-006. Household-only for v1: all
`participantChildProfileIds` must belong to `hostParentProfileId`, so this
model needs no authorization primitive beyond the host parent's ownership.
Implemented in Django (`lai/apps/game_sessions/models.py` `CoopSession` and
`CoopParticipant`, rules in `lai/apps/game_sessions/coop.py`): the host
parent owns both children, and nobody else can see the session. See
`docs/AUTHORIZATION_REVIEW.md` section 1a for the authorization writeup.

- `id`
- `hostParentProfileId` — the one `ParentProfile` shared by every
  participant. The client never supplies it; Django sets it from the
  authenticated parent on create.
- `templateSlug` (named to match `AdventureSession.templateSlug` and every
  adventure-content module, not `templateId`)
- `templateVersion`
- `participantChildProfileIds`: array, 2 for v1
- `status`: `ACTIVE`, `COMPLETED`, `ABANDONED`
- `sharedState`: JSON, shaped `{ slots: Record<slotKey, childProfileId>,
  presence: string[] }`. `slots` is written only by the slot-claim service
  in `coop.py`, which locks the session row (`select_for_update`) so two
  near-simultaneous claims are serialised and exactly one wins — never a
  plain client update, and never overwritten by a second claim once a slot
  is filled. `presence` (see below) is a plain,
  last-write-wins client update instead, since it carries no conflict risk
  worth the same guarantee.
- `startedAt`
- `completedAt`
- `lastActivityAt`

Each participant keeps their own `AdventureSession` and `AdventureAction`
trail (linked via `AdventureSession.coopSessionId`) so `SkillEvidence`/
`SkillProgress` stay attributed to whichever child actually performed the
action, per the existing per-child evidence model — `CoopSession` never
becomes the record of who learned what. In practice this means each
child's own `useAdventureSession` (`src/features/adventures/`) independently
writes its own `WorldChange` when *that child* reaches a shared
`WORLD_CHANGE` step, giving "one `WorldChange` per participating child"
without `CoopSession` itself needing any dual-write logic.

Presence (avatar position, join/leave) is intentionally not a stored
model: it is ephemeral UI state carried by a subscription on
`CoopSession` — specifically, `sharedState.presence` above, updated by
`src/features/coop/api.ts`'s `setCoopPresence` and observed by every
participant through the model's own generated `onUpdate` subscription — not
`AIInteractionAudit`- or `SafetyEvent`-relevant, since there is no
expressive content to audit. Per ADR-006, this is join/leave only, not
continuous avatar-position telemetry.

## AdventureAction
Store the minimum evidence required:
- `id`
- `sessionId`
- `stepId`
- `actionType`
- `normalizedAnswer` when needed
- `correctness`: correct, incorrect, partial, not_applicable
- `hintLevel`
- `attemptNumber`
- `durationMs` (optional; Phase 22 Interaction Engine "duration capture"
  deliverable — no caller before that phase measured or set it)
- `createdAt`

Avoid storing raw audio or unrestricted free text by default.

## SkillEvidence
- `id`
- `childProfileId`
- `sessionId`
- `learningObjectiveId`
- `evidenceType`
- `result`
- `difficulty`
- `supportLevel`
- `durationMs` (optional, same Phase 22 deliverable as `AdventureAction.durationMs`)
- `observedAt`

Exactly one source per row: an adventure session (step answers), a story progress (reflections),
a challenge attempt (chests, `CHALLENGE`) or an Area puzzle attempt (`PUZZLE`, FPV-D10: one row
per graded CHOOSE_ANSWER or ORDER_SEQUENCE attempt, right or wrong, whose skill is a catalog
objective; support level 1 when the child had missed the puzzle earlier in the visit, since
puzzles record no hint use).

## SkillProgress
A compact derived record, owned by the Mastery Engine
(`src/features/mastery/`, docs/ROADMAP.md Phase 20):
- `id`
- `childProfileId`
- `learningObjectiveId`
- `exposureCount`
- `independentSuccessCount`
- `supportedSuccessCount`
- `recentLevel`: `SkillStatus` (`LOCKED | INTRODUCED | DEVELOPING | PROFICIENT | MASTERED`),
  computed by `src/features/mastery/status.ts`'s `computeSkillStatus`. A
  row's own stored value is never `LOCKED` — that status only exists at
  read time for skills with no evidence yet and unmet prerequisites (see
  `resolveSkillStatuses`); a row implies exposure, which is never locked.
- `consecutiveIndependentCorrect`: streak of unsupported correct results,
  most recent first; resets on any supported or incorrect/partial result.
- `errorPattern`: `ErrorPattern` (`NONE | NEEDS_SUPPORT | INCONSISTENT | STALLED`),
  a count-derived signal, computed by `src/features/mastery/errorPattern.ts`.
  Not a semantic misconception taxonomy.
- `lastPracticedAt`

Do not label children with fixed ability judgments. `recentLevel` is a
read-time, decayable signal (`applyReviewDecay`, `docs/ROADMAP.md` Phase
20's "review/decay rules"), not a permanent label: a status earned long
ago and not practiced recently is presented one level lower without ever
rewriting or discarding the underlying evidence.

A success only counts as independent (`independentSuccessCount`) when the
result is `correct` **and** no hint was used; a supported (hinted) correct
result counts toward `supportedSuccessCount` instead; an incorrect,
partial, or not-applicable result increments neither, only
`exposureCount`. (Before Phase 20, this distinction was based on hint
level alone rather than on `correctness`, which meant a final incorrect
answer on a step with no hint policy — and a story `REFLECTION` scene's
always-`not_applicable` result — were both miscounted as independent
successes; fixed as part of this phase since the fix lives in the exact
function this phase extends.)

## WorldChange
- `id`
- `childProfileId`
- `locationId`
- `changeType`
- `changeKey`
- `payload`
- `sourceSessionId`
- `createdAt`

Examples: bridge repaired, dragon hatched, garden planted, new path unlocked.

When a `CoopSession` completes, persist one `WorldChange` per participating
child (same `changeType`/`changeKey`/`payload`, each with its own
`childProfileId` and `sourceSessionId` pointing at that child's own
`AdventureSession`), so both children's islands reflect the shared outcome.
No shared or merged island world state is introduced.

## ChildWorldState

Added for the explorable-world roadmap
(`docs/LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md` section 26,
Phase 9+ in `docs/ROADMAP.md`). Separates permanent world progression (what
the child's island physically looks like — "My Island") from individual
story progress (`ChildStoryProgress`, below) and from the append-only
`WorldChange` event log, of which this is the derived, queryable current
view.

- `id`
- `childProfileId` — owner-scoped, one record per child
- `unlockedLocations`: array of location/region IDs
- `worldChanges`: array of `WorldChange.changeKey` currently in effect
- `discoveredObjects`: array of world-object IDs the child has interacted
  with at least once (roadmap section 17, "environmental curiosity")
- `discoveredCharacters`: array of NPC/character IDs met
- `completedStories`: array of `StoryDefinition.id`
- `updatedAt`

Deliberately avoids numeric experience points as the emotional center of
the product (roadmap section 27) — the world state itself, not a score, is
the record of achievement.

**Scoping note (Phase 26, extended Phase 32):** this model exists as
Django `progression.WorldState` (`lai/apps/progression/models.py`), scoped
to exactly two of the fields listed above plus one added at Phase 32:

```ts
ChildWorldState: {
  childProfileId, discoveredObjects, discoveredCharacters, lastCheckpointId,
  updatedAt
}
```

`unlockedLocations`, `worldChanges`, and `completedStories` are deliberately
still *not* stored. They are fully derivable at read time from the existing
`WorldChange` and `ChildStoryProgress` records — Phase 16 uses that
derivation directly (`src/features/island/locations.ts`'s
`isLocationUnlocked`, fed by `listAllWorldChanges`), and a stored copy would
be a redundant, dual-write-risk duplicate of data that already exists
(CLAUDE.md section 13: no premature abstraction).

`discoveredObjects`/`discoveredCharacters` were the two fields that were not
derivable from anything, which is why Phase 16's note deferred the model
until "a real deliverable needs to remember what a child has already seen or
met". Phase 26 (Exploration and Secrets) is that deliverable:

- `discoveredObjects` holds authored `DiscoveryDefinition.id` values
  (`src/features/discovery/content/`), which are also the `discoveryKey`
  values a quest's `DISCOVER` objective names — one vocabulary rather than
  two, so a quest cannot name a key no secret produces.
- `discoveredCharacters` holds authored NPC ids, recorded when a child meets
  a character in an explorable scene. Distinct in job from `ChildNpcState`,
  which is the relationship and memory a *dialogue* builds up and is written
  only by the NPC engine.

Both columns are closed vocabularies validated on read (`parseKnownIds`,
`src/features/discovery/discovery.ts`) rather than trusted as stored, the
same treatment `ChildNpcState.memoryFlags` gets. That is what makes it
structurally impossible for this model to accumulate anything a child typed,
said, or drew (CLAUDE.md section 13); an id this build does not define is
dropped rather than surfaced. Deleted by `deleteChildProfileData` along with
every other per-child model.

- `lastCheckpointId` (Phase 32) holds the id of the last authored checkpoint
  a child crossed in a Three.js explorable region
  (`src/features/discovery/checkpoints.ts`), validated on read the same way
  as the two array columns (`parseKnownId`, singular sibling of
  `parseKnownIds`). This is the roadmap's "checkpoint-based position saving
  (never trusting raw coordinates as durable state)": the column is one
  authored id, never an x/y/z a client could forge into an out-of-bounds or
  inside-a-wall spawn. `src/features/discovery/api.ts`'s `saveCheckpoint`
  writes it; `resolveSpawnCheckpoint` reads it back into a spawn position, or
  a region's default checkpoint when absent or unrecognized.

## ChildStoryProgress

Long-form stories (Phase 12, Story Engine) span multiple play sessions and
need their own resumable progress record, distinct from the single-session
`AdventureSession`.

- `id`
- `childProfileId`
- `storyId` — a `StoryDefinition.id` (content-authored, not a DB model; see
  "Content packs" below)
- `currentChapterId`
- `completedChapterIds`: array
- `storyFlags`: JSON — bounded, authored flags only (for example, "dragon
  revealed as protective, not evil"), never free-form child text
- `startedAt`
- `lastPlayedAt`
- `completedAt` optional

Chatty may summarize prior chapters when a child resumes, but only from
these stored, authored flags and IDs — never from a persisted free-form
transcript (ADR-004 still applies inside stories).

### Content packs are not database models

`StoryDefinition`, `StoryChapter`, `StoryScene`, and map/tile data are
authored content, checked into source control (or later, a validated
content-pack format per roadmap sections 21–22), the same way
`AdventureTemplate`/`AdventureStepDefinition` content is today. They are
identified by stable string IDs that the models above reference, but are
never themselves rows a child or parent account can write.

## ChildNpcState

Per-child, per-NPC memory and friendship (Phase 23, Persistent NPC System).
One row per (child, NPC), created the first time a child talks to that
character.

- `id`
- `childProfileId`
- `npcId` — an `NpcDefinition.id` (content-authored, not a DB model; see
  "Content packs" above)
- `relationshipPoints`: integer — the source of truth for friendship
- `relationshipLevel`: `STRANGER | ACQUAINTANCE | FRIEND | TRUSTED_FRIEND`
  — derived from `relationshipPoints` and recomputed on every write, stored
  only so parent/admin reads do not need the threshold table
- `memoryFlags`: JSON — bounded, authored boolean flags only (for example
  `bridgeQuestCompleted`), never free-form child text, exactly the same
  constraint `ChildStoryProgress.storyFlags` carries
- `seenNodeIds`: array — dialogue nodes already reached, so one-time
  relationship awards stay one-time
- `firstMetAt`
- `lastInteractedAt`

Friendship is monotonic: `relationshipPoints` never decreases and a level
can never be lost, so a child who stops visiting is never penalized
(CLAUDE.md pillar 7, calm engagement). Clearing this data is a parent-facing
retention action (`clearNpcState`), never a game mechanic.

Authored `NpcDefinition`, `DialogueNode`, and `NpcQuestOffer` content are
content packs, not database models, under the same rule as
`StoryDefinition` above.

## ChildInventory

A child's backpack (Phase 24, Reward/Economy Engine). One row per child,
created the first time anything is granted.

- `id`
- `childProfileId`
- `ownedItemIds`: array — authored `ItemDefinition.id` strings
- `grantedRuleIds`: array — `RewardRule.id`s that have already fired for
  this child
- `updatedAt`

`ownedItemIds` is a **set**, not a quantity map: an item is owned or it is
not. That rules out duplicate-farming and "you need 47 more" grind by
construction. Phase 25's `COLLECT` quest primitive counts distinct items in
a set rather than stacks of one item, which is the same thing a child
actually experiences ("find all five shells") without the grind.

`grantedRuleIds` is the engine's idempotency key: `grantRewards` skips a
rule that already fired, so replaying an adventure grants nothing a second
time and shows no second celebration.

Nothing is ever removed from `ownedItemIds` by gameplay. There is no
currency, no sink, no consumption, no trading, and no expiry, so no child
can be made to feel poorer than another
(`docs/LEARNING_ADVENTURE_ISLAND_EXPLORABLE_WORLD_ROADMAP.md` section 19:
"avoid systems designed around envy, rarity pressure, or leaderboards").
`clearInventory` is a parent-facing retention action, never a game mechanic.

Deliberately one row per child rather than one row per item: a backpack is
read whole every time it is shown, and a child owns tens of items rather
than thousands. Revisit if items ever become numerous enough to page.

Authored `ItemDefinition`, `CollectibleSet`, and `RewardTable` content are
content packs, not database models, under the same rule as
`StoryDefinition` above. An `ItemDefinition` deliberately has no learning
objective field: per the roadmap's Phase 24 design rule, "some treasure is
simply treasure."

## AIInteractionAudit
Metadata only by default:
- `id`
- `childProfileId` pseudonymous reference
- `sessionId`
- `stepId`
- `routeName`
- `promptTemplateVersion`
- `modelId`
- `inputCategory`
- `outputSchemaVersion`
- `validationStatus`
- `safetyDisposition`
- `fallbackUsed`
- `latencyMs`
- timestamp

Two `routeName` values are written today: `generateCompanionTurn` (Phase 4)
and `generateTutorTurn` (Phase 27). Each carries its own
`promptTemplateVersion`, from its own system prompt file, so a safety review
can tell which persona produced a given interaction. A tutoring row's
`inputCategory` is `TUTOR_<strategy>` — which approved strategy was asked
for, never any part of what was said.

## SafetyEvent
- `id`
- `sessionId`
- `category`
- `severity`
- `source`: input, output, system
- `actionTaken`
- `reviewStatus`
- timestamps

Sensitive content should be redacted or stored separately with strict retention only when genuinely necessary for review.

### Django (LAI-0306, `lai/apps/ai/models.py`)

Both models carry the fields above and add server-known metadata: `provider`, `context_source`
(`CLIENT_AUTHORED` or `DJANGO_SESSION`), Guardrail id, version and action, `failure_category`,
token counts and `request_id`. `validation_status` adds `BLOCKED_INPUT`, `BLOCKED_GUARDRAIL` and
`RATE_LIMITED`; `SafetyEvent.action_taken` is a fixed code instead of free text and links its
audit row. No column holds prompt text, model text or child input. Retention: LAI-0707.


## Django mapping: parent and child identity (LAI-0301, ADR-022)

Implemented in `lai/apps/users/`. No data from the retained legacy DynamoDB tables of the retired
backend has been imported.

| Conceptual | Django | Notes |
|---|---|---|
| `ParentProfile` (owner = Cognito) | `users.ParentAccount` (the user model) | Adds `cognito_sub` (unique, immutable). `displayName`, `timezone` kept; no email. Parents have no password or admin flags; Django Admin staff rows add `admin_username` (unique, nullable), `is_staff`, `is_superuser` (requires `is_staff`) and a local password (ADR-034). `AdminAccount` is a proxy for the admin-accounts page |
| `ChildProfile.parentProfileId` | `ChildProfile.parent` (FK, `PROTECT`) | Not editable after creation |
| `ChildProfile.ownerSub` | dropped | Ownership is the foreign key |
| `nickname` | `nickname` (1 to 30, not blank) | |
| `ageBand`, `readingMode` | `age_band`, `reading_mode` (choices plus DB check) | |
| `sessionMinutes` | dropped | ADR-053: no play-time limit. Column and per-band check removed by `users.0007`; the API refuses the field |
| `avatarKey`, `avatarPhotoKey` | `avatar_key`, `avatar_photo_key` | Photo path null becomes `""` |
| `interests` | `interests` (array, up to 5) | |
| `active`, `aiEnabled` | `active`, `ai_enabled` | |
| `CompanionProfile`, `ParentConsent` | not yet | LAI-0307, LAI-0308 |

Cross-family admin read access has no Django equivalent yet: Django Admin
(LAI-0404, ADR-034) deliberately registers no child profile until an audited cross-family read path
exists. Deletion and ownership rules are in ADR-022.

### Ownership invariants for every child-scoped model (LAI-0403)

A future model owned by a child (progress, inventory, quests, rewards, sessions) must: have a
non-null `child` foreign key to `ChildProfile` (so `queryset.filter(child=...)` works); be read and
written only through `ChildScopedMixin.scoped` / `get_scoped_object`; never take a parent or child id
from a request body or query string as authority; and cascade from the child when the child is deleted
(ADR-022). A record id alone never identifies data.

## Django mapping: Treasure Rush on the canonical models (POST-MERGE-03, ADR-033)

Treasure Rush's parallel Django models were consolidated into the canonical ones below
("Django content catalog", "Django child progress"). What it added, and where it lives now:

| Treasure Rush concept | Canonical home | Notes |
|---|---|---|
| Session kind `REGION` | `game_sessions.AdventureSession.kind` | ADVENTURE needs an adventure and version; REGION a region slug and none of those (check constraint). One open (ACTIVE or PAUSED) REGION session per child and region |
| `ChallengeAttempt` | `game_sessions.ChallengeAttempt` | Typed event (ADR-016) snapshotting the challenge; immutable once answered; one outstanding attempt per session and target |
| Attempt evidence | `education.SkillEvidence.challenge_attempt`, `.puzzle_attempt` | Evidence sources; exactly one of adventure session, story progress, challenge attempt, Area puzzle attempt (FPV-D10) |
| Puzzle hints | `game_sessions.PuzzleAttempt.hints_used` | Hints opened before the attempt (issue #102), capped at the band's hint count; null = not counted (every row before #102). Raises the evidence support level only; never what is earned |
| `ChallengeSpec` | `education.ChallengeSpec` | Seed-authored challenge slot per age band (DRAFT, PUBLISHED, RETIRED) |
| Inventory and grants | `inventory.InventoryItem`, `inventory.GrantedRule` | Foreign keys to `catalog.ItemDefinition` and `catalog.RewardRule`, plus source rule and session |
| World changes | `progression.WorldChange` | Append-only (`save()` refuses an edit), non-empty key; the source session is a string id, checked to be the same child's by the service |
| Items, sets, reward rules, learning objectives, NPCs | `catalog.*` | Imported from the export; NPC dialogue, schedule and quest offers stay in `source` |
| Island, IslandLocation, AdventureTemplate, QuestDefinition | `catalog.World`, `Location`, `Adventure`, `Quest` | Replaced; quest "published" is the catalog's `active` |
| Region, spawn point, placements, chests | `regions.*` | Spatial; seed-authored (`treasure_rush_seed.py`) until LAI-0805. `TreasureChest.presentation` is `CHEST`, `HIDDEN`, `PUZZLE` or `REPLAY` (TR-20: repeatable, never opens, no reward rule, enforced by `clean()` and by the play service) |

Child-owned rows that link to other child-owned rows declare `CHILD_LINKS`, and
`core.ChildOwnedModel.save()` refuses a link to another child's record (from Treasure Rush).

## Exported game content (LAI-0302)

Authored game content stays in TypeScript and is exported, read-only, to versioned JSON under
`content/` (committed): `content/schema/content.schema.json` and `content/exported/*.json` with a
`manifest.json`. Nothing at runtime reads these files yet; gameplay loads its TypeScript as before.

**Commands.** `npm run content:export` writes the files; `npm run content:check` fails if they differ from
what the sources produce (the Vitest suite enforces the same). Source: `react/src/features/content-export/`
(builder, strict converter, schema and validator, integrity checks, file rendering) and
`scripts/export-content.ts`. No network, AWS, browser, or credentials.

**Format.** `schemaVersion: 2`. Each file is `{ "schemaVersion": 2, "<collection>": [...] }`; objects have
sorted keys, two-space indent, trailing newline, no timestamps. Records keep authored order (order is
meaningful: adventure lookup by location, reward-rule order). Closed schema: an unknown field or shape
fails the export until the schema is changed on purpose. `manifest.json` lists each file with its SHA-256,
record counts, the export tool and version, a digest over all files, and `knownAmbiguities`.

| File | Collections (count) |
|---|---|
| islands.json | islands (2), each with its content pack |
| locations.json | locations (10) |
| adventures.json | adventures (24), learningObjectives (18), wonderWallQuestions (4) |
| stories.json | stories (5) |
| quests.json | quests (6) |
| rewards.json | items (19), collectibleSets (1), rewardRules (14) |
| npcs.json | npcs (6), with dialogue and quest offers |
| discoveries.json | discoveries (6), checkpoints (30) |
| interactions.json | per-region world interaction tables (8) |
| curriculum.json | subjects (2), grades (3), domains (6), skills (10) |
| assets.json | 3D asset manifest entries (114) |

**Mapping onto the approved hierarchy** (Island > Adventure > Quests, Objectives, Challenges, Rewards). What
the code actually has is one more level and several cross-links, reported rather than reshaped:

| Approved term | In the code | Note |
|---|---|---|
| Island | `WorldDefinition` + `WorldContentPack` (2: Learning Adventure Island, Creature Care Cove) | Exported as `islands` with `pack` |
| (none) | `IslandLocation` (10), the places inside an island and the unit of the Phaser/Three.js regions | A level between Island and Adventure that the hierarchy does not name. Kept as `locations` |
| Adventure | `AdventureDefinition` (24), each tied to one location | Several are age-band variants of one story |
| Challenge | An `AdventureStep` of an answerable type, inside an adventure | Not a separate record |
| Objective | Two things: `LearningObjective` (educational) and `QuestObjective` (a quest task) | Kept separate, not merged |
| Quest | `QuestDefinition` (6), **not nested in an adventure**; it references adventures (`SOLVE`), items, NPCs | A cross-cutting layer |
| Reward | `RewardRule` (14) keyed by a trigger (adventure, story, quest, world change, ...), plus items and sets | Not owned by the adventure either |
| (none) | `StoryDefinition` (5) chaptered stories that run adventures | Another cross-link |

**Known ambiguities (in the manifest).** (1) Five adventures and five stories name locations that have no
`IslandLocation` (`butterfly-garden`, `castle-secret-passage`, `ember-mountain`, `fossil-ridge`,
`robot-repair-reef`); the source calls them story-only pseudo-locations. (2) `welcome-harbor` has an
interaction table and checkpoints but no `IslandLocation`; it is the home hub. Neither was "fixed". Also:
`nextStepId: "complete"` ends an adventure without a step of that name (an engine convention the existing
invariants test already allows).

**Schema version 2 (post-merge reconciliation).** Version 2 is a contract change: a version 1 validator
rejects version 2 files, though every version 1 file is still valid content. It adds:
- `adventure.skillDomain` (optional): one of `math`, `reading`, `vocabulary`, `logic`, `science`, `spatial`
  (the `LEARNING_DOMAINS` of `learning-profile/types.ts`; the export schema reads that list, so the two cannot
  drift). `adventure.skillLevel` (optional): an integer 1 to 6 (`SkillLevel`; 6 is the open-ended challenge
  band). Both are independent of `ageBands`, which stays the primary selector, and both are absent on
  adventures authored before Clockwork Harbor. They are exported as authored; no progression rule is added.
  Future Django: nullable `skill_domain` (choices) and `skill_level` (small integer, check 1 to 6) on the
  adventure variant row, with variants of one story grouped by the story's stable slug.
  Note this `skillDomain` is the six Learning Profile domains, not the curriculum `Domain` records
  (`curriculum.json`) and not the `LearningObjective.domain` values; do not merge them.
- interaction action `START_STORY` `{ kind, storySlug }`: opens a Story Engine arc from a region; the slug must
  resolve to an exported story (integrity check). Carries no chapter or progress data by design (ADR-027).
  Currently used once (`the-castles-secret-door`).
- `npcs.json` now comes from `ALL_NPCS`, adding `harbor-master` and `professor-ticktock` (Clockwork Harbor).
  Their `interactionId` values resolve to no `WorldInteraction` because Clockwork Harbor has no interaction
  table; this is a declared ambiguity (`npc-interaction-without-record`), allowed only for that region.
- The region `wonderwild-hive` (inside the beehive) is a recognised adventure passage region: it has two
  checkpoints and no `IslandLocation` by design (declared ambiguity `adventure-passage-region`). Listing it
  does not assert that a playable scene exists; geometry is not exported.

**Schema version 3 (LAI-0304).** Adds the `locationAssets` collection to `assets.json`: one
`{ regionSlug, assetIds }` entry per shipped Three.js location, listing the shared asset ids its scene
uses in first-use order, with no positions or any other spatial data (LAI-0805). `regionSlug` is a
location slug, or `welcome-harbor` for the hub, which has no `IslandLocation`. The ids come from
`content/derived/scene-asset-index.json`, which the engine side writes as a Vitest file snapshot
(`island-map/three/runtime/sceneAssetIndex.test.ts`) because computing it needs the scene modules, which
reach Three.js and React and so are outside the export's guarded boundary. Integrity: every asset id is
in `assets`, every region is known, no duplicates. A version 2 reader rejects version 3 files; the
Django importer accepts both (version 2 simply has no associations). After a manifest change, refresh in
order: `npx vitest run src/features/island-map/three/runtime/sceneAssetIndex.test.ts -u`,
`npm run content:export`, `npm run golden:generate`.

On import, a location's ids become `catalog.LocationAsset` rows. A region with no Place record (the
hub) cannot have rows. Its ids are kept in the release report instead, under
`scene_assets_without_place` (`importer.SCENE_ASSETS_WITHOUT_PLACE`, GE-247). That is an interim home
until the owner decides whether the hub becomes a Place. `apps/catalog/scene_usage.py` reads both
sources so staff see every shipped scene that uses an asset
(`docs/engineering/game-engine/bundled-asset-references.md`).

**Schema version 4 (LAI-NAV-01; owner decision D6, 2026-12-08, option A).** Adds one optional,
display-only field: `presentation.scene` on `narrative`, `number-input` and `choice` steps, the
picture the step asks about. The only kind today is the bridge, `{ kind: "bridge", planks,
missing, repaired?, assetId? }`: the number of deck slots, the 0-based slots with no plank (drawn as
dashed outlines with a "?" marker, so a missing plank is never shown by colour alone), the slots
just mended, and a future approved 2D asset (`assetId`, reserved; the drawn picture is used until
then). The TypeScript type is `StepScene` (`adventures/engine/types.ts`), and the client draws it in
`StepScenePicture`. Step ids, answers, transitions, objectives, hints and versions are unchanged
by it.
- **Versions.** The TypeScript export (`content-export/types.ts`), the Django exporter
  (`apps/catalog/export.py`) and the importer (`SUPPORTED_SCHEMA_VERSIONS = (2, 3, 4)`) move
  together. A version 3 reader rejects version 4 files; the importer accepts 2, 3 and 4. A version
  3 export imports with no scenes. Any other version, or none, is refused by name: `manifest.json:
  schema version 9 is not one of (2, 3, 4)`.
- **Import and authoring.** The scene is stored with the step body as authored, like any other
  presentation field, so Admin revisions version it (ADR-047). In the schema-driven Admin editor,
  an optional union the body never had stays absent unless the author fills it in
  (`authoring_forms`). Removing an existing scene in the editor is a known follow-up.
- **No server effect.** The scene is display only. Grading, hints, transitions, scoring,
  progression, rewards and authorization never read it. `apps/catalog/tests/test_schema_v4.py`
  pins this. It also checks the version 3 import and the refusal message, and that the client is
  served the scene but never the step's answer (`adventures.public.public_step`).

**Schema 5 (ASSET-SOT-01, 2026-12-12): asset provenance.** Each `assets.json` entry may carry three
optional fields:
- `licence`: one of `CC0-1.0`, `original` or `proprietary`, the ids `apps/assets/licences.py`
  permits;
- `attribution`: the credit the licence ledger gives;
- `version`: bumped by hand when a bundled file is replaced in place.

The fields come from the TypeScript `ASSET_MANIFEST`. The importer copies them to
`ContentAsset.licence`, `attribution` and `manifest_version`, and leaves them blank when absent. An
entry without `licence` is original to the project (the rule in `docs/ASSET_LICENCES.md`). Today the
seven third-party models the ledger lists as shipped declare `CC0-1.0` and a credit. The importer now
accepts schemas 2 to 5, and a version 4 export imports with blank provenance.
`apps/catalog/tests/test_bundled_asset_parity.py` holds the manifest, the export, the Django rows and
the ledger together.

**Not exportable as data, or not exported yet.**
- *Logic needing a rule specification or a Python implementation (LAI-0303 golden vectors, Phase 6):* answer
  validation (`validateStepAnswer`), hint escalation, step transitions, reward resolution, quest and
  objective evaluation, NPC condition evaluation, the learning-activity director's ranking, mastery
  counters, and age-band gating. The export carries their *inputs* (conditions, ladders, tables), not their
  behaviour; no function is serialized (the converter rejects functions).
- *Spatial content, deliberately not exported:* 2D zone rectangles, tile grids and decor (pixels, 32 px
  tiles on a 30x20 grid, 960x640), and the three first-person region modules (meters). Interactions keep
  their `zoneId` strings so they can be re-bound. Checkpoints (meters and radians) are exported unchanged.
  Converting any of it to a Three.js `WorldDefinition` belongs to LAI-2103 and LAI-2201 to 2208.
- *Inventoried, not exported:* tutor vocabulary and representation aids, the AI personas (in `lai/apps/ai/prompts/`),
  the adventure library's themes and interests, and island events and seasons (not inspected in depth).
  They are not in the roadmap's export list; add them when a Django model needs them.

**Django mapping (LAI-0304 built the catalog part; see "Django content catalog" below).** Keep four things apart: *content definition* (a row per
island, location, adventure, quest, item, ... from these files), *published content version* (the
manifest's `contentDigest` plus per-record `version`, so a published set is immutable and importable),
*session* (an `AdventureSession` that records the adventure version it started on, `template_version`), and *player progress and inventory* (per child, referencing content by stable string
id). Completion is never stored inside a definition. Compatibility rule for progress: an id that
disappears or changes meaning needs an explicit migration entry; an adventure's `version` only increases;
a session keeps the version it began with. The importer must be idempotent, validate with a full JSON
Schema validator, and fail on any unknown reference.

## Django content catalog (LAI-0304)

`lai/apps/catalog`. Hierarchy as the export shapes it (owner decision, 2026-10-24): **World** (the
export's `islands`, a themed world) -> **Location** (a region; the `Island` overlay record of ADR-031 is a
Location) -> **Adventure** -> **AdventureStep**; **Quest** belongs to a World through its content pack
and links many-to-many to the adventures its `SOLVE` objectives name (a quest can span two adventures or
none). Stable ids are the export's: slugs, `asset_id`, and (adventure, `step_id`) for steps, whose ids
repeat across adventures. An adventure at a story-only pseudo-location keeps `location_slug` with no
`location`. `ContentAsset` is the asset definition: the identity of a shared asset (bundled manifest id,
ADR-030). Since LAI-2200 (ADR-035) it also has
Django-owned fields (`display_name`, `description`, `category`, `tags`, `status` ACTIVE or RETIRED,
`origin` EXPORT or DJANGO, `default_version`, `created_by`, timestamps), and a `DJANGO` row needs no
export release. Bytes and versions are `assets.AssetVersion` (below); licences are not modelled.
`LocationAsset` links a location to the assets its scene uses, by id and order only.

| Model | Content fields (from the export; read-only until the authoring cutover) | Catalog fields (editable now) |
|---|---|---|
| World | slug, title, tagline, description, is_home, supported_age_bands, pack_version, source | active, sort_order |
| Location | slug, world, title, tagline, description, skills, source | active, sort_order |
| Adventure | slug, title, version, world, location, location_slug, age_bands, entry_step_id, skill_domain, skill_level, source | active, sort_order |
| Quest | slug, title, summary, world, giver_npc_id, age_bands, adventures, source | active, sort_order |
| NpcDefinition | npc_id, display_name, role, home_location, home_location_slug, interaction_id, source | active, sort_order |
| AdventureStep, ContentAsset, LocationAsset, LearningObjective, CollectibleSet, ItemDefinition, RewardRule | everything | none |
| ContentAsset (asset definition, LAI-2200) | kind, bundled_path, clips, low_detail, lod_distance_meters, source (export rows; Django rows set kind and clips themselves) | display_name, description, category, tags (with `catalog.change_contentasset`); status and default_version only through the asset services |
| ContentRelease | digest, schema version, export tool, file list, import report | none |

**Asset versions (LAI-2200, ADR-035).** `assets.AssetVersion`: `version_id` (UUID), `asset`
(PROTECT), `number` (unique per asset, from 1), `status` (DRAFT, VALIDATED, REJECTED, PUBLISHED,
RETIRED), `storage_key` (unique, server-made), `original_filename`, `content_type`, `size_bytes`,
`sha256`, `format` (glb or gltf), `clips`, `dimensions`, `metadata`, `validation_report`, `notes`,
uploader and publisher, and the validated, published and retired times. Database checks: positive
number and size, a hex checksum, valid status and format, and timestamps consistent with the status
(published or retired implies validated and published times; unpublished has no publication time).
A published or retired version's binary fields never change and it is never deleted (model guard
plus a pre-delete signal that also covers queryset deletes). Permissions `publish_assetversion` and
`retire_assetversion` sit beside the standard ones. No child data is stored with assets.

`source` keeps each exported record verbatim, so fields without a column (pack lists, presentation,
stages, conditions) are not lost. Every imported row has `last_seen_release`; nothing is deleted when a
newer export drops a record. Catalog fields are set on creation (`active` true, `sort_order` from export
order times 10) and never overwritten. After the cutover the content fields become editable here and the
export reverses direction (ADR-019 sub-decision 8 amendment).

**Regions (seed-authored, not imported).** `apps/regions` holds `WorldRegion` (in a catalog
Location, with `scene` bounds and copy and the quests it offers), `SpawnPoint`,
`WorldObjectPlacement` and `TreasureChest` (positions, rotation, scale, placeholder size, one
challenge slot per age band, the reward rule and the world change key). They are applied by
`manage.py seed_treasure_rush` from `lai/apps/regions/treasure_rush_seed.py`, which is the
temporary source of truth for that spatial data (ADR-033); LAI-0805 decides how layouts are
authored. Asset ids on them are checked against `ContentAsset` (`apps/catalog/asset_refs.py`).

**Featured destination (AP-05, `apps/regions` `FeaturedDestination` and `FeaturedSeedMarker`,
migration `regions.0012_featured_destination`).** Staff choose what the child Home dashboard
features in Django Admin (catalog admin access, ADR-034). A record points at exactly one existing
catalog row: a 3D Area (`region`, foreign key to `WorldRegion`) or a catalog Adventure
(`adventure`, foreign key to `catalog.Adventure`), never both and never neither. Both foreign
keys are `PROTECT`: catalog content is retired, not deleted, and deleting featured content must
be a deliberate step (remove the featured record first); `SET_NULL` would break the one-target
rule. Other fields: an optional child-facing `headline` (at most 60 characters, no leading or
trailing spaces, no em, en, figure or bar dash and no spaced hyphen used as a dash, plain text
with no markup or links, and the catalog child-safety screen `authoring.copy_problems`),
`enabled`, an optional `starts_at`/`ends_at` window and an `order`. Database checks:
`featured_destination_exactly_one_target` (region XOR adventure) and
`featured_destination_window_order` (the end after the start); `clean()` gives the same rules
as form errors. It is configuration, not a second catalog (ADR-033): the title, Place and
progress shown come from the 3D Area or Adventure. No child data is stored.
`game_sessions.featured.featured_destination` returns the first enabled, in-window record, by
`order`, that this child may enter now, using the routes' own rules: for a 3D Area the home
region list (published, active Place and Island, band, unlocked Place, seasons), playability,
prerequisites and `region_entry_open`, or an open session there; for an Adventure the entry
gate's START rule `lifecycle_views.may_start_new` (active adventure, Place and Island; band;
`discovery.entry_open`: Island travel requirement and seasons, Place unlock and seasons).
Otherwise nothing is featured. `seed_treasure_rush` features Treasure Cove, **enabled**, once
(owner decision 2026-12-16): it writes the `FeaturedSeedMarker` `treasure-cove-featured` with the
record, and while the marker exists it never creates or changes a featured record, so a re-seed
never undoes staff disabling, editing or deleting it. The migration only creates the two new
tables: no existing table or row changes.

**Importer** (`apps/catalog/importer.py`, `manage.py load_content [--path] [--dry-run] [--force]`): verifies
each file's sha256 against the manifest and recomputes the content digest, so the files are exactly what
the TypeScript exporter produced and validated against its JSON Schema; checks every imported record and
relationship and reports all problems at once; then applies everything in one transaction under an
advisory lock. An export whose digest is the latest release is skipped. The report counts created,
updated, unchanged and missing (kept) per model, lists skipped items (the hub's assets), and lists
invalid records when it rejects. When the schema sits beside the export (always for `content/`), every
file is also validated against it with the dependency-free validator in `apps/core/content_schema.py`
(from Treasure Rush), and the release records `schema_validated`.

## Django child progress (LAI-0305)

Five apps, as the target architecture names them, mirroring the conceptual models above: `game_sessions` (AdventureSession, AdventureAction, CoopSession, CoopParticipant),
`education` (SkillEvidence, SkillProgress, StoryArtifact), `progression` (WorldChange, WorldState,
StoryProgress, NpcRelationship), `inventory` (InventoryItem, GrantedRule), `quests` (QuestProgress).

**Ownership and isolation.** Every child record extends `core.ChildOwnedModel`: UUID key, a `child`
foreign key (CASCADE: a child's history goes with the child), and `objects.for_child(child)`, the
same filter `ChildScopedMixin.scoped` applies. `AdventureAction` and `CoopParticipant` are reached only
through their session. Service functions take the child resolved by `ChildScopedMixin` and answer a
record of another child exactly as a missing one (`ProgressNotFound`). No endpoint and no admin
registration exposes these models (Django Admin registers none of them; cross-family admin reads wait for
an audited path, ADR-034).

**Content references.** Sessions, co-op sessions and quest progress point at catalog rows with
PROTECT foreign keys (`catalog.Adventure`, `catalog.Quest`). Catalog rows are never deleted by an
import, so progress survives a release that drops its content; the row's `last_seen_release` shows
it is retained. A session also records `template_version` (the adventure version it started on, never
changed afterwards) and `content_release` (the latest release at its start). No progress is migrated,
reset or completed automatically when content changes. Location, story, NPC, item, rule, objective,
checkpoint and stage ids are the export's stable strings: `WorldChange.location_slug` cannot be a
foreign key because stories name story-only places, and the other catalogs do not exist yet (LAI-0309).

**Arrays versus rows (the roadmap's documented choice).** Rows where uniqueness or idempotency is a
rule: co-op participants, owned items, granted reward rules. `ArrayField` where ids are only read and
written with their row: quest stage and objective lists, completed story chapters, discovered objects
and characters, seen dialogue nodes.

**Transitions enforced now** (the persistence half of rules the current code already has):
- AdventureSession: starting reuses the ACTIVE session (one per child and adventure, a partial
  unique constraint); starting requires the adventure and its location to be active
  (`isAdventurePlayable`); an attempt is accepted only on an ACTIVE session and only for its current
  step, and moves it to an authored step of the same adventure or to the reserved `complete`;
  completion is ACTIVE to COMPLETED with `completed_at`, and is final. Attempts are numbered per
  step under a row lock, so concurrent attempts cannot collide. Step completion is derived: a step is
  completed once an attempt moved the session past it (`AdventureAction.next_step_id`; rows imported
  from the retained legacy tables leave it blank).
- QuestProgress: one per child and quest; stage and objective ids must be the quest's own; completed
  lists only grow; a COMPLETED quest never changes.
- WorldChange: unique per (child, location, change key); recording it again is a no-op.
- Database checks: valid status values; `completed_at` set exactly when COMPLETED; activity not
  before start; attempts from 1; hint level 0 to 5; evidence has exactly one source (an adventure
  session or story progress); skill counters consistent (successes within exposures, streak within
  independent successes).

**Added by LAI-0601:** `AdventureSession.hint_levels` (step id to the hint level the server has
given; the answer endpoint escalates from it, never from a client value) and
`AdventureAction.request_id` (the client's request UUID, unique per session, so a retried submission
returns its stored outcome instead of recording a second attempt). Both are empty on imported
legacy rows.

**Not defined, so not implemented:** transitions into PAUSED, ABANDONED and SAFETY_STOPPED (the enum
has them; no code moves a session there); whether `World.active` gates play; the counter, reward,
quest-advance and director rules themselves (ported against the golden vectors in LAI-0601, 0603 to
0606). An import of the retained legacy rows must report rows that violate the new constraints (inconsistent counters, two
ACTIVE sessions for one adventure, slugs missing from the catalog) rather than load them silently.

## Asset
Admin-managed game asset (docs/android/ASSET_MANAGEMENT.md, ADR-030). Holds
no child data. Admins-group only for every operation.

- `id`
- `name`, `slug` (unique by convention; shares a namespace with bundled `ASSET_MANIFEST` ids)
- `description`
- `assetType`: `MODEL_3D`, `TEXTURE`, `ANIMATION`, `AUDIO`, `IMAGE`, `ENVIRONMENT`, `OTHER`
- `category`: `CHARACTER`, `NPC`, `CREATURE`, `BUILDING`, `PROP`, `VEGETATION`, `VEHICLE`, `QUEST_ITEM`, `ENVIRONMENT`, `DECORATION`, `OTHER`
- `status`: `DRAFT`, `PROCESSING`, `READY`, `PUBLISHED`, `ARCHIVED`, `ERROR` (uploads land as `DRAFT`)
- `currentVersion`, `currentVersionId`: the active `AssetVersion`
- `s3Key`, `fileName`, `originalFileName`, `mimeType`, `fileSize`: mirror the active version
- `thumbnailKey`
- `source`: `THIRD_PARTY_PACK`, `COMMISSIONED`, `IN_HOUSE`, `AI_TOOL`, `OTHER`; `sourceNotes`
- `worldId`, `regionId`: optional slugs from `WORLD_DEFINITIONS` / `ISLAND_LOCATIONS`
- `metadata`: AWSJSON, extracted model statistics (Phase 3)
- `createdBy`, `lastModifiedBy`, `publishedBy`, `publishedAt`: Cognito user ids of admins
- timestamps

## AssetVersion
One immutable uploaded file for an `Asset`. Never overwritten; replacing a
model adds a row and a new S3 object.

- `id`
- `assetId`
- `version`
- `s3Key`: `assets/models/<category folder>/<assetId>/v<version>/model.glb`
- `fileName`, `originalFileName`, `fileSize`
- `metadata`
- `uploadedBy`
- timestamps

## Island
Admin catalog record for one island (ADR-031,
docs/ISLAND_ADVENTURE_MANAGEMENT.md). An overlay on the source-controlled
`ISLAND_LOCATIONS` entry with the same `slug`; no row means available.
Admins create/read/update; signed-in parents read; no one deletes.

- `id`
- `slug` (secondary index; unique by client check; fixed once created)
- `name`, `shortDescription`, `description`
- `active`: `false` hides the island and makes every adventure on it unplayable
- `sortOrder`
- `thumbnailKey` (not used yet)
- `createdBy`, `updatedBy`: Cognito user ids, readable by Admins only (field-level rule)
- timestamps

## Adventure
Admin catalog record for one adventure (ADR-031). `slug` joins to an
`ADVENTURE_TEMPLATES` entry; child history (`AdventureSession.templateSlug`)
is keyed by that slug, never by this row's id. Admins create/read/update;
`Superusers` delete; signed-in parents read.

- `id`
- `islandId` (secondary index) -> `Island`
- `slug` (secondary index), `name`, `shortDescription`, `description`
- `active`: playable only when both this and its island are active
- `sortOrder`, `thumbnailKey`
- `createdBy`, `updatedBy` (Admins-only fields)
- timestamps

## AdventureModel
Which existing `Asset` records an adventure uses. A join row, so a model is
shared without copying its GLB. Admins only.

- `id`
- `adventureId` -> `Adventure`
- `assetId` -> `Asset`
- `role`: an `AssetCategory`, or null for "same as the asset's category"
- `sortOrder`
- timestamps

## GameLaunchTicket and GameBrowserSession (Django, LAI-ANDROID-API-001, ADR-036)

Both live in `game_sessions` and are child-owned (`ChildOwnedModel`), so deleting a child deletes
them. They are credentials, not progress, and record no gameplay.

| Model | Fields | Rules |
|---|---|---|
| `GameLaunchTicket` | `child`, `parent`, `region_id` (slug), `ticket_hash` (SHA-256, unique), `created_at`, `expires_at`, `consumed_at` | Single use: one conditional UPDATE sets `consumed_at`. Expires 60 seconds after creation by default. The raw ticket is never stored |
| `GameBrowserSession` | `child`, `parent`, `region_id`, `token_hash` (SHA-256 of the cookie value, unique), `ticket` (one-to-one, nullable), `created_at`, `expires_at`, `revoked_at` | Valid while not revoked and not expired, and while parent and child are both active. Redeeming a new ticket revokes the parent's earlier sessions |

Neither model is registered in Django Admin, and neither stores anything a child typed.

## Island, Place, 3D Area and AdventureLaunchPoint (Django, LAI-0806, ADR-041)

Display names only changed for the existing models: `catalog.World` is shown as **Island**,
`catalog.Location` as **Place**, and `regions.WorldRegion` as **3D Area**. Tables, ids and API
field names are unchanged.

| Rule | Where |
|---|---|
| A Place has zero or one 3D Area | Unique constraint `regions_one_area_per_place` on `WorldRegion.location`; `WorldRegion.clean()` |
| Adventures belong to a Place | `Adventure.location` (unchanged) |
| Quests belong to an Island and may span Places | `Quest.world` (unchanged) |

`regions.AdventureLaunchPoint` is new. It is content, not child data.

| Field | Meaning |
|---|---|
| `region` | The 3D Area (cascade) |
| `launch_id` | Slug, unique per 3D Area (`regions_launch_point_id_unique`) |
| `entity_id` | A placement of that 3D Area (NPC, prop, scenery or collectible); never a `TreasureChest` |
| `object_kind` | `NPC`, `CHEST`, `DOOR`, `SIGN` or `OTHER`; presentation only, and `NPC` exactly for NPC placements |
| `adventure` | `catalog.Adventure` (PROTECT); must belong to the 3D Area's Place |
| `label`, `prompt` | Child-facing text |
| `sort_order` | Display order |
| `status` | `ContentStatus`: DRAFT, PUBLISHED or RETIRED; only PUBLISHED is served |

There is one row per object and Adventure (`regions_launch_point_once_per_object`), so an
object can offer several Adventures and an Adventure can have several objects. The row holds no
position: the placement's layout stays in code (LAI-0805).


## SoundCue, SoundAssignment and SoundRelease (Django, Sound Manager Phase 2, ADR-050)

App `apps.audio`, migration `0001_initial`. No child data.

- `SoundCue`: `cue_id` (unique, `<channel>.<words>`), `name`, `channel`, `asset` (PROTECT to
  `catalog.ContentAsset`, kind `audio`), optional `pinned_version` (PROTECT to `assets.AssetVersion`),
  `volume`, `loop`, `stream`, `priority`, `max_concurrent`, `cooldown_ms`, `fade_in_ms`,
  `fade_out_ms`, `shared`, `enabled`. The channel cannot change after creation.
- `SoundAssignment`: scope (`world`, `location`, `region`; at most one), `target_type`, `target_id`,
  `event`, `cue`, `channel` (copied from the cue). Unique per scope, target, event and channel.
- `SoundRelease`: `number`, `status` (`LIVE` or `SUPERSEDED`, one `LIVE`), `revision`, `snapshot`
  (JSON), `note`, `rolled_back_from`, `published_by`, `published_at`. Immutable; never deleted.
