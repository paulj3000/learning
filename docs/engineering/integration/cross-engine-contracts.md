# Cross-engine contract matrix

- **Status:** Proposed (ENG-QA-01, LAI 16). Documentation only. Not owner-accepted.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-07
- **Baseline:** `main` at `5c53ef9a` (`origin/main`, 2026-12-07). Every path, export and test named
  here was checked on that commit. Anything on a branch or an open pull request is left out.
- **Related tickets:** ENG-QA-01 (this card); source cards NAV-ENGINE-01, ASSET-NAV-01, LAI-AI-20
  (named in the ticket; none of them has a file on `main`); existing GE, NAV and AI cards
- **Related ADRs:** ADR-012, ADR-020, ADR-033, ADR-044, ADR-045, ADR-054
- **Companion:** [reference-adventure.md](reference-adventure.md)

## 1. How to read this page

The owner's four-engine brief is not on `main`. The engine boundaries below come from the ticket
and from the code. Where this page draws a line that no document on `main` draws, the row says
**(inferred)**.

| Mark | Meaning |
|---|---|
| **existing** | A public interface on `main` with a test, and code that uses it in production paths |
| **partial** | Some of the interface exists, but a side is missing: no production adapter, no caller, no test, or two competing sources |
| **missing** | No interface on `main` |
| **(inferred)** | This page's own conclusion, drawn from code. Not stated by any document on `main` |

"Public" means:

- for `game/`: a subpath in `game/package.json` `exports`;
- for Django: a URL in an app's `urls.py`, or a module the app documents as its entry point;
- for React: a module other features import.

Paths are relative to the repository root.

## 2. Ownership matrix

| Engine | Owns (code on `main`) | Public surface | Must not |
|---|---|---|---|
| **Game Engine** | `game/` (`@lai/game-engine` 0.2.0); host `react/src/features/game-engine/`; the live location runtime `react/src/features/island-map/three/runtime/` (transitional second runtime; owns movement, camera and live platforms inside 3D Areas) | `game/package.json` `exports` (the root, 15 named subpaths and a `./*` wildcard); [public-contracts.md](../game-engine/public-contracts.md) | Grade, award, or call AI or Django (CLAUDE.md section 19; `game/src/boundary.test.ts`) |
| **Asset Engine** | `lai/apps/assets/` (library, validation, licences, delivery); `react/src/api/assets/`; `react/src/features/island-map/three/assets/` (loader); `lambda/` processing workers | `GET /api/v1/children/<id>/assets/` (`lai/apps/assets/urls.py`); `createDjangoAssetResolver` | Staff authoring outside Django Admin (ADR-045) |
| **Navigation Engine** **(inferred)** | `game/src/navigation/` (walk grid, path search, reachability, guided steering); React consumers `guidedWalk.ts`, `manifestWalkability.ts`, `navigationTarget.ts`; destination travel rules `react/src/features/worlds/travel.ts` | `@lai/game-engine/navigation` | Nothing on `main` defines a Navigation Engine. Its scope here is this page's reading of NAV-ENGINE-01's name |
| **AI Engine** | `lai/apps/ai/` (pipeline, providers, safety, context, adventure director); clients `react/src/api/ai/`, `react/src/features/director/adventureEngine.ts`, `react/src/features/npc-manager/host/npcHintApi.ts` | `/api/v1/children/<id>/ai/*` (`lai/apps/ai/urls.py`); `adventure/director/` (`lai/apps/game_sessions/urls.py`); NPC `.../hint/` (`lai/apps/npcs/urls.py`); `run_turn` (`lai/apps/ai/services/pipeline.py:135`) | Write progress, scores, rewards, unlocks or mastery (`lai/apps/ai/__init__.py`, `lai/apps/ai/adventure/__init__.py`) |
| **Django** (domain authority) | `lai/apps/game_sessions/`, `progression/`, `quests/`, `regions/`, `npcs/`, `scoring/`, `education/`, `catalog/`, `inventory/`, `users/` | `/api/v1/` child-scoped routes; `ChildScopedAPIView` (`lai/apps/users/scoping.py`) | Trust a client claim as an award (ADR-012; `lai/apps/scoring/engine_events.py` docstring) |

## 3. Boundary interfaces

