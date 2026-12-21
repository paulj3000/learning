# EML-19: Engine integration architecture and public contracts, audit

- **Ticket:** EML-19, GitHub #336, Trello https://trello.com/c/9upIU8LT. Epic LAI-EML, #332.
- **Agent:** LAI 04 (Game Engine Core). Written jointly with LAI 01 (EML-01) for the contract outline.
- **Baseline:** main `7bb72bde`. Branch `feature/EML-19-engine-integration`.
- **Status:** Phase 0, read-only audit. Docs only: no code, and no change to any shared contract.
  Every proposal here goes to LAI-17 before Phase 1 (LAI-17 routes the architecture side to
  LAI 12). Nothing here is merged, owner accepted or decided.

## 1. Summary

The Educational Mechanics Library (EML) can be built almost entirely from contracts that are already
on main. The server already grades ten educational kinds deterministically (this audit first
said nine; the count of `RULES` on main is ten, RETURN_TO_NPC included)
(`lai/apps/regions/puzzles.py`), records evidence and mastery, and protects world-change keys. The
engine already has a typed, versioned claim contract (`lai.gameplay-event` v1), a deterministic
lifecycle with idempotent dispose, and boundary tests that keep engine code free of React and
Django.

What is missing is the layer between them:

1. **No mechanic contract on the client.** A 3D puzzle today is React code in `AreaPuzzleLayer.tsx`,
   not an engine component. The engine's own `gameplay.puzzles` capability is not used by any live
   3D puzzle.
2. **No declared schemas.** The per-kind config and submission shapes exist only as Python
   validators. There is no exportable schema, no schema version per kind, and the TypeScript parser
   (`region-play/areaPuzzles.ts`) mirrors the server separately.
3. **Answer keys reach the client** for the quiz-like kinds (CHOOSE_ANSWER, ORDER_SEQUENCE,
   SORT_ITEMS, SHARE_ITEMS). Grading stays on the server, but a modified client can always answer
   correctly.
4. **A retried wrong submission is recorded twice.** There is no client attempt id.

The contract outline in section 6 adds a pure-TypeScript runtime adapter and standard events in
`game/`, keyed to the existing `PuzzleKind` ids, with grading unchanged on the server.

## 2. Scope and method

- **Covered:** the Game Engine (`game/src` and the React 3D runtime), Asset Engine, AI Engine,
  Navigation Engine, the play API and submission contract, and platform neutrality.
