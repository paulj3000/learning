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