One row per directed boundary. "Test" is the test file that pins the interface.

### 3.1 Game Engine and Django

| # | Boundary | Interface (path : export) | Test | Mark | Notes |
|---|---|---|---|---|---|
| GD1 | Game to Django: gameplay claims | `game/src/contracts/gameplayEvents.ts` : `GameplayEvent`, `validateGameplayEvent`; golden vectors `tests/contracts/gameplay-events-v1.json` | `game/src/contracts/gameplayEvents.test.ts` | existing | The contract half |
| GD2 | Django claim intake | `lai/apps/scoring/engine_events.py` : `validate`, `classify` | `lai/apps/scoring/tests/test_engine_events.py` | partial | No HTTP route stores claims, by design (module docstring; `docs/scoring/TRUST_BOUNDARY.md` section 4). `DEFERRED` claims (jump challenges, courses) earn nothing yet |
| GD3 | Game to Django: authoritative play actions | `lai/apps/game_sessions/urls.py` : `play-chest-challenge`, `play-puzzle-solve`, `play-pickup`, `play-npc-talk`, `play-attempt-answer`, `play-quest-accept`, `play-session-action`; React `react/src/features/region-play/gameplayCommits.ts` | `lai/apps/game_sessions/tests/test_play_api.py`, `test_gameplay_submissions.py`, `test_chest_play.py`; `react/src/features/region-play/gameplayCommits.test.ts` | existing | This is the progression path today. It goes through the React host, not the engine |
| GD4 | Django to Game: region layout | `GET children/<id>/regions/<region_id>/` (`play_views.RegionView`, `play_state.region_bootstrap`); `react/src/features/region-play/regionManifest.ts`, `regionManifestRepository.ts` | `lai/apps/game_sessions/tests/test_play_api.py`; `react/src/features/region-play/regionManifest.test.ts`, `regionManifestRepository.test.ts` | existing | |
| GD5 | Django to Game: engine capability block | `scene.engineBridge` checked by `lai/apps/regions/engine_bridge.py`; consumed by `react/src/features/game-engine/bridge/engineBridge.ts` (`bridgeCapabilityRequests`) | `lai/apps/regions/tests/test_engine_bridge.py`; `react/src/features/game-engine/bridge/engineBridge.test.ts` | existing | Django keeps its own list of refused capability ids (`movement.*`, `camera.*`, `character.*`). No shared vector file **(inferred risk)** |
| GD6 | Django to Game: world changes as signals; checkpoint resume | Bridge `api.setSignals`, `api.resume`; `react/src/features/region-play/engineBridgeProgress.ts` : `worldSignal`, `worldSignals`, `bridgeCheckpoints` | `react/src/features/region-play/engineBridgeProgress.test.ts`; `engineBridge.test.ts` | existing | |
| GD7 | Game service ports (Django-backed) | `game/src/services/*.ts` : `QUEST_SERVICE`, `NPC_MANAGER`, `QUESTION_STUDIO`, `INVENTORY`, `REWARDS`, `SAVE_RESTORE`, `PUBLISHED_CONTENT`; `provideFakeServices` | `game/src/services/services.test.ts` | partial | Only fakes exist. No production code calls `services.provide` for any `lai.*` port. `react/src/features/region-play/firepeak/heartAdventureDefinition.ts` and `northPole/northPoleEngineDefinition.ts` declare them in `requiredServices`, but no production code calls `loadAdventure` (`game/src/sdk/lifecycle.ts`), which is what checks them **(inferred from grep)** |
| GD8 | Session start and resume | `POST children/<id>/regions/<region_id>/session/` (`RegionSessionView`; `lai/apps/game_sessions/play.py` : `start_or_resume_region_session`) | `lai/apps/game_sessions/tests/test_play_api.py` | existing | 201 new, 200 resumed |