- **Cross-references:** EML-13 (LAI 03, draft #338 at `5760b696`) and EML-07 (LAI 02). EML-13's
  gaps G2, G5, G6, G7 and G9 are mapped in sections 4.1, 4.2 and 7.
- **Method:** reading the code on `7bb72bde`, with file and line evidence, plus PR bodies for open
  drafts. Open drafts were read from their descriptions only, not checked out.
- **Status labels:** Implemented and merged / In an open PR / Partial / Design only / Blocked /
  Not implemented / Owner QA required.

## 3. Ownership map

| Area | Owner today | Notes |
|---|---|---|
| Game Engine core, contracts, components (`game/`) | LAI 04 | LAI 12 reviews architecture (via LAI-17) |
| Mechanisms ROTATE and SLIDE (#315), carry and deposit (#306) | LAI 11 | Engine-only, no grading |
| Navigation: destinations, standard exits, exit guard | LAI 04; NAV-ENGINE-02 world graph and objective ids: LAI 12 | |
| Server puzzle registry, EML registry and schemas | LAI 01 (EML-01) | `PuzzleRules`, `authoring_kinds.py` |
| Educational Mechanics Studio (authoring) | LAI 02 (EML-07) | Django Admin |
| Physical mechanics and realm integration | LAI 03 (EML-13) | |
| Scoring, evidence, mastery, world-change integrity | LAI 06 | SkillEvidence, SkillProgress, protected keys |
| Assets: library, index, metadata | LAI 07; ASSET-NAV-01 (#300) LAI 14 | |
| Authorization and child isolation | LAI 08 | |
| Adaptive challenges (#298) | LAI 09 | Chests only |
| Adaptive selectors (#309) and AI-06 consolidation | LAI 10 | |
| Dynamic quest generation, LAI-AI-07 | LAI 10 (OD-25, 2026-12-13; LAI 13 before) | The registry's natural consumer; no issue or doc on main yet |
| AI pilot LAI-AI-08 and realm AI cards LAI-AI-09 to AI-13 | LAI 10 | Owner decisions OD-5 and OD-6, 2026-12-12 (register `docs/engineering/owner-decisions-2026-12-12-four-engine.md` (commit `75fe1209`, not yet on `main`)); this row was added by LAI-10 on that date. No implementation until the AI-08 dependencies are met |
| Shared-contract review and routing | LAI-17 | Every change in section 6 goes here first |
| Integration candidate | LAI 05 | |

LAI-17 supplied the LAI-09 to LAI-13 rows on 2026-12-08.

## 4. What exists, by engine

### 4.1 Game Engine

| Capability | Status | Evidence |
|---|---|---|
| Typed event bus with listener isolation | Implemented and merged | `game/src/core/eventBus.ts:25-64` |
| Claim contract `lai.gameplay-event` v1, including `puzzle.completed` and `learning.answer.submitted`; payloads never carry "correct" | Implemented and merged | `game/src/contracts/gameplayEvents.ts:11-56, 110-134`; golden `tests/contracts/gameplay-events-v1.json`, read by Django `lai/apps/scoring/engine_events.py` |
| Versioning rules (additive = minor, breaking = v2 alongside v1); `ENGINE_API_VERSION` 0.2.0 | Implemented and merged | `docs/engineering/game-engine/public-contracts.md:10-60` |
| Lifecycle FSM (created, starting, running, paused, disposing, disposed); idempotent dispose; failed start disposes | Implemented and merged | `game/src/core/lifecycle.ts:21-41`, `core/runtime.ts:127-245` |
| Capability model `install(ctx, config) => uninstall` with validate and requires | Implemented and merged | `game/src/core/capabilities.ts:24-35` |
| Engine puzzle components (SEQUENCE, ALL_HELD, SOCKETS) with once-only completion | Implemented and merged, but **configured with no puzzles anywhere** | `game/src/components/puzzles.ts:175-304`. Installed with defaults only in `region-play/firepeak/heartAdventureDefinition.ts:107` and `northPole/northPoleEngineDefinition.ts:164`. `PuzzleCompleted` is not in `FORWARDED_GAMEPLAY_EVENTS` (`react/src/features/game-engine/bridge/engineBridge.ts:130-138`). Agrees with EML-13 G7 |
| Resume input for components (checkpoints `alreadyReached`, collectibles `alreadyCollected`) | Implemented and merged | `components/checkpoints.ts:52, 133-162`; `components/collectibles.ts:46` |
| Resume input for puzzles (`alreadySolved`) | Not implemented | `PuzzlesConfig` has none |
| Generic `reset` for a session or component | Not implemented | Adventure session has `complete` and `dispose` only (`sdk/lifecycle.ts:216-243`) |
| Duplicate-claim and disposal stabilization tests | Implemented and merged | `game/src/stabilization/duplicateClaims.test.ts:147-298`, `resourceDisposal.test.ts:118-268` |
| Boundary test (imports only) | Implemented and merged | `game/src/boundary.test.ts:13-120`; DOM globals are not checked (`input/pointerControls.ts`, `camera/cameraPreference.ts:32`) |
| React engine boundary (`island-map/three` .ts files) | Implemented and merged | `react/src/test/engineBoundary.ts:58-127`, `KNOWN_VIOLATIONS = []` |
| Location runtime extensions `mount(ctx) => {dispose, api}` with declared `assetIds` | Implemented and merged | `react/src/features/island-map/three/runtime/extensionRegistry.ts:37-215` |
| 3D area puzzles (AreaPuzzleLayer) | Implemented and merged (React, not engine) | `extensions/regionPlay/AreaPuzzleLayer.tsx:29-40, 303-525` |
| Rotate and slide mechanisms | In an open PR (#315, LAI 11), **currently CONFLICTING** with main | Engine only; no server kind maps them yet. A provider risk for physical mechanics |
| Carry and deposit | In an open PR (#306, LAI 11) | |

**How a 3D puzzle works today:**
1. The server sends the config in the region bootstrap (`puzzle_state`, `lai/apps/game_sessions/play_state.py:320-356`).
2. `parsePuzzleParams` parses it (`AreaPuzzleLayer.tsx:29-40`), and `entityIds` maps it onto scene entities.
3. A tap emits `ObjectInteracted`, or a landing event (`PlayerLandedOn` and similar) answers it (`AreaPuzzleLayer.tsx:303-312`).
4. React posts `POST sessions/{id}/puzzles/{pid}/solve/` (`useRegionPlay.ts:280-293`, `api/play/playApi.ts:149-161`).
5. After the server grades, `claimsForPuzzleOutcome` restates the result as claims (`region-play/regionPlayClaims.ts:106-132`). Those claims drive pending notifications only (`scoring/useScoringClaims.ts:17-25`).

The engine never grades, and that holds. But the mechanic logic is React, so it is neither
reusable across realms nor platform-neutral.

### 4.2 Server puzzle registry and play API

| Capability | Status | Evidence |
|---|---|---|
| Nine graded kinds plus RETURN_TO_NPC; static registry `RULES` | Implemented and merged | `lai/apps/regions/puzzles.py:645-713`; `PuzzleKind` `regions/models.py:554-567` with a CheckConstraint (`:620-622`) |
| Config validation per band, shared hint rules | Implemented and merged | `puzzles.py:90-105, 319-343, 674-709` |
| Closed submission shapes | Implemented and merged (code only) | `_closed` `puzzles.py:125-128`, per grader |
| Exported JSON Schema for config or submission | Not implemented | LAI 01 confirms (EML-01) |
| Config schema version per kind | Not implemented | Only the ADR-047 ContentRevision number per row |
| Revision pinning per session | Implemented and merged | `play.py:185-199, 845-851` |
| Solve endpoint and outcome | Implemented and merged | `game_sessions/urls.py:112`, `play_views.py:262-303`, `play.py:725-842`, `serializers.py:59-75, 656-689` |
| Correct answer submitted twice is safe | Implemented and merged | Session row lock `play.py:750`; `world_change_once`; race test `regions/tests/test_crocodile_creek_learning.py:318-331` |
| Wrong answer submitted twice (retry) | **Not implemented**: two PuzzleAttempt and two SkillEvidence rows | `play.py:790`; no client attempt id on `PuzzleAttempt` (`game_sessions/models.py:529-580`) |
| Commit method reported for every physical route | Partial | `CommitMethod` includes PRESS (`react/src/api/play/types.ts:23`), but no client code sends it. The client sends `commitMethod` only when a landing supplies one (`AreaPuzzleLayer.tsx:429-499`), so ACTION, panel and placement answers arrive blank. Agrees with EML-13 G2 and G5 |
| ORDER_SEQUENCE lever submit step | Not implemented (reported by EML-13 G6; not re-verified here) | |
| Equal credit for every commit method | Implemented and merged | `commit_method` never read (`play.py:745-747`); `GAMEPLAY_ASSESSMENT_CONTRACT.md` C-2, C-3; test `test_crocodile_creek_learning.py:155` |
| Reusable assessment contract (#199) | Implemented and merged (docs) | `docs/scoring/GAMEPLAY_ASSESSMENT_CONTRACT.md:46-60` |
| Deny-by-default authorization, child scoping | Implemented and merged | `config/settings/base.py:149`, `users/scoping.py:42-50`, `runtime_auth.py:107-150`, `core/models.py:42-49` |
| Protected world-change keys | Implemented and merged; bridge keys in an open PR (#320, LAI 06) | `progression/client_changes.py:119-160` |
| Answer data withheld from the client | **Not implemented** for CHOOSE, ORDER, SORT, SHARE | `play_state.py:320-356` sends the whole band; `puzzles.py:11-14` says "No kind needs a secret answer", which holds for the movement kinds only |
| Served variant recorded on the server | Not implemented (client chooses `variantId`) | No variant code in `play_state.py` or `play.py` |
| Hints used decided by the server | Not implemented (client value) | `play.py:801-805`; contrast adventure hints, never a client value (`models.py:112-117`) |
| Entity map checks for SORT and SHARE | Partial: **confirmed** | `authoring_kinds.py:16` is `MAP_ENTITY_KEYS = ("optionEntities", "itemEntities")`, so `binEntities` and `containerEntities` are never checked against `entity_ids`. Same as EML-13 G9 and EML-07 G5 |

### 4.3 AI Engine

| Capability | Status | Evidence |
|---|---|---|
| Single Django pipeline: input screen, cost controls, provider, Guardrail, contract validation, output policy, audit | Implemented and merged | `lai/apps/ai/services/pipeline.py:1-37, 135, 357-380` |
| Fake provider for tests | Implemented and merged | `providers/fake.py:79-111` |
| Code-authored fallbacks | Implemented and merged | `fallbacks.py:1-20, 94-116` |
| Output policy blocks AI claims of learning judgment | Implemented and merged | `content_safety.py:53, 132` |
| Cost controls (#287) | Implemented and merged | `cost_settings.py:17-42`, `models.py:79-82, 266` |
| AI Adventure Director: chooses one authored component from a validated signal | Implemented and merged (flags off by default) | `ai/services/adventure_director.py:1-21, 114-138`; `adventure/contracts.py:31-37`; `adventure/flags.py:5-42` |
| Deterministic next-activity ranker | Implemented and merged | `lai/apps/education/director.py:1-23, 262` |
| Derived learning profile | Implemented and merged; `adaptive_profile()` has no consumer outside its module | `education/learning_profile.py:167-227` |
| AI generation of puzzle configs or challenges | Not implemented (Question Studio drafts only, staff-approved, never at runtime) | `question_studio/generation.py:1-8`, `selection.py:1-10` |
| Adaptive challenge difficulty (#298, LAI 09) | In an open PR | Chests only |
| Adaptive selector consolidation (#309, LAI 10) | Design only (open PR) | 10 inconsistencies; I1 is different difficulty for the same child once #298 merges |
| LAI-AI-07, dynamic quest generation (LAI 10 since OD-25) | Not implemented; planned in #418 (`docs/engineering/ai-06-07-design-test-plan.md`), not yet on main | Referenced only in #332 and the #284 body |
| `docs/ai/AI_ADVENTURE_ENGINE.md` | Missing on main although cited | `adventure_director.py` docstring |

### 4.4 Asset Engine

| Capability | Status | Evidence |
|---|---|---|
| Scene asset index (ids per region, build-time snapshot) | Implemented and merged | `content/derived/scene-asset-index.json`; `runtime/sceneAssetIndex.test.ts:23-46`; `runtime/locationAssetUsage.ts:26-60` |
| id to model resolution, bundled or Django-published | Implemented and merged | `assets/assetResolver.ts:4-84`; `lai/apps/assets/resolver.py:1-25` |
| Extensions declare their asset ids from config; undeclared loads refused | Implemented and merged | `extensionRegistry.ts:153-158, 205-213`; `createLocationEngine.ts:1978-1981` |
| Asset metadata: category, tags, LOD, bounds, collision profiles | Implemented and merged | `catalog/models.py:476, 530+`; `assets/models.py:104-107, 268-338` |
| Per-asset anchors, sockets, interaction points | In an open PR (#300 ASSET-NAV-01, LAI 14; owner decisions open) | |
| Role or slot vocabulary ("sortable item", "bin") and slot resolution | Not implemented | Tags are free slugs; bundled `ASSET_MANIFEST` has no category or tags |

### 4.5 Navigation Engine

| Capability | Status | Evidence |
|---|---|---|
| Destination registry, standard exits, harbor target, safe paths | Implemented and merged (#296, #310) | `react/src/features/portal/destinations/*`; `docs/engineering/game-engine/standard-exits.md` |
| Exit participant: save in-flight writes on leave, confirm mid-encounter | Implemented and merged | `portal/exit/exitCoordinator.ts:20-117`; `IslandExitContext.tsx:74-191`; one caller, `ThreeLocationWorldView.tsx:307-311` |
| Unsaved-work guard and Back/Forward guard | In an open PR (#313, #323, #328, LAI 04) | |
| Spatial checkpoints and adventure-session resume | Implemented and merged | `discovery/api.ts:176`; `stepRunnerApi.ts:82-85` |
| Resume of an in-progress mechanic after leaving or refresh | Not implemented | Only server step sessions and region checkpoints survive |
| World graph, objective ids, server destination access | Design only (NAV-ENGINE-02, LAI 12, backlog) | EML objectives use these ids (LAI-17) |
| Navigation docs folder `docs/engineering/navigation/` | Not on main (review doc in an open PR, #319) | |

### 4.6 Platform neutrality

**Neutral data today:**
- the content export (12 files, `schemaVersion` 4, `content/schema/content.schema.json`), with the Django importer accepting versions 2 to 4 (`lai/apps/catalog/importer.py:58`);
- the golden vectors in `tests/golden/*.json`, which pin grading, the hint ladder, mastery, quests, rewards, area puzzles and the director;
- the contract vectors `tests/contracts/gameplay-events-v1.json` and `adventure-director-v1.json`.

**Neutral code that a second client could port:**
- `game/src/contracts`, `core`, `sdk`;
- the component validators;
- `region-play/areaPuzzles.ts`;
- `adventureStepBindings.ts` and `worldObjects.ts`.

**TypeScript only (a non-web client would have to reimplement):**
- location manifests;
- the destination registry and exit policy;
- the exit coordinator;
- the mechanic UI logic in `AreaPuzzleLayer.tsx`.

**Not neutral:** `createLocationEngine.ts` (DOM and Three), every `.tsx`, `input/pointerControls.ts`.

Native and mobile clients are out of MVP scope (CLAUDE.md section 12; ADR-010 and ADR-036; `docs/android/ANDROID_GAME_LAUNCH.md:7-12`).

## 5. Risks

### Duplicate events

1. **A retried wrong submission records twice:** two PuzzleAttempt rows, two SkillEvidence rows and an extra mastery exposure. A later correct answer then counts as supported. (`play.py:790`; no idempotency key.)
2. **The engine `gameplay.puzzles` component re-emits `puzzle.completed` on a new visit**, because it has no `alreadySolved` input. Dedupe is left to the consumer by contract (`gameplayEvents.ts:25-26`). Not live today, because no 3D puzzle uses it, but it matters the moment EML moves puzzles into the engine.
3. **`exploration.area.entered` repeats** on each re-entry after leaving (`sdk/lifecycle.ts:191-211`). This is by design, but EML consumers must not treat it as progress.
4. **StrictMode double effects:** the `[event]` effect that applies puzzle moves (`AreaPuzzleLayer.tsx:350-385`) could run twice in development. Unverified at runtime.

### Stuck states

5. **A busy call drops the second action** (`useRegionPlay.ts:148`). A valve goal reached while a call is in flight is not resubmitted (`AreaPuzzleLayer.tsx:520-525`). The manual reset recovers it. Network failures surface as a failed state with no automatic retry (`useRegionPlay.ts:157-166`).
6. **Open REGION sessions never expire**, so their pinned revisions stay forever, and a content fix never reaches that child until they finish or abandon (`play.py:148-152`). No expiry or abandon job was found.
7. **No mechanic resume:** client-held mechanic state is lost on leave or refresh. This is acceptable for short mechanics; longer EML mechanics need a server snapshot or a design rule that they stay short.

### Leaks and isolation

8. **The React world bus has no listener isolation:** one throwing listener stops the rest (`worldEngineEvents.ts:169-181`). The game bus isolates (`eventBus.ts:58-64`).
9. **Extension dispose:**
   - Mounts are keyed by extension id (`createLocationEngine.ts:2048`). A manifest that binds the same extension twice would lose the first mount's `dispose`; no duplicate-binding check was found.
   - The dispose loop has no try/catch (`:2328`), so one throwing extension skips renderer and geometry disposal.
10. **Module-level singletons:** the claim sink and binding (`gameplayClaimSink.ts:32-35`) and the checkpoint `CATALOGUE` (`discovery/checkpoints.ts:443`) could cross-talk between two views or tests.

### Assessment integrity

11. **Answer data is on the client** for CHOOSE, ORDER, SORT and SHARE (`play_state.py:320-356`; client `region-play/areaPuzzles.ts:108-352`).
12. **Client-chosen `variantId` and client-reported `hintsUsed`** shape evidence (`play.py:801-805`).
13. **COLLECT_OBJECT and RETURN_TO_NPC always grade true**, gated only by stage order (`puzzles.py:263-265`). This is acceptable for non-skill kinds, but must stay out of mastery.

### Migration

14. **Kind ids and submission shapes are persisted everywhere:**
    - the `AreaPuzzle.kind` CheckConstraint;
    - revision bodies (`$.kind must stay`);
    - the `area-puzzle` authoring kind;
    - pinned revisions;
    - `PUZZLE_SOLVED` and world-change keys;
    - saved `submission` JSON.

    EML must keep the ids and shapes stable, or version them; it must never rename them.

## 6. EML public-contract outline (proposal, with LAI 01)

The principle: extend what exists. The server stays the only judge, and the engine emits typed events.

**Reconciled with EML-01** (LAI 01, draft #340 @ `760f0b17`, section 9.1). **Split, agreed with LAI 01:**
- MechanicDescriptor and MechanicConfig are LAI 01's (EML-01).
- RuntimeAdapter and the standard events are LAI 04's (EML-19).
- "Mechanic kind" is the EML name and `PuzzleKind` the storage name: the same ids, and no new enum.

### 6.1 MechanicDescriptor (server, LAI 01)

One per kind. It extends `PuzzleRules` rather than replacing it, and is exported as data so any
client can read it.

```text
MechanicDescriptor
  kind                 PuzzleKind id, unchanged (SORT_ITEMS, SHARE_ITEMS, ORDER_SEQUENCE, ...)
  descriptorVersion    semver of this descriptor
  configSchemaVersion  integer; bumps on any change to the band config shape (new)
  configSchema         declarative schema in the content_schema subset, {kind, version, bands} (new; agreed by
                       LAI 01 and LAI 02, EML-01 #340 section 9.1 and EML-07 #337). band_problems stays for
                       cross-field rules; a body must pass both
  submissionSchema     JSON Schema of the closed submission shape (new; generated from _closed)
  grading              reference to PuzzleRules.grade, server only
  evidence             SKILL_KINDS / OPTIONAL_SKILL_KINDS / EVIDENCE_KINDS membership
  skillRule            required / optional / none (from SKILL_KINDS and OPTIONAL_SKILL_KINDS)
  commitMethods        allowed physical and accessible methods, all equal credit (C-2, C-3)
  ageBands             supported bands
  assetSlots           role -> count and constraints (new; needs the Asset Engine gap in 7)
  secretFields         config paths the server must withhold from the client (new; empty for every kind
                       today; filling it is an owner question, see risk 11)
  entitySlots          Area placement bindings (optionEntities, binEntities, ...), kept separate from assetSlots
```

### 6.2 MechanicConfig (server, LAI 01)

The existing `AreaPuzzle` revision body, plus `configSchemaVersion`. The configured puzzle, not the
kind, carries its NAV-ENGINE-02 `objectiveIds` (where it sits in the world graph; LAI-17). There is no new model, so
ADR-047 revisions, pinning and history are unchanged. Old revisions without a version read as
version 1.

### 6.3 RuntimeAdapter (engine, LAI 04)

A pure-TypeScript interface in `game/src/contracts` or `game/src/sdk`, with no React, DOM or Django.
It is a capability in the existing model, so lifecycle, validation and disposal reuse
`core/capabilities.ts` and `core/lifecycle.ts`.

```ts
// Proposal only. Not in code; goes to LAI-17 before Phase 1.
interface MechanicRuntimeAdapter<Config, Move, Proposal> {
  readonly kind: string;                     // PuzzleKind id
  readonly configSchemaVersion: number;      // must match the descriptor's, else refuse to mount
  validate(config: unknown): Result<Config>; // shape only; never correctness
  mount(ctx: MechanicContext, config: Config, resume: MechanicResume): MechanicInstance<Move, Proposal>;
}

interface MechanicInstance<Move, Proposal> {
  apply(move: Move): void;                   // local simulation for feedback only
  propose(): Proposal | null;                // the submission body, matching submissionSchema
  reset(): void;                             // idempotent; no penalty, no loss of earned progress
  dispose(): void;                           // idempotent; removes listeners, systems, colliders
}

interface MechanicResume { alreadySolved: boolean; failedAttempts: number } // from the bootstrap
```

**Context.** `MechanicContext` is the existing extension context, narrowed:
- bus;
- `interceptInteract`;
- `onFrame`;
- `addCollider`;
- `loadModel`, for declared asset ids only.

**Rendering.** The React layer stays a thin host for dialog and HUD only.

**Platform neutrality.** A Unity or mobile client implements the same interface from the exported
descriptor and golden vectors.

### 6.4 Standard educational events (engine, LAI 04)

These are additive members of `lai.gameplay-event` v1, so they take a minor bump under the existing
rules (`public-contracts.md:10-28`). Semantic ids only. None carries correctness.

| Event | Payload (beyond the envelope) | Notes |
|---|---|---|
| `mechanic.started` | kind, puzzleId, configSchemaVersion | Once per mount; not repeated on resume if solved |
| `mechanic.interacted` | kind, puzzleId, commitMethod | For presentation and analytics only |
| `mechanic.submitted` | kind, puzzleId, clientAttemptId | `clientAttemptId` makes a retry idempotent, once the server has the field (gap G2) |
| `mechanic.hintRequested` | kind, puzzleId, hintLevel | The server should count hints (gap G4) |
| `mechanic.reset` | kind, puzzleId | No penalty |
| `mechanic.exited` | kind, puzzleId | Leaving never fails or abandons (standard-exits rule 6) |

**The server result returns as data, never as an event the engine trusts:**
`PuzzleOutcome {correct, solvedNow, alreadySolved, practice, failedAttempts, ...}`
(`serializers.py:656-689`). `claimsForPuzzleOutcome` keeps restating it as `puzzle.completed` and
`learning.answer.submitted` for notifications.

**Rules:**
- `mechanic.submitted` is emitted at most once per proposal.
- A solved mechanic mounts with `alreadySolved` and emits no `puzzle.completed`.
- Every event passes the existing strict validator and gets golden vectors shared with Django.

### 6.5 Integration points

| Engine | How EML plugs in | Change needed |
|---|---|---|
| Game | Adapter as a capability; events on the claim bus | New contract types (LAI-17 review) |
| Asset | `assetIds(config)` as today; slots later | Slot vocabulary (LAI 07, #300) |
| AI | Reads descriptors to choose among authored configs; never grades or writes configs at runtime | LAI 10 (AI-06, and AI-07 since OD-25) |
| Navigation | `useExitParticipant` for in-flight submissions; exit guard for long mechanics; objective ids from NAV-ENGINE-02 | None in Phase 1 |
| Scoring | Unchanged: `solve_puzzle`, SkillEvidence, mastery | Idempotency field (G2) |

## 7. Gaps and dependencies

| # | Gap | Owner | Existing ticket | Blocks |
|---|---|---|---|---|
| G1 | Declarative config schemas and submission shapes, `configSchemaVersion` | LAI 01 + LAI 02 | EML-01 #340, EML-07 #337 | Phase 1 descriptor |
| G2 | Client attempt id on `PuzzleAttempt` (DB schema change) | LAI 01 + LAI 06 | none: new, owner question Q1 | Retry idempotency |
| G3 | Withhold secret answer fields from the bootstrap | LAI 01 + LAI 06 + LAI 08 | none: new, owner question Q2 | Assessment integrity |
| G4 | Server-recorded served variant and hint count | LAI 06 | none: new | Evidence integrity |
| G5 | Engine mechanic adapter and standard events | LAI 04 | EML-20 onwards (to be created) | Phase 2 |
| G6 | `alreadySolved` resume input for engine puzzles | LAI 04 | EML-20 onwards | Duplicate-claim safety |
| G7 | React world bus listener isolation; extension dispose hardening; duplicate-binding check | LAI 04 | none: new, small | Leak safety |
| G8 | Asset slot vocabulary and resolution | LAI 07 / LAI 14 | #300 ASSET-NAV-01 | Cross-realm reuse (Phase 3) |
| G9 | Mechanism providers mapped to server kinds | LAI 11 + LAI 01 | #315 (CONFLICTING), #306 | Physical mechanics |
| G9a | PRESS never sent; `commitMethod` blank for ACTION, panel and placement answers; no ORDER_SEQUENCE lever submit | LAI 03 + LAI 04 | EML-13 G2, G5, G6 (#338) | Accurate evidence of the physical route (credit is unaffected) |
| G10 | Objective ids | LAI 12 | NAV-ENGINE-02 | Descriptor `objectiveIds` |
| G11 | Selector consolidation | LAI 10 / LAI 09 | #309, #298 (AI-06) | Phase 5 adaptivity |
| G12 | LAI-AI-07 scope on GitHub | LAI 10 (OD-25) | Trello only | Phase 5 Director |
| G13 | REGION session expiry or pin refresh | LAI 06 | none: new | Content fixes reaching children |
| G14 | SORT and SHARE entity map validation (confirmed) | LAI 01 | EML-13 G9, EML-07 G5 | Authoring safety |
| G15 | `docs/ai/AI_ADVENTURE_ENGINE.md` missing | LAI 09 / LAI 10 | none | Docs |

**Phase 1 order:** G1, then G5 and G6 (engine), with G2, G3 and G4 decided by the owner first.
G7 can land at any time as hardening.

## 8. Draft ADRs (unnumbered; numbers reserved in the main registry only when accepted)

**Draft ADR A: Mechanic kinds reuse PuzzleKind.**
- EML adds no new enum and no new model.
- The descriptor extends `PuzzleRules`; config stays the `AreaPuzzle` revision body, with
  `configSchemaVersion`.
- Kinds are never renamed. A breaking shape change means a new kind or a new schema version that is
  read side by side with the old.

**Draft ADR B: The mechanic runtime is an engine capability.**
- The runtime adapter lives in `game/` as pure TypeScript and is installed as a capability.
- React hosts the dialog and HUD only.
- The engine never grades; it proposes a submission and renders the server's outcome.
- Supersedes the React-only `AreaPuzzleLayer` pattern for new mechanics; existing puzzles migrate
  one kind at a time with parity tests.

**Draft ADR C: Standard educational events extend `lai.gameplay-event` v1.**
- The `mechanic.*` events are added as a minor version, with golden vectors shared with Django.
- They never carry correctness.

**Draft ADR D: Submission idempotency and answer secrecy.**
- A client attempt id is added to puzzle submissions.
- Each kind declares secret config paths, which the bootstrap withholds.
- Grading inputs that need them are read on the server only.
- Needs owner approval (database schema change, behaviour change for the four quiz-like kinds).

## 9. Questions for the owner

1. **Q1. Retry idempotency.** May we add a client attempt id to `PuzzleAttempt`? This is a database
   migration. Without it, a network retry of a wrong answer counts twice in mastery.
2. **Q2. Answer secrecy.** Should the four quiz-like kinds stop sending answers to the browser? The
   client would then lose instant local "that's not it yet" feedback for those kinds and wait for
   the server.
3. **Q3. Mechanic resume.** Must a mechanic resume mid-way after leaving or a refresh, or is
   "mechanics stay short, and a solved one stays solved" enough for the MVP?
4. **Q4. Mechanic runtime.** Approve the direction that mechanics become engine capabilities (Draft
   ADR B), with React as host only? This is a larger change than wrapping the current React layer.
5. **Q5. Long-lived sessions.** Should open region visits expire or re-pin after a content fix?

## 10. Not verified

- Draft PRs #298, #300, #306, #309, #315 and #320 were read from their descriptions only.
- StrictMode double application in `AreaPuzzleLayer` (risk 4) and the duplicate extension binding
  (risk 9) are code-reading findings, not reproduced.
- Whether each gameplay component in `game/src/components` is free of `three` imports was not
  checked file by file.
- The ownership rows for LAI-09 to LAI-13 come from LAI-17 (2026-12-08), not from a roster document
  on main.
