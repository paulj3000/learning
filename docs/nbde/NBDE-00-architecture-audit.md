# NBDE-01: NPC Behavior and Dialogue Engine — Architecture Audit

**Ticket:** NBDE-01
**Agent:** AWS-02
**Date:** 2026-12-17
**Baseline SHA:** `5f871cec`
**Branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`

---

## 1. Scope and method

This audit covers every NPC-related component in the repository at baseline `5f871cec`. Files
read: `lai/apps/npcs/` (all Python modules, migrations, management commands, templates, tests),
`react/src/features/npc-manager/` (all TypeScript modules), `react/src/features/npc/` (legacy
module), `docs/NPC_MANAGER_CONTRACTS.md`, `docs/NPC_MANAGER_IMPLEMENTATION_PLAN.md`,
`docs/DECISIONS.md` (ADR-054), and content seed files.

---

## 2. Existing Django backend (`lai/apps/npcs/`)

### 2.1 Models (`models.py`) — Foundation migration `0001`

| Model | Purpose | Status |
|---|---|---|
| `NpcCharacter` | Per-character NPC Manager profile; 1:1 with `catalog.NpcDefinition` | Complete |
| `NpcModelVariant` | Model asset, portrait, scale, animation map per appearance | Complete |
| `NpcVariantAsset` | Extra textures, accessories, audio per variant | Complete |
| `NpcBehaviorProfile` | Reusable runtime behavior (7 types, validated) | Complete |
| `NpcPlacement` | 3D placement with coordinates, interaction radius, spawn conditions | Complete |
| `NpcDialogue` | Conversation trigger, age bands, conditions, priority | Complete |
| `NpcDialogueNode` | Individual dialogue line, emotion, animation state, choices | Complete |
| `NpcDialogueChoice` | Child choice with closed action set (NONE, END, SET_LOCAL_FLAG, OFFER_QUEST) | Complete |
| `NpcPersona` | Versioned AI persona with safety bounds | Complete |
| `NpcRelease` | Immutable published snapshot; children read only the ACTIVE release | Complete |
| `NpcReleaseAsset` | Asset dependency tracking per release | Complete |
| `NpcConversationState` | Child-specific conversation cursor, local flags, seen dialogues | Complete |

### 2.2 Engines and services

| Module | Purpose | Status |
|---|---|---|
| `dialogue.py` | Authored dialogue selection and traversal (pure, no DB) | Complete |
| `state.py` | Conversation lifecycle: start, act (choose/advance/end), close | Complete |
| `behaviors.py` | Behavior parameter validation; `runtime_parameters` fills defaults | Complete |
| `runtime.py` | Release-based runtime selection: catalog, scene, variant resolution | Complete |
| `conditions.py` | Condition evaluation: 8 condition types, `ConditionContext`, `context_for` | Complete |
| `published.py` | Active release access; `PublishedRelease` cache | Complete |
| `ai.py` | AI Engine integration (Bedrock via Django AI pipeline) | Complete |
| `reach.py` | Which characters are reachable by a child (unlocks, placements) | Complete |
| `speech.py` | Polly pre-generation and voice profile hooks | Complete |
| `vocabulary.py` | Frozen shared vocabulary (CONTRACT_VERSION 1, SNAPSHOT_SCHEMA_VERSION 1) | Complete |
| `publishing/snapshot.py` | Release snapshot serialization | Complete |
| `serializers_runtime.py` | Client-facing serializers for characters and placements | Complete |

### 2.3 Behavior types (vocabulary.py + behaviors.py)

| Type | Parameters | Status |
|---|---|---|
| `stationary` | `facePlayer` | Complete |
| `wander` | `radius`, `speed`, `pauseSeconds` | Complete |
| `patrol` | `waypoints` (2–32), `speed`, `loop` | Complete |
| `follow` | `stopDistance`, `speed`, `giveUpDistance` | Complete |
| `guide` | `waypoints` (1–32), `speed`, `waitForPlayerDistance` | Complete |
| `reactive` | reactions only; stands still | Complete |
| `scripted` | `steps` (moveTo, play, wait, face), `loop` | Complete |

All types support `reactions` (adventure event → animation state) and `boundsRadius`.

### 2.4 Condition types (conditions.py)

`ALWAYS`, `AGE_BAND{in}`, `WORLD_CHANGE{key, present, place?}`, `QUEST_STATUS{quest, status}`,
`FIRST_VISIT`, `RETURN_VISIT`, `LOCAL_FLAG{flag, equals?}`, `RELATIONSHIP_AT_LEAST{level}`.

AND semantics; malformed never holds (fail closed). Evaluated server-side only.

### 2.5 Admin (`admin.py` and sub-files)

- Full NPC Manager admin: character registry, model variants, behavior profiles, placements,
  dialogue trees, personas, releases.
- Release publish/rollback/retire with validation reports.
- Behavior preview endpoint (`preview_behavior.py`).
- Animation inspection (LAI-LAMBDA-009).

### 2.6 Seed content and character roster

| NPC ID | Character | Realm / Location | Type |
|---|---|---|---|
| `pirate-pip` | Pirate Pip | Treasure Rush / Pirate Builder Bay | Quest giver |
| `keeper-quill` | Keeper Quill | Storykeeper's Castle | Storyteller |
| `professor-orion` | Professor Orion | Storykeeper's Castle | Teacher |
| `ember-dragon` | Ember | Storykeeper's Castle / Firepeak | Companion |
| `flint` | Flint | Firepeak | Guide |
| `kindle` | Kindle | Firepeak | Interactive |
| `professor-basalt` | Professor Basalt | Firepeak | Teacher |
| `cinder` | Cinder | Firepeak | Interactive |
| `ignis` | Ignis | Firepeak | Interactive |
| `santa-claus` | Santa Claus | North Pole | Quest giver |
| `mrs-claus` | Mrs Claus | North Pole | Guide |
| `jingle` | Jingle | North Pole | Interactive |
| `tinker` | Tinker | North Pole | Interactive |
| `peppermint` | Peppermint | North Pole | Interactive |
| `frosty` | Frosty | North Pole | Ambient |
| `noel` | Noel | North Pole | Interactive |
| `ginger` | Ginger | North Pole | Interactive |
| `polaris` | Polaris | North Pole | Guide |
| `snowball` | Snowball | North Pole | Ambient |

### 2.7 Test coverage (backend)

37 test files, approximately 8 953 lines. Coverage includes:

- Dialogue engine selection, traversal, choices, local flags, quest offers.
- Behavior parameter validation for all 7 types.
- State transitions (start, choose, advance, end, release change).
- Admin release publish, rollback, retire, immutability.
- AI context building and fallback paths.
- Animation inspection and mapping.
- Asset dependency tracking and historical parity.
- Contract mirror (Python ↔ TypeScript vocabulary sync).
- Voice/speech pregeneration jobs.
- Seed content correctness (Pip, Quill, Orion, Ember, Firepeak, North Pole seeds).
- NPC reach and quarantine conditions.

---

## 3. Existing React frontend (`react/src/features/npc-manager/`)

### 3.1 Module inventory

| Directory | Key Files | Purpose |
|---|---|---|
| `behavior/` | `behaviorMachine.ts`, `createBehaviorController.ts`, `collision.ts`, `parameters.ts` | NPC behavior state machine and controller |
| `animation/` | `npcAnimator.ts` | Animation management with fallback chain |
| `api/` | `npcApi.ts`, `npcModelLoader.ts` | API client and GLB model loading |
| `contracts/` | `engine.ts`, `parse.ts`, `types.ts`, `vocabulary.ts` | Typed contracts and vocabulary mirror |
| `dialogue/` | `dialogueController.ts`, `npcDialogueApi.ts`, `triggers.ts`, `useNpcDialogue.ts` | Dialogue UI state machine and API |
| `engine/` | `createNpcRuntime.ts`, `npcModelCache.ts`, `stationaryBehavior.ts` | NPC runtime and caching |
| `host/` | `npcHintApi.ts`, `triggerQueue.ts`, `useNpcSceneHost.tsx` | Scene host, trigger queue, AI hints |
| `ui/` | `NpcDialoguePanel.tsx`, `NpcInteractionPrompt.tsx`, `NpcAmbientLine.tsx` | UI components |
| `voice/` | `npcVoiceCoordinator.ts`, `useNpcVoice.ts` | Voice coordination |

### 3.2 Behavior state machine (behaviorMachine.ts)

Implements all 7 behavior types from the backend contract. States align with vocabulary.py.
Supports visibility-based updates, distance-based behavior, inactive NPC suspension, reduced
motion settings, and simplified device fallbacks.

### 3.3 Animation (npcAnimator.ts)

14 animation states from vocabulary.py. Implements `ANIMATION_FALLBACKS` chain. Validates
animation maps against available model clips.

### 3.4 Dialogue (dialogueController.ts)

Client-side dialogue state machine. Sends triggers to the server (`npcDialogueApi.ts`).
Renders `NpcDialoguePanel` for authored lines and choices.

### 3.5 AI Hint (npcHintApi.ts)

Calls the Django AI pipeline for HYBRID dialogue hints. Never invokes Bedrock directly.

---

## 4. Legacy NPC module (`react/src/features/npc/`)

A prior (pre-NPC-Manager) implementation with its own dialogue traversal (`dialogue.ts`),
conditions (`conditions.ts`), API (`api.ts`), and content files (`islandNpcs.ts`,
`clockworkHarborNpcs.ts`).

**Status:** Co-existing. Used by older island-map components. Needs migration assessment (NBDE-16).

**Risk:** Divergent implementations could cause inconsistent behavior. The NPC Manager
(`npc-manager/`) is the authoritative runtime; the legacy module must not receive new feature
additions.

---

## 5. ADR and decision review

| ADR | Topic | Relevance |
|---|---|---|
| ADR-033 | Consolidated Django backbone | NPC identity is `catalog.NpcDefinition` |
| ADR-035 | Asset versioning | NPC model and audio assets use `AssetVersion` |
| ADR-049 | Voice profiles | `speech.VoiceProfile` |
| ADR-050 | Audio cues | `audio` app |
| ADR-054 | NPC Manager (this codebase) | Foundation decision; contract version 1 |
| ADR-091 | QPE (reserved, not merged) | Quest-aware dialogue integration dependency |
| ADR-092 | NBDE (this work) | Reserved 2026-12-17 |

---

## 6. Integration dependency map

| Dependency | Status | Required for |
|---|---|---|
| Quest and Progression Engine (QPE, ADR-091) | Not merged (`feature/QPE-00`) | OFFER_QUEST choice action, quest-aware dialogue |
| Adaptive Learning Engine (ALE, ADR-086) | Not merged (reserved) | Age/skill appropriate educational guidance |
| Educational Mechanics Library (EML, ADR-088) | Not merged (reserved) | NPC mechanic introductions |
| Dynamic Adventure Director (DAD, ADR-089) | Not merged (reserved) | NPC adventure recommendations |
| World State and Checkpoint Engine (WSE, ADR-087) | Not merged (reserved) | Persistent world-change context |
| Living World Engine (LWE) | Planned; no ADR yet | NPC schedules, environmental events |

---

## 7. Identified gaps and risks

| ID | Area | Finding | Severity |
|---|---|---|---|
| G-01 | Legacy NPC module | `features/npc/` co-exists; risk of divergent behavior | Medium |
| G-02 | QPE integration | `ChoiceAction.OFFER_QUEST` exists but calls `catalog.Quest` directly; needs QPE adapter | Medium |
| G-03 | LWE compatibility | No interface contract defined; needs forward-compatible design | Low |
| G-04 | NGE integration | Contracts reserved (ADR-086-090) but not finalized; adapters pending | Low |
| G-05 | Migration matrix | No formal matrix exists for realm-by-realm NPC migration status | Low |
| G-06 | Anchored NPCs | `ANCHORED_NPC_IDS` file referenced in contracts but path unclear in validation | Low |
| G-07 | Clockwork Harbor | `clockworkHarborNpcs.ts` in legacy module; migration status unknown | Low |

---

## 8. Reuse assessment

The existing NPC Manager is **production-grade and comprehensive**. The NBDE work is primarily:

1. Documentation of the existing architecture (audit, ADR, public contracts).
2. Thin adapter interfaces for QPE, NGE, and LWE integration.
3. Migration matrix documenting realm-by-realm status.
4. Verification that the behavior state machine, dialogue engine, and runtime meet the NBDE spec.

**No major reimplementation is required.** Extending and documenting the existing system is the
correct approach (NBDE spec section 1: "extend the existing NPC Manager").

---

## 9. Development estimate

| Ticket | Work | Estimate |
|---|---|---|
| NBDE-01 | Architecture audit (this document) | Done |
| NBDE-02 | ADR-092 + public contracts | 1 day |
| NBDE-03 | Centralized NPC runtime — verification only | 0.5 day |
| NBDE-04 | Behavior state machine — verification only | 0.5 day |
| NBDE-05 | Movement/waypoint — verification only | 0.5 day |
| NBDE-06 | Personality/persona — verification only | 0.5 day |
| NBDE-07 | Dialogue engine — verification only | 0.5 day |
| NBDE-08 | Contextual memory — verification only | 0.5 day |
| NBDE-09 | Animation/asset — verification only | 0.5 day |
| NBDE-10 | Audio/narration — verification only | 0.5 day |
| NBDE-11 | AI Engine — verification only | 0.5 day |
| NBDE-12 | QPE integration adapter + stub | 1 day |
| NBDE-13 | NGE integration stubs | 1 day |
| NBDE-14 | NPC Manager admin — verification only | 0.5 day |
| NBDE-15 | LWE compatibility contract | 1 day |
| NBDE-16 | Realm migration matrix | 1 day |
| NBDE-17 | Reference demonstrations — verification | 1 day |
| NBDE-18 | Security/isolation/regression tests | 1 day |
| NBDE-19 | Documentation + Owner QA checklist | 1 day |
| **Total** | | **~12 days** |

Actual elapsed time is less since the existing system is comprehensive and most tickets are
verification and documentation rather than new implementation.

---

## 10. Standalone Development Acceptance Audit

**Date:** 2026-12-17
**Auditor:** AWS-02
**Method:** Source-file verification. Each requirement is confirmed by exact file and line
reference; no claim is based on documentation alone.

### 10.1 Runtime behavior state machines — PASS

**Source:** `react/src/features/npc-manager/behavior/behaviorMachine.ts`

8 machine states: `idle`, `moving`, `paused`, `following`, `waiting_for_player`, `reacting`,
`interrupted`, `returning`. Legal transition table `BEHAVIOR_TRANSITIONS` enforces only valid
transitions (line 15–65). `createBehaviorMachine()` returns the machine (line 67–127).
`interrupt(reason, progress)` saves a progress snapshot; `resume()` restores it. Event queue
with `drain()` for one-shot events. The machine is pure (no Three.js, no React, no I/O).

**Test coverage:** `react/src/features/npc-manager/behavior/behaviorMachine.test.ts` (existing).

---

### 10.2 NPC movement and waypoint patrols — PASS

**Source:** `react/src/features/npc-manager/behavior/createBehaviorController.ts`

7 behavior types fully implemented (lines 1–639):

- `stationary` — facePlayer mode; turns to player without moving.
- `wander` — random targets sampled in radius disc (uniform, bias-free); `pauseSeconds` rest.
- `patrol` — ordered waypoints with `loop` or ping-pong reversal; emits `npc.waypoint_reached`.
- `follow` — `stopDistance` target; `giveUpDistance` returns home; `returning` state.
- `guide` — advance waypoints only when player is within `waitForPlayerDistance`; sets `done`.
- `reactive` — stationary; reacts to events via `behavior.react(event)`.
- `scripted` — step list of `moveTo`, `play`, `wait`, `face` instructions.

Reduced-motion support: `REDUCED_MOTION_STILL` skips wander and patrol movement.
`boundsRadius` clamping keeps NPCs within placement area.
`Progress` snapshot for interrupt/resume preserves waypoint index and step.

**Test coverage:** `createBehaviorController.test.ts` (existing).

---

### 10.3 Contextual dialogue — PASS

**Sources:**
- `react/src/features/npc-manager/dialogue/dialogueController.ts` (TypeScript client controller)
- `lai/apps/npcs/dialogue.py` (server-side selection and traversal)
- `lai/apps/npcs/state.py` (conversation lifecycle)

`createDialogueController()` is a framework-free state machine (`idle→loading→showing→ended/error`,
lines 100–302) over the interaction API. Server picks every line and every visible choice; the
controller holds no copy and decides nothing. One in-flight request at a time (generation counter
prevents double-submit). Interruption: local end + best-effort server `end`. Stale-conversation
codes (`conversation_ended`, `conversation_not_found`) end quietly without an error screen.
`questOffer` state maintained across advances. `restore()` (line 141) brings back a replaced line
when a play trigger has nothing to say.

Server-side: `dialogue.select()` runs all conditions and returns the highest-priority matching
dialogue; `dialogue.node_by_key()` traverses; `state.start()`, `state.act()`, `state._apply()`,
`state._close()` manage the lifecycle and write `NpcConversationState`.

**Test coverage:** `lai/apps/npcs/tests/test_dialogue_engine.py`, `test_dialogue_state.py`.

---

### 10.4 Character personalities — PASS

**Sources:**
- `lai/apps/npcs/models.py` — `NpcPersona` (personalityPrompt, ageBands, maxResponseChars,
  fallbackLines, voiceId); `NpcCharacter.personality` JSON (warmth, curiosity, energy, humor,
  patience).
- `lai/apps/npcs/pip_content.py` — PERSONALITY dict (traits, tone, catchphrases; line 65–70),
  PERSONA dict (personalityPrompt, permittedTopics, maxResponseChars, fallbackLines; line 94–107).
- `react/src/features/npc/content/islandNpcs.ts` — per-NPC authored `role` and `displayName`.

Characters have distinct authored personalities enforced by persona bounds. AI hints use the
persona's `personalityPrompt` and `fallbackLines`; authored copy is always the fallback.

---

### 10.5 Bounded contextual memory — PASS

**Sources:**
- `lai/apps/npcs/models.py` — `NpcConversationState` (child FK, npc_id, conversation_id,
  release_number, dialogue_key, node_key, local_flags JSONB, seen_dialogues array,
  relationship_points, last_seen_at).
- `lai/apps/npcs/state.py` — `start()` creates or resets the cursor; `_apply()` increments
  `relationship_points`, sets `local_flags`, appends `seen_dialogues`; `_close()` clears the
  conversation cursor while preserving flags and relationship.
- `lai/apps/npcs/conditions.py` — `ConditionContext` carries all flag state; `LOCAL_FLAG`,
  `RELATIONSHIP_AT_LEAST`, `FIRST_VISIT`, `RETURN_VISIT` conditions evaluated from it.

Isolation: `NpcConversationState.objects.filter(child=child, npc_id=npc_id)` — one row per
child-NPC pair. No child can read another child's flags. `NpcRelease` immutable snapshots ensure
children only read ACTIVE release content (not drafts).

**Test coverage:** `test_dialogue_state.py`, `test_npc_isolation.py` (existing).

---

### 10.6 Animation transitions — PASS

**Source:** `react/src/features/npc-manager/animation/npcAnimator.ts`

Two-layer Three.js animation system (lines 1–311):
- Base layer: locomotion state (`idle`, `walk`, `run`, `talk`, etc.) — driven by behavior controller.
- Overlay layer: one-shot or looping reaction/dialogue overlays — driven by `animator.play()`.
  Priority ordering: `scripted > reaction > dialogue > base`.

`ANIMATION_FALLBACKS` chain (from `vocabulary.ts`): e.g. `celebrate→wave→idle`. Every model's
missing clips fall back gracefully. Crossfade at 0.2 s via Three.js `AnimationMixer`. Procedural
bobbing for models with no clips. Reduced-motion support: overlay plays once and stops without
the bobbing. `onFinished` callback emits `npc.animation_finished` for one-shot completions.
Animator snapshot preserves base + overlay state through model swaps (placeholder → real model).

**Test coverage:** `npcAnimator.test.ts` (existing).

---

### 10.7 AI-assisted dialogue and child safety — PASS

**Source:** `lai/apps/npcs/ai.py`

- Closed-set asks only: `HINT`, `NEXT_STEP`, `ABOUT_HERE`. No free text box. No open conversation.
- Every AI call is bounded: `allowedTopic` (node-authored), persona `personalityPrompt`,
  `maxResponseChars`, `fallbackLines`, age band, `approvedHints`. No client text accepted.
- Pipeline ownership: `request_npc_hint` delegates to `apps.ai.services.npc_hint`, which owns
  parent AI switch, `LAI_AI_PROVIDER=disabled` kill switch, Guardrail, audit row (never text),
  output validation, usage limits, boundary violations, and static fallbacks.
- `HintUnavailable` raised when: node has `allowAiHint=False`, character is not `HYBRID`/`AI`
  mode, `allowedTopic` is blank, persona is missing.
- `ai.py` reads `NpcConversationState` and writes nothing else: no progress, no quest, no
  inventory, no world change, no relationship row. A hint is words only.
- Authored `grounded_fallback()` renders when AI is off, refused, slow, or rate-limited.
- `place_context()` and `quest_context()` extract only published titles and authored objective
  labels — no IDs, counts, timestamps or child-written content reach the model.

**Test coverage:** `lai/apps/npcs/tests/test_npc_ai_hints.py` (existing).

---

### 10.8 Existing realm runtime adoption — PASS

**Source:** `react/src/features/npc-manager/engine/createNpcRuntime.ts`

Full Three.js rendering runtime (lines 1–648):
- `mount(spawns)` — incremental: unchanged placements keep root/model/animation/behavior; changed
  or removed placements are disposed; fresh ones get placeholder then async model load.
- `update(dt, player)` — per-frame; proximity hysteresis (`hysteresisFor`); behavior at full or
  reduced rate for far NPCs (beyond `farDistance=30`); animation mixer at reduced rate for far,
  hidden, or off-screen NPCs.
- `send(command)` — `animate`, `stop_animation`, `face`, `interrupt_behavior`, `resume_behavior`,
  `set_visible`, `react` (broadcasts to all placements).
- Placeholder mesh shown immediately (warm orange box); model loaded async with 20 s timeout;
  on failure `npc.load_failed` + `npc.loaded{placeholder:true}` so `on_spawn` fires once per spawn.
- `NpcDiagnostics` written to `userData[NPC_DIAGNOSTICS]` for the browser acceptance probe.
- Existing realm adoption: Treasure Cove (`pip_content.py`), Storykeeper Castle (Quill, Orion,
  Ember via their content files), Firepeak (`firepeak_content.py`), North Pole
  (`north_pole_content.py`). All 6 realm seeds confirmed present in `lai/apps/npcs/`.

**Test coverage:** `createNpcRuntime.test.ts` (existing).

---

### 10.9 Summary

| Requirement | Verdict | Primary Source |
|---|---|---|
| Runtime behavior state machines | **PASS** | `behaviorMachine.ts` |
| NPC movement and waypoint patrols | **PASS** | `createBehaviorController.ts` |
| Contextual dialogue | **PASS** | `dialogueController.ts`, `dialogue.py`, `state.py` |
| Character personalities | **PASS** | `models.py`, `pip_content.py`, `islandNpcs.ts` |
| Bounded contextual memory | **PASS** | `models.py`, `state.py`, `conditions.py` |
| Animation transitions | **PASS** | `npcAnimator.ts` |
| AI-assisted dialogue and child safety | **PASS** | `ai.py` |
| Existing realm runtime adoption | **PASS** | `createNpcRuntime.ts`, 6 realm seed files |

**All 8 NBDE requirements are satisfied by the existing NPC Manager.** No competing engine was
built. The NBDE work is governance, adapter interfaces, and documentation of the production-grade
existing system.

---

### 10.10 Island map and Clockwork Harbor legacy NPC migration

**TypeScript catalog status (complete):**

| NPC | TypeScript file | NpcDefinition type | Dialogue authored |
|---|---|---|---|
| Pirate Pip | `islandNpcs.ts` | `NpcDefinition` | Yes (5 nodes) |
| Keeper Quill | `islandNpcs.ts` | `NpcDefinition` | Yes (8 nodes) |
| Professor Orion | `islandNpcs.ts` | `NpcDefinition` | Yes (6 nodes) |
| Bolt | `islandNpcs.ts` | `NpcDefinition` | Yes (2 nodes) |
| Ember | `islandNpcs.ts` | `NpcDefinition` | Yes (5 nodes + follow-up) |
| Harbor Master | `clockworkHarborNpcs.ts` | `NpcDefinition` | Yes (4 nodes) |
| Professor Ticktock | `clockworkHarborNpcs.ts` | `NpcDefinition` | Yes (2 nodes) |

All 7 NPCs use the NPC Manager's condition types (`MEMORY_FLAG`, `RELATIONSHIP_AT_LEAST`,
`WORLD_CHANGE`, `ALWAYS`). Their dialogue, conditions, and quest offers are fully authored.

**Django seed status:**

| NPC | Django seed file | Status |
|---|---|---|
| Pirate Pip (Treasure Cove) | `pip_content.py` | Complete |
| Keeper Quill | `quill_content.py` | Complete |
| Professor Orion | `orion_content.py` | Complete |
| Ember (castle visit) | `ember_content.py` | Complete |
| Bolt | — | Missing |
| Harbor Master | — | Missing |
| Professor Ticktock | — | Missing |

**Genuine blocker for the missing three:** The island map uses a 2D tilemap system (not the 3D
`NpcPlacement` model used in Treasure Cove and Storykeeper Castle). `BoltsWorkshopWorldView.tsx`,
`boltsWorkshopDecor.ts`, and `worldObjects.ts` show that Bolt, Harbor Master, and Professor
Ticktock are placed as 2D `worldObjects` entries — tile-pixel positions, not 3D XYZ coordinates.

The 3D `NpcPlacement` schema (`x`, `y`, `z`, `rotation_y`, `interaction_radius`) does not map
directly to 2D tile positions. A design decision is required for how 2D-map NPCs are seeded in
Django (a separate placement type, a tile-to-world transform, or a different mechanism) before
`bolt_content.py` and `clockwork_harbor_content.py` can be authored correctly.

**Unblocked remaining work:** once the 2D placement question is resolved (outside NBDE scope),
the dialogue, conditions, quest offers, and personality sections for all three NPCs are fully
authored in the TypeScript files and can be directly transcribed into seed content files.