### 3.2 Game Engine and Asset Engine

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| GA1 | Engine asset port | `game/src/services/assetManager.ts` : `ASSET_MANAGER`, `AssetManagerPort`, `createFakeAssetManager` | `game/src/services/services.test.ts` | partial | Fake only. `react/src/features/island-map/three/runtime/locations/pirateBuilderBay.location.ts`, `storykeeperCastle.location.ts` and `fossilRidgeCamp.location.ts` list it in `requiredServices`; nothing provides it |
| GA2 | Host asset loading | `react/src/features/region-play/regionAssets.ts`; `react/src/api/assets/djangoAssetResolver.ts` : `createDjangoAssetResolver`, `djangoAssetResolverFor`; `react/src/features/island-map/three/assets/assetLoader.ts` : `createAssetLoader` | `react/src/api/assets/djangoAssetResolver.test.ts`, `assetResolutionContract.test.ts`; `react/src/features/region-play/regionAssets.test.ts` | existing | Runs in the React host, outside `game/` |
| GA3 | Asset Engine to Django | `GET children/<id>/assets/` (`lai/apps/assets/views.py` `AssetResolveView`; `lai/apps/assets/resolver.py` : `parse_references`, `resolve`) | `lai/apps/assets/tests/test_resolver_api.py` | existing | |
| GA4 | Asset approval (licence gate) | `lai/apps/assets/licences.py:56` : `publish_refusal` | `lai/apps/assets/tests/test_publication_gate.py` | partial | Gates profiled images only. Models and audio are gated per pack. Requirement R14 ([ASSET_LICENSING_REPORT.md](../../ASSET_LICENSING_REPORT.md) L4, D13) |
| GA5 | Named asset set per destination | none | none | missing | No `AssetSet` model or API. Realm manifests are documents only ([ASSET_REALM_MANIFESTS.md](../../ASSET_REALM_MANIFESTS.md)) |

### 3.3 Navigation Engine boundaries

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| N1 | Navigation core | `game/src/navigation/` : `buildWalkGrid`, `findWalkPath`, `smoothPath`, `nearestFreeCell`, `floodReachable`, `isReachable`, `unreachableTargets`, `GuidedSteering`, `assistedYaw`, `isGuidedBand` | `game/src/navigation/navigation.test.ts` | existing | Pure functions. Not a runtime capability or service |
| N2 | Game host to Navigation (guided walk) | `react/src/features/island-map/three/runtime/guidedWalk.ts` : `createGuidedWalk`; `manifestWalkability.ts` : `manifestWalkability`, `walkTargetsOf`, `manifestSpawnPoint` | `guidedWalk.test.ts`, `manifestWalkability.test.ts`, `guidedMove.engine.test.ts` (same folder) | existing | Sprouts tap-to-walk only ([guided-movement.md](../game-engine/guided-movement.md)) |
| N3 | Asset Engine to Navigation (collision for walkability) | `react/src/features/island-map/three/runtime/collisionProfile.ts`, `derivedColliders.ts` feed colliders; asset profiles from `lai/apps/assets/collision.py` | `derivedColliders.test.ts`, `collisionProfiles.engine.test.ts`; `lai/apps/assets/tests/test_collision_profiles.py` | partial | Profiles reach the live collider list. That the walk grid reads the same derived colliders is **(inferred)**; no test pins asset profile to walk grid. ASSET-NAV-01's subject **(inferred)** |
| N4 | Navigation to objective (quest step or NPC as a target) | none | none | missing | `walkTargetsOf` lists manifest targets for reachability checks only. Nothing turns an active quest step into a route, marker or guided walk for every age band |
| N5 | Destination registry and travel | `react/src/features/worlds/travel.ts` : `isWorldUnlocked` (source-controlled `WORLD_DEFINITIONS`); `react/src/features/island-map/three/runtime/manifests` : `SOURCE_LOCATION_MANIFESTS`, `HUB_REGION_ID`; Django `GET children/<id>/regions/` (`native_views.RegionListView`) | `react/src/features/worlds/travel.test.ts`; `lai/apps/game_sessions/tests/test_native_api.py`, `test_region_catalog_completeness.py` | partial | Two registries: client manifests and Django-published regions. No single registry for engines to read |
| N6 | Area exits and hub return | `react/src/features/island-map/three/runtime/navigationTarget.ts` (GE-077); `react/src/features/portal/exit/IslandExitContext.tsx`, `adventureRoutes.ts` : `realmExplorerPath` | `navigationTarget.test.ts`; `react/src/features/portal/exit/IslandExitContext.test.tsx`, `adventureRoutes.test.ts` | existing | Page routing in the React host |
| N7 | Engine portals to host | `game/src/components/portals.ts` : `portalsCapability` emits `PortalRequested`, `PortalBlocked` (`game/src/components/common.ts:86`) | `game/src/components/interactables.test.ts` | partial | The bridge does not forward `PortalRequested` (`FORWARDED_GAMEPLAY_EVENTS`, `engineBridge.ts:130`). No host handles it |
| N8 | Route unlock inside an Area | Doors, checkpoints and platforms `requiresSignalId` fed by `setSignals` (GD6); manifest `requirements` and `entryRequirements` (`WorldRequirement`) in `locationManifest.ts`, checked by `validateLocationManifest` | `game/src/components/interactables.test.ts`; `react/src/features/island-map/three/runtime/validateEntryRequirements.test.ts` | existing | |

### 3.4 AI Engine boundaries

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| AI1 | AI to Game: adventure director contract | `game/src/contracts/adventureDirector.ts` : `createAdventureSignal`, `validateAdventureSignal`, `validateAdventureDecision`; vectors `tests/contracts/adventure-director-v1.json`; Django mirror `lai/apps/ai/adventure/contracts.py` | `game/src/contracts/adventureDirector.test.ts`; `lai/apps/ai/tests/test_adventure_contracts.py` | existing | |
| AI2 | Director route | `POST children/<id>/adventure/director/` (`lai/apps/game_sessions/adventure_ai_views.py`; `apps.ai.services.adventure_director.decide`) | `lai/apps/game_sessions/tests/test_adventure_director_api.py` | existing | |
| AI3 | Director client in hosts | `react/src/features/director/adventureEngine.ts` : `sendAdventureSignal`, `requestAdventureDecision`, `presentableComponent` | none | partial | No test and no caller on `main` (grep). Its header cites `docs/ai/AI_ADVENTURE_ENGINE.md`, which is not on `main` |
| AI4 | NPC hint and asks | `.../interactions/<conversation>/hint/` (`lai/apps/npcs/views_ai.py` `InteractionHintView`); `react/src/features/npc-manager/host/npcHintApi.ts`; `useNpcSceneHost.tsx` | `lai/apps/npcs/tests/test_ai_hint_api.py`, `test_ai_context_npcs.py`; `npcHintApi.test.ts`, `useNpcSceneHost.test.tsx` | existing | LAI-AI-05, LAI-AI-05b |
| AI5 | Companion and tutor turns | `children/<id>/ai/companion-turns/`, `ai/tutor-turns/` (`lai/apps/ai/views.py`) | `lai/apps/ai/tests/test_tutor_api.py` | existing | |
| AI6 | AI to Django: learner and session context | `lai/apps/ai/services/context.py`, `npc.py`, `learner.py` | `lai/apps/ai/tests/` | partial | Works, but by reading other apps' models directly (section 4, R3) |
| AI7 | AI to Navigation (where the child is, what is reachable) | none | none | missing | No signal or context field carries position, objective or reachability. Whether help needs one is LAI-AI-20's call **(inferred)** |
| AI8 | Game to AI (forbidden) | Guards: `game/src/boundary.test.ts`; `react/src/test/engineBoundary.test.ts` (`react/src/test/engineBoundary.ts`) | same | existing | Deny-by-default import guards |
| AI9 | AI to Asset | none | none | missing, not needed | No AI-generated asset path. Out of scope for the MVP (CLAUDE.md section 12) **(inferred)** |

### 3.5 Save and resume

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| S1 | Server state | `GET/PATCH children/<id>/world-state/` (`lai/apps/progression/views.py`, `lastCheckpointId`); `world-changes/`; `progress/` | `lai/apps/progression/tests/test_child_state_api.py`, `test_world_changes.py` | existing | |
| S2 | Presentation snapshot | `game/src/services/saveRestore.ts` : `SAVE_RESTORE`, `validatePresentationSnapshot`, `reconcileSnapshot` | `game/src/services/services.test.ts` | partial | Fake only (same as GD7). The server wins |

## 4. Cross-boundary reach-ins

A reach-in is code that uses another engine's internals: a private (`_`) name, or a module the
owner does not document as an entry point.

| # | From | To (internal) | Where | Kind |
|---|---|---|---|---|
| R1 | Django `npcs` | AI private regexes `_MASTERY_OR_REWARD`, `_PROMPT_INJECTION`, `_SECRECY` | `lai/apps/npcs/validation/persona.py:36` from `apps.ai.services.safety` | Private-name import |
| R2 | Django `question_studio` | AI provider test override `_override`, and a direct `BedrockModelClient` | `lai/apps/question_studio/generation.py:134` and `:138`; also `generation.py:20-23` and `jobs.py:9` use `apps.ai.providers` | Private-name import; provider layer below `run_turn`. Whether ADR-046 sanctions this is not checked here **(inferred)** |
| R3 | AI | Django domain models and helpers | `lai/apps/ai/services/context.py:24-28` (`apps.adventures.engine`, `catalog.models`, `game_sessions.models`, `game_sessions.services.step_is_pinned`, `quests.models`); `lai/apps/ai/services/npc.py:18-23` (`progression.models`, `progression.services.world_change_keys`, `quests.models`, `regions.models`); `lai/apps/ai/services/learner.py:25-26` (`education.learning_profile`, `education.mastery`, `education.models`) | Direct ORM reads; no read-only context facade |
| R4 | Django `speech` | AI context builder | `lai/apps/speech/services.py:136` (`apps.ai.services.context.load_npc_narration`) | Internal service import |
| R5 | Django `education` | AI tutor content | `lai/apps/education/director.py:31` (`apps.ai.tutor_content.SKILLS`, `get_skill`) | Domain depends on an AI module for skill data |
| R6 | Django `regions` | Game Engine capability ids | `lai/apps/regions/engine_bridge.py` (refused `movement.*`, `camera.*`, `character.*`); `lai/apps/regions/platforming.py` (`engine_platform_ids`) | Mirror with no shared vector file **(inferred risk)** |
| R7 | Game Engine package | (exposure, not a use) | `game/package.json` `"./*": "./src/*.ts"` makes every module importable | No such import on `main`: React imports only the root and 12 of the named subpaths (grep `from '@lai/game-engine`) |

Shared but public: `apps.ai.content_safety`, `apps.ai.limits` and `apps.ai.jscompat` are imported by
`catalog/authoring.py`, `npcs/validation/*`, `npcs/ai.py`, `education/views.py`,
`education/written_story.py` and `regions/castle_events.py`. They have no `_` names and no other
owner. These are listed as shared dependencies, not reach-ins.

The `game/` and `react/` sides show no reach-ins: `game/` imports nothing outside itself and
`three` (`game/src/boundary.test.ts`), and no React file uses a relative path into `game/src`.

## 5. Stale references found

Reported, not fixed (outside this card's paths):

| Where | Says | On `main` |
|---|---|---|
| [architecture-rules.md](../architecture-rules.md) section 4 | `game/` "Not created yet"; the controller is `react/src/features/island-map/three/firstPersonController.ts` | `game/` exists; the controller is `game/src/movement/firstPersonController.ts`; the React path is gone |
| `react/src/features/director/adventureEngine.ts`, `lai/apps/ai/adventure/__init__.py` | `docs/ai/AI_ADVENTURE_ENGINE.md` | File missing; `docs/ai/` holds only `AI_RUNTIME_AUDIT.md` |
| `lai/apps/scoring/engine_events.py` docstring | `tests/golden/gameplay-events-v1.json` | Vectors are in `tests/contracts/`; the test tries both paths |
| [public-contracts.md](../game-engine/public-contracts.md) section 2 | Django intake "on `core/ge-scoring`" | `lai/apps/scoring/engine_events.py` is on `main` |

## 6. Summary

| Mark | Rows |
|---|---|
| existing | GD1, GD3, GD4, GD5, GD6, GD8, GA2, GA3, N1, N2, N6, N8, AI1, AI2, AI4, AI5, AI8, S1 |
| partial | GD2, GD7, GA1, GA4, N3, N5, N7, AI3, AI6, S2 |
| missing | GA5, N4, AI7, AI9 (not needed) |

The pattern **(inferred)**: contracts and Django routes are in place. What is thin is the layer
between them. The engine's service ports have no production adapters, and several engine outputs
have no consumer (portals, director signals). Navigation has algorithms but no objective or
destination API.
