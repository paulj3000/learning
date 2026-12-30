# Cross-engine integration reference

- **Status:** Proposed (ENG-QA-01, rewritten by LAI-11 under QA-STAB-01, 2026-12-16). Documentation
  only. Not owner-accepted. It is to become the authoritative cross-engine integration reference
  once the owner accepts it.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-16
- **Baseline:** `main` at `f0b9f4a5`, the owner QA baseline (owner decision 2026-12-16; re-baselined
  by LAI-14 under NGE-00). The rows were first checked on `5d1653fa`; the merges between the two
  commits (#484 to #508) were re-read, and the rows they changed are GA4, NV6, AI2, G13 and G20.
  Open pull requests and branches are named only as gaps.
- **Replaces:** PR #301 (`347b5c78`, baseline `5c53ef9a`), which this page rewrites. The rows that
  were still true keep their ids.
- **Related ADRs:** ADR-012, ADR-019, ADR-020, ADR-032, ADR-033, ADR-045, ADR-046, ADR-047, ADR-082
  (Accepted); ADR-085 (Proposed)
- **Related cards:** ENG-QA-01 (Z4jzDxOL); NAV-ENGINE parent TQhTRsNP; LAI-ADV-LIFECYCLE-01
  (6ASLHv4W); GE-001 (ty0bjwmu); QA-STAB-01 (bwI55pUN)
- **Companion:** [reference-adventure.md](reference-adventure.md)
- **Next-generation engines:** [next-generation-engines.md](next-generation-engines.md) (ALE, WSE,
  EML and DAD: audit, shared contract `nge.v0` and dependency map; NGE-00)

## 1. How to read this page

| Mark | Meaning |
|---|---|
| **existing** | A public interface on `main`, with a test, used on a production path |
| **partial** | Part of it exists, but one side is missing: no production caller or adapter, no test, a flag that is off, or two competing sources |
| **missing** | No interface on `main` |
| **(inferred)** | This page's own reading of the code, not stated by a document or pinned by a test |

"Public" means a subpath in `game/package.json` `exports` for `game/`; a URL in an app's
`urls.py`, or a module the app documents as its entry point, for Django; and a module other
features import, for React. Paths are relative to the repository root. Django routes are under
`/api/v1/` and child routes start `children/<id>/`.

## 2. Engines and ownership

| Engine | Owns (code on `main`) | Public surface | Must not | Detailed docs |
|---|---|---|---|---|
| **Game Engine** | `game/` (`@lai/game-engine`); host `react/src/features/game-engine/`; the live location runtime `react/src/features/island-map/three/runtime/` (movement, collision, camera, platforms, checkpoints and safe spawn inside 3D scenes) | `game/package.json` `exports` (root plus 15 named subpaths); [public-contracts.md](../game-engine/public-contracts.md) | Validate answers, award progress or call AI or Django (CLAUDE.md section 19; `game/src/boundary.test.ts`, `react/src/test/engineBoundary.test.ts`) | [game-engine/](../game-engine/README.md) |
| **Navigation Engine** | `game/src/navigation/` (walk grid, reachability, world graph, graph validation, typed portals, arrival, objective guidance); client registry `react/src/features/portal/destinations/`; host portals and arrival in `react/src/features/island-map/three/runtime/` | `@lai/game-engine/navigation`; `destinations.ts` `DESTINATIONS`; Django `destinations/` | Decide whether a child may enter: that is Django's answer (`ServerAccess`), never a client rule | [navigation/](../navigation/world-graph.md) |
| **AI Engine** | `lai/apps/ai/` (turn pipeline, providers, safety, audit, cost controls, adventure director); clients `react/src/api/ai/`, `react/src/features/npc-manager/host/npcHintApi.ts` | `children/<id>/ai/*` (`lai/apps/ai/urls.py`); `adventure/director/` (`game_sessions/urls.py`); NPC `.../hint/` (`npcs/urls.py`); `run_turn` (`lai/apps/ai/services/pipeline.py`) | Write progress, scores, rewards, unlocks or mastery (`lai/apps/ai/__init__.py`; pinned per route, section 3.5) | [docs/ai/AI_ADVENTURE_ENGINE.md](../../ai/AI_ADVENTURE_ENGINE.md), [AI_SERVICE.md](../../AI_SERVICE.md) |
| **Asset Engine** | `lai/apps/assets/` (library, validation, licences, collision profiles, budgets, delivery); `lambda/` workers; `react/src/api/assets/`, `react/src/features/island-map/three/assets/`; the shared NPC Manager (`lai/apps/npcs/`, `react/src/features/npc-manager/`) and Sound Manager (`lai/apps/audio/`, `react/src/audio/`) | `children/<id>/assets/`, `asset-files/<token>/<filename>` (`lai/apps/assets/urls.py`); `createDjangoAssetResolver` | Author outside Django Admin (ADR-045); serve an unvalidated or quarantined asset | [ASSET_COLLISION_PROFILES.md](../../ASSET_COLLISION_PROFILES.md), [asset-engine/navigation-metadata.md](../asset-engine/navigation-metadata.md) |
| **Adventure Lifecycle** | `lai/apps/game_sessions/lifecycle.py`, `lifecycle_views.py` (migration `0011_adventure_attempt_lifecycle`); `react/src/features/adventures/lifecycle/` (entry contract v1, the entry gate) | `adventures/<slug>/entry/` and its actions (section 3.4) | Reset permanent world state: Start Over and Play Again never rebuild a mended bridge or re-lock a route (ADR-085) | [navigation/adventure-entry.md](../navigation/adventure-entry.md), ADR-085 in [DECISIONS.md](../../DECISIONS.md) |
| **Django backend** (domain authority) | The canonical apps in [ARCHITECTURE.md](../../ARCHITECTURE.md) "Consolidated Django backbone": `game_sessions`, `progression`, `regions`, `catalog`, `quests`, `education`, `inventory`, `scoring`, `npcs`, `audio`, `seasons`, `users` | Child-scoped `/api/v1/` routes through `ChildScopedAPIView` (`lai/apps/users/scoping.py`) | Trust a client claim as an award (ADR-012; `lai/apps/scoring/engine_events.py` docstring); keep a second catalog or progress model (ADR-033) | [ARCHITECTURE.md](../../ARCHITECTURE.md) |

React stays the host for menus, HUD, dashboards and admin; Three.js is the only gameplay renderer
for new work (ADR-020). Legacy Phaser worlds still on `main` are listed in section 6.

## 3. Boundary interfaces

### 3.1 Game Engine and Django

| # | Boundary | Interface (path : export) | Test | Mark | Notes |
|---|---|---|---|---|---|
| GD1 | Game to Django: gameplay claims | `game/src/contracts/gameplayEvents.ts` : `GameplayEvent`, `validateGameplayEvent`; vectors `tests/contracts/gameplay-events-v1.json` | `game/src/contracts/gameplayEvents.test.ts` | existing | The contract half |
| GD2 | Django claim intake | `lai/apps/scoring/engine_events.py` : `validate`, `classify` | `lai/apps/scoring/tests/test_engine_events.py` | partial | No HTTP route stores claims, by design (`scoring/urls.py` serves summary, awards and learning insights only; `docs/scoring/TRUST_BOUNDARY.md` section 4). `DEFERRED` claims earn nothing |
| GD3 | Authoritative play actions | `lai/apps/game_sessions/urls.py` `play-*` routes (chest challenge, puzzle solve, pickup, NPC talk, attempt answer, quest accept, session action); React `react/src/features/region-play/gameplayCommits.ts` | `game_sessions/tests/test_play_api.py`, `test_gameplay_submissions.py`, `test_chest_play.py`; `gameplayCommits.test.ts` | existing | The progression path. It runs through the React host, not the engine |
| GD4 | Region layout | `children/<id>/regions/<region_id>/` (`play_views.RegionView`); `react/src/features/region-play/regionManifest.ts`, `regionManifestRepository.ts` | `test_play_api.py`; `regionManifest.test.ts`, `regionManifestRepository.test.ts` | existing | Refuses a locked Area through `discovery.region_entry_open` |
| GD5 | Engine capability block | `scene.engineBridge` checked by `lai/apps/regions/engine_bridge.py` (`engine_bridge_problems`, `HOST_OWNED_PREFIXES`); consumed by `react/src/features/game-engine/bridge/engineBridge.ts` | `regions/tests/test_engine_bridge.py`; `engineBridge.test.ts` | existing | No shared vector file for refused capability ids (R6) |
| GD6 | World changes as signals; checkpoint resume | Bridge `api.setSignals`, `api.resume`; `react/src/features/region-play/engineBridgeProgress.ts` : `worldSignal`, `worldSignals`, `bridgeCheckpoints` | `engineBridgeProgress.test.ts`; `engineBridge.test.ts` | existing | |
| GD7 | Game service ports | `game/src/services/*.ts` : `QUEST_SERVICE`, `NPC_MANAGER`, `QUESTION_STUDIO`, `INVENTORY`, `REWARDS`, `SAVE_RESTORE`, `PUBLISHED_CONTENT`, `ASSET_MANAGER`, `SOUND_MANAGER`, `MULTIPLAYER`; `provideFakeServices` | `game/src/services/services.test.ts` | partial | Fakes only. Production `services.provide` covers host, physics, settings and requirements services (`useEngineRuntime.ts`, `engineBridge.ts`), never a `lai.*` port. `loadAdventure` (`game/src/sdk/lifecycle.ts`), which checks `requiredServices`, has no production caller |
| GD8 | Region session start and resume | `children/<id>/regions/<region_id>/session/` (`RegionSessionView`; `play.py` : `start_or_resume_region_session`) | `test_play_api.py` | existing | 201 new, 200 resumed; refuses through `discovery.region_entry_open` |

### 3.2 Game Engine and Asset Engine (with the shared managers)

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| GA1 | Engine asset port | `game/src/services/assetManager.ts` : `ASSET_MANAGER`, `AssetManagerPort`, `createFakeAssetManager` | `game/src/services/services.test.ts` | partial | Fake only, like GD7. Seven location definitions list it in `requiredServices` (`runtime/locations/*.location.ts`) |
| GA2 | Host asset loading | `react/src/api/assets/djangoAssetResolver.ts` : `createDjangoAssetResolver`, `djangoAssetResolverFor`; `react/src/features/island-map/three/assets/assetLoader.ts` : `createAssetLoader`; `react/src/features/region-play/regionAssets.ts` : `regionAssetsFor` | `djangoAssetResolver.test.ts`, `assetResolutionContract.test.ts`, `regionAssets.test.ts` | existing | In the React host, outside `game/`. Also used by the NPC model loader, the player avatar, Realm images and audio manifests |
| GA3 | Asset delivery from Django | `children/<id>/assets/` (`AssetResolveView`, `GameRuntimeAccessMixin` and `ChildScopedAPIView`); `resolver.py` : `parse_references`, `resolve`; `asset-files/<token>/<filename>` (`delivery.py` : `deliver`, `read_token`) | `assets/tests/test_resolver_api.py`, `test_delivery_identity.py` | existing | The resolver attaches collision data and material maps. No asset mutation route (ADR-045) |
| GA4 | Publication gate | `lai/apps/assets/services.py` : `publish_refusal` (retired, not validated, compression, licence, async validation); `licences.py` : `publish_refusal` | `test_publication_gate.py`, `test_publication_gate_latest.py`, `test_asset_licence_gate.py`, `test_quarantine_invariants.py` | existing | Since #504 (D-H1) every family is refused at publish without complete licence evidence, a resolving archive and a server-recorded licence confirmation by the owner-assigned `assets.confirm_licence` permission; `test_licence_publish_enforcement.py`. Quarantined assets are always refused |
| GA5 | Named asset set per destination | none | none | missing | No `AssetSet` model or API. [ASSET_REALM_MANIFESTS.md](../../ASSET_REALM_MANIFESTS.md) is documents only; `catalog.LocationAsset` is the only per-location link |
| GA6 | Collision profiles | `lai/apps/assets/collision.py` : `profile_for`, `runtime_collision`, `profile_boxes`; model `assets.CollisionProfile`; host `runtime/collisionProfile.ts`, `derivedColliders.ts` | `assets/tests/test_collision_profiles.py`; `derivedColliders.test.ts`, `collisionProfiles.engine.test.ts` | existing | Axis-aligned boxes only |
| GA7 | Navigation metadata (ASSET-NAV-01) | `lai/apps/assets/navigation_metadata.py` : `version_findings`, `validate` | `assets/tests/test_navigation_metadata.py` | partial | No caller outside tests: not in upload, Admin or the resolver |
| GA8 | Model budgets | `lai/apps/assets/budgets.py` : `budget_findings`, called from `validation.py` | `test_model_budgets.py`, `test_glb_limit.py` | existing (advisory) | Every breach is a warning (ASSET-BUDGET-01, OD-1) |
| GA9 | Processing workers | `lambda/{jobs_worker,image_worker,optimize_worker,audio_worker}/handler.py` | `tests/lambda/test_jobs_worker_*.py`, `test_optimize_worker.py`, `test_audio_worker.py` | existing | `image_worker` has no test file of its own |
| GA10 | NPC Manager | Django `lai/apps/npcs/urls.py`; React `react/src/features/npc-manager/` : `createNpcRuntime`, `npcApiFor`; engine port `NPC_MANAGER` | `npcs/tests/test_runtime_api.py`, `test_contract_mirror.py`; `npcEngineBoundary.test.ts` | existing host, partial port | Engine port is fake only |
| GA11 | Sound Manager | Django `lai/apps/audio/urls.py` (settings, manifests); React `react/src/api/audio/audioManifestApi.ts`, `react/src/audio/SoundManager.ts` : `createSoundManager`; engine port `SOUND_MANAGER` | `audio/tests/test_manifest_api.py`; `audioManifestApi.test.ts`, `SoundManager*.test.ts` | existing host, partial port | Engine port is fake only |

### 3.3 Navigation Engine

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| N1 | Navigation core | `game/src/navigation/index.ts` : `buildWalkGrid`, `findWalkPath`, `isReachable`, `unreachableTargets`, `GuidedSteering`, `isGuidedBand` | `game/src/navigation/navigation.test.ts` | existing | Pure functions |
| N2 | Guided walk (Sprouts) | `runtime/guidedWalk.ts` : `createGuidedWalk`; `manifestWalkability.ts` : `manifestWalkability`, `walkTargetsOf` | `guidedWalk.test.ts`, `manifestWalkability.test.ts`, `guidedMove.engine.test.ts` | existing | [guided-movement.md](../game-engine/guided-movement.md) |
| N3 | Asset collision to walkability | GA6 colliders feed the live collider list and `manifestWalkability` | `derivedColliders.test.ts`, `manifestWalkability.test.ts`, `castleWalkReachability.test.ts` | partial | That the walk grid reads the same derived colliders as the controller is **(inferred)**; no test pins an asset profile through to the walk grid |
| N4 | Navigate to an objective | `game/src/navigation/objectiveGuidance.ts` : `navigateToObjective`; `objectiveJoin.ts` : `guideToObjective`; `react/src/features/region-play/objectiveGuide.ts` : `chooseGuideTarget` (used by `RegionPlayCompanion.tsx`) | `objectiveGuidance.test.ts`, `objectiveJoin.test.ts`, `objectiveGuide.test.ts`, `RegionPlayCompanion.guide.test.tsx` | partial | Was missing. NAV-ENGINE-03 slice 1 is done; slices 2 and 3 are not started ([objective-guidance.md](../navigation/objective-guidance.md)) |
| N5 | Destination registry | `react/src/features/portal/destinations/destinations.ts` : `DESTINATIONS`, `getDestination`; `worldGraph.ts` : `worldGraph()` | `destinations.test.ts`, `worldGraph.test.ts` | partial | One registry now, but `features/worlds/travel.ts` (`isWorldUnlocked`, `WORLD_DEFINITIONS`) still drives `TravelDeck.tsx` and `IslandLocationPage.tsx` |
| N6 | Exits and hub return | `runtime/navigationTarget.ts`; `react/src/features/portal/exit/`; `destinations/standardExits.ts` : `STANDARD_EXIT_ORDER`, `realmExitFor` | `standardExits.test.ts`, `treasureRushExits.test.ts`, `IslandExitContext.test.tsx` | existing | [standard-exits.md](../game-engine/standard-exits.md) |
| N7 | Engine portal event to host | `game/src/components/portals.ts` emits `PortalRequested`, `PortalBlocked` | `game/src/components/interactables.test.ts` | partial | `FORWARDED_GAMEPLAY_EVENTS` (`engineBridge.ts`) does not include `PortalRequested`, and no host handles it. Host portals use the typed table instead (NV7) |
| N8 | Route unlock inside a scene | `requiresSignalId` on doors, checkpoints and platforms, fed by GD6; manifest `requirements` and `entryRequirements` checked by `validateLocationManifest` | `interactables.test.ts`; `validateEntryRequirements.test.ts` | existing | |
| NV1 | World graph and server access | `game/src/navigation/worldGraph.ts` : `createWorldGraph`, `canAccessDestination`, `travelTo`, `enterAdventure`, `returnToHarbor`, `ServerAccess`, `SERVER_ACCESS_VERSION` | `worldGraph.test.ts` | existing | NAV-ENGINE-02 (88sXI9x0), in Backlog on Trello; slices 02a to 02c merged, 02d open |
| NV2 | Graph validation | `graphValidation.ts` : `validateNavigationGraph`, `validateNavigationScene` | `graphValidation.test.ts`; `navigationGraphValidation.test.ts`, `crossRealmNavigation.test.ts` | existing | NAV-ENGINE-01 (JphjTJM7). The cross-realm allowlist holds only optional jump or ride routes |
| NV3 | Django destination access | `children/<id>/destinations/` (`destination_views.DestinationAccessView`); `destination_access.py` : `child_destinations`, `region_access`, `place_access` | `test_destination_access.py`, `test_destination_access_negative_paths.py` | existing | |
| NV4 | Area prerequisites | `discovery.py` : `REGION_PREREQUISITES`, `region_entry_open`, `visible_region` (`play.py` and `play_views.py` gate on `region_entry_open`; `adventure_launch.py` uses `visible_region` and `region_entry_open`) | `test_destination_access.py`, `test_navigation_unlock_gates.py` | existing | The Heart of Firepeak waits on `FIREPEAK_VOLCANO_AWAKENED` |
| NV5 | Client access read | `destinations/accessApi.ts` : `getDestinationAccess` (version check, fails closed); `useDestinationAccess.ts`; `placeEntry.ts` : `placeCardEntry` | `accessApi.test.ts`, `destinationsV1NegativePaths.test.ts`, `placeEntry.test.ts`, `RealmExplorerPage.test.tsx` | existing | Used by `RealmExplorerPage.tsx` and `RealmDetailPage.tsx` |
| NV6 | Realm catalog (Django to client) | `children/<id>/islands/` (`IslandListView`; `serializers.py` : `region_entry` with `available` and `lockedReason`, `island_entry`); `react/src/api/play/islandsApi.ts`; `react/src/features/realms/realmCatalog.ts` : `buildRealms` | `test_native_api.py`, `test_navigation_unlock_gates.py`; `islandsApi.test.ts`, `realmCatalog.test.ts` | existing | Since #493 a Place whose Area is locked on a prerequisite shows a locked card (the Heart of Firepeak before its unlock; 9AxxeyUm, E07) |
| NV7 | Typed portals | `game/src/navigation/portals.ts` : `definePortal`, `validatePortalTable`, `validateExitAnchors`; host `runtime/portals.ts` : `portalHref`, `portalTable`, `navigateTarget`; `destinations/portalRegistry.ts` | `game/src/navigation/portals.test.ts`, `runtime/portalGate.test.ts` | partial | NAV-ENGINE-04 (j1KPzXEV), in Backlog on Trello; 04a, 04b and scene preload merged; 04c (named door anchors) deferred until after the first release (OD-33) ([portals.md](../navigation/portals.md)) |
| NV8 | Arrival | `game/src/navigation/arrival.ts` : `resolveArrival`, `ARRIVAL_FROM_PARAM`; `runtime/arrival.ts` : `arrivalCheckpoint` | `arrival.test.ts` (engine and host) | existing | A portal arrival carries `?from=`: the anchor, then the saved checkpoint, then the first |
| NV9 | Launch points | `children/<id>/regions/<region_id>/launch-points/<launch_id>/start/` (`native_views.LaunchPointStartView`, `validateOnly`); `react/src/api/play/playApi.ts` : `checkLaunchPoint`; `region-play/useAdventureLaunch.ts` | `adventureLaunch.test.ts`; `test_adventure_launch.py` | existing | |

### 3.4 Adventure Lifecycle, checkpoints and save

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| LC1 | Entry state (contract v1) | `adventures/<slug>/entry/` (`lifecycle_views.EntryView`; `lifecycle.py` : `entry_state`) | `test_adventure_lifecycle.py`, `test_adv_lifecycle_integration.py`, `test_adv_lifecycle_protection.py` | existing | #490 |
| LC2 | Entry actions | `entry/` start, continue, start-over, play-again (`lifecycle.py` : `start`, `continue_attempt`, `start_over`, `play_again`; typed errors `StaleSession`, `StaleAttempt`, `NotStartable`) | same | existing | ADR-085 (Proposed): one open attempt per child and adventure; permanent progress is per child |
| LC3 | Client entry API | `react/src/features/adventures/lifecycle/entryApi.ts` : `createAdventureEntryApi`, `parseEntry`, `ENTRY_STATES`, `ENTRY_ACTIONS`, `OpenAttempt.checkpointId` | `entryApi.test.ts` | existing | #489 |
| LC4 | Entry gate (one gate) | `AdventureEntryGate.tsx`, `useAdventureEntryGate.ts`, `AdventureEntryDialog.tsx`, `adventureEntryHref.ts` | `AdventureEntryGate.test.tsx`; guards `react/src/test/adventureEntryGate.guard.test.ts`, `adventureSessionRoutes.guard.test.ts` | existing | [adventure-entry.md](../navigation/adventure-entry.md) |
| LC5 | Server start backstop | `LAI_LIFECYCLE_START_BACKSTOP` (`config/settings/base.py`, default off) | lifecycle tests | partial | Turning it on is an owner step (LAI-ADV-LIFECYCLE-01a, 1XbRPYaa; no separate backstop card). It breaks the Writing Room today (G9) |
| LC6 | Scene checkpoint per attempt | `adventures/<slug>/entry/checkpoint/` (`EntryCheckpointView`; `lifecycle.py` : `save_checkpoint`) | `test_adventure_lifecycle.py` | partial | No client calls it |
| CP1 | Safe spawn | `runtime/safeSpawn.ts` : `chooseSafeSpawn` (called by `createLocationEngine.ts`), `entryCheckpoint` | `safeSpawn.test.ts`, `safeSpawn.engine.test.ts`, `react/src/test/crossRealm/sourceCheckpoints.engine.test.ts` | existing | #488. An unknown, covered or walled-off checkpoint falls back to the entry; the saved id is kept |
| CP2 | Checkpoint saver | `runtime/checkpointSaver.ts` : `createCheckpointSaver`, `checkpointSaverFor` (wired in `ThreeLocationWorldView.tsx`) | `checkpointSaver.test.ts` | existing | Retries transient failures; drops 400, 401, 403, 404 and 409. Savers are not disposed on sign-out |
| CP3 | Start checkpoint precedence | `safeSpawn.ts` : `chooseStartCheckpoint` | `safeSpawn*.test.ts` | partial | Only tests call it. `ThreeLocationWorldView.tsx` passes the place checkpoint (`worldState.lastCheckpointId`) straight through, so `OpenAttempt.checkpointId` never reaches spawn |
| S1 | Server place state | `children/<id>/world-state/` (`lastCheckpointId`), `world-changes/`, `progress/` (`lai/apps/progression/views.py`); client `react/src/features/discovery/api.ts` : `saveCheckpoint`, `getWorldState` | `progression/tests/test_child_state_api.py`, `test_world_changes.py` | existing | Only source-authored checkpoint ids are saved; published regions save none |
| S2 | Presentation snapshot | `game/src/services/saveRestore.ts` : `SAVE_RESTORE`, `validatePresentationSnapshot` | `game/src/services/services.test.ts` | partial | Fake only (GD7). The server wins |

### 3.5 AI Engine

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| AI1 | Adventure director contract v1 | `game/src/contracts/adventureDirector.ts` : `createAdventureSignal`, `validateAdventureSignal`, `validateAdventureDecision`; vectors `tests/contracts/adventure-director-v1.json`; mirror `lai/apps/ai/adventure/contracts.py` | `adventureDirector.test.ts`; `ai/tests/test_adventure_contracts.py` | existing | `game/src/contracts/index.ts` also exports v2 and v3 |
| AI2 | Director route | `children/<id>/adventure/director/` (`adventure_ai_views.AdventureDirectorView`; `apps.ai.services.adventure_director.decide`) | `game_sessions/tests/test_adventure_director_api.py` (includes `test_a_decision_writes_no_gameplay_state`) | existing | Serves v1 decisions only. On the child-session allowlist (`users/child_session.py`, #506) |
| AI3 | Director client | `react/src/features/director/adventureEngine.ts` : `sendAdventureSignal`, `requestAdventureDecision` | none | partial | No test and no caller (only the golden-vector builder imports it); not exported from `features/director/index.ts` (LAI-AI-02) |
| AI4 | NPC hint | `.../interactions/<conversation>/hint/` (`npcs/views_ai.py` `InteractionHintView`; `apps.ai.services.npc_hint`); `npcHintApi.ts` : `createNpcHintApi`; `useNpcSceneHost.tsx` | `npcs/tests/test_ai_hint_api.py`, `test_ai_outage_npc.py`; `ai/tests/test_npc_hint_contract.py`; `npcHintApi.test.ts` | existing | |
| AI5 | Companion and tutor turns | `ai/companion-turns/`, `ai/tutor-turns/` (`lai/apps/ai/views.py`); `react/src/api/ai/djangoAi.ts` : `createDjangoAiApi` | `test_companion_api.py`, `test_tutor_api.py`; `djangoAi.test.ts` | existing | |
| AI6 | AI reads learner and session context | `lai/apps/ai/services/context.py`, `npc.py`, `learner.py` : `build_learner_context` (honours `adaptive_enabled`) | `test_server_context.py`, `test_learner_context.py` | partial | Works by reading other apps' models directly; no read-only context facade (R3) |
| AI7 | AI knows objective and reachability | Director v3 `routeVariant`: `game/src/contracts/adventureDirectorV3.ts`; `lai/apps/ai/adventure/contracts_v3.py`; `game_sessions/route_variants.py` : `eligible_variants` (uses `destination_access`) | `adventureDirectorV3.test.ts`, `test_adventure_contracts_v3.py`, `test_director_route_variants.py` | partial | Behind `LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` (off, OD-30); not served by AI2. Nothing carries the child's position |
| AI8 | Game must not call AI | `game/src/boundary.test.ts`; `react/src/test/engineBoundary.ts` | same, plus `engineBoundary.test.ts` | existing | Deny-by-default import guards |
| AI9 | AI to Asset | none | none | missing, not needed | No AI-generated assets (CLAUDE.md section 12) **(inferred)** |
| AI10 | Director contract v2 (pacing, hint offer) | `game/src/contracts/adventureDirectorV2.ts`; `contracts_v2.py`; `ai/adventure/pacing.py`, `services/director_pacing.py` | `adventureDirectorV2.test.ts`, `test_adventure_contracts_v2.py`, `test_director_pacing.py` | partial | Behind `LAI_AI_ADVENTURE_PACING_ENABLED` (off, OD-11); not served yet |
| AI11 | Turn pipeline | `pipeline.py` : `run_turn`, `TurnSpec`, `TurnResult` (parent switch, input screen, kill switch, provider, cache, breaker, limits, model call, guardrail, contract, output policy, disposition) | `test_safety_policy.py`, `test_malformed_output.py`, `test_turn_time_budget.py`, `test_adversarial_safety.py`; outage: `game_sessions/tests/test_ai_outage_integration.py` (every AI route serves authored content on each outage), `npcs/tests/test_ai_outage_npc.py` | existing | Every response has an authored fallback (`lai/apps/ai/fallbacks.py`) |
| AI12 | Providers | `lai/apps/ai/providers/__init__.py` : `get_model_client`, `get_routed_client`; `registry.py` (`fake`, `bedrock`; `disabled`) | `test_providers.py`, `test_provider_routing.py`, `test_bedrock_reliability.py`, `test_ai_settings.py` | existing | Production refuses the fake provider |
| AI13 | Audit and safety | `models.py` : `AIInteractionAudit`, `SafetyEvent`; `services/auditing.py`; `services/safety.py` : `screen_untrusted_text` | `test_admin_and_retention.py`, `test_failure_logs_privacy.py` | existing | No approved retention period yet: gate G9, finding F3 of the consent design in draft PR #496 |
| AI14 | Cost controls and per-route kill switch | `AIServiceControl.disabled_routes`, `AIUsageCounter`; `services/usage.py` : `admit`, `charge`, `switch_denial`; `services/circuit.py` | `test_cost_controls.py`, `test_usage_limits.py` | existing | LAI-AI-17 |
| AI15 | Parent AI controls | `ai/safety-events/`, `ai/history/` | `test_parent_ai_api.py` | existing | |

Not AI, though often assumed to be: parent learning insights (`children/<id>/learning-insights/`,
`lai/apps/scoring/insights.py`) and adaptive challenges (`lai/apps/question_studio/adaptive.py`)
call no model. The no-write rule is pinned per route by tests (AI2, `test_director_pacing.py`,
`test_director_route_variants.py`, `npcs/tests/test_ai_context_npcs.py`); nothing structural stops
`apps.ai` from writing another app's models **(inferred from grep)**.

### 3.6 Django backbone

| # | Boundary | Interface | Test | Mark | Notes |
|---|---|---|---|---|---|
| DJ1 | Backbone definition | [ARCHITECTURE.md](../../ARCHITECTURE.md) "Consolidated Django backbone (POST-MERGE-03, ADR-033)" | n/a | partial | Its table omits `scoring`, `npcs`, `seasons` and `audio`, which all exist |
| DJ2 | Child scoping | `lai/apps/users/scoping.py` : `ChildScopedMixin`, `ChildScopedAPIView` | `users/tests/test_tenant_isolation.py` | existing | Deny by default; another family's child is a 404 |
| DJ3 | Content path | `catalog/management/commands/export_content.py`, `load_content.py`; `catalog/importer.py` | `catalog/tests/test_export_content.py`, `test_importer.py` | existing | |
| DJ4 | Versioned revisions (ADR-047) | `catalog/models.py` : `ContentRevision`; `catalog/authoring.py` : `current_body`, `create_draft`, `publish`, `rollback`, `pin` | `catalog/tests/test_authoring.py`, `test_publication_safety.py` | existing | An import never overwrites a published revision |
| DJ5 | Spatial layouts | TypeScript `runtime/manifests/*.ts` (ADR-032); Django seeds `regions/treasure_rush_seed.py` and `*_layout.py` | `regions/tests/test_treasure_cove_layout.py`, `test_firepeak_heart_layout.py`; manifest tests | existing (split) | Not Django-administered until LAI-0805's ADR |
| DJ6 | Puzzle registry (ADR-082) | `regions/models.py` : `PuzzleKind`; `regions/puzzles.py` : `PuzzleRules`, `RULES` | `regions/tests/test_puzzle_kinds.py`, `test_mechanic_descriptors.py` | existing | ADR-083 (engine mechanic runtime) and ADR-084 are Proposed |
| DJ7 | Seasons | `lai/apps/seasons/availability.py` | `seasons/tests/test_availability.py` | existing | ADR-081; not in the DJ1 table |

## 4. Cross-boundary reach-ins

Code that uses another engine's internals: a private (`_`) name, or a module the owner does not
document as an entry point.

| # | From | To (internal) | Where | Kind |
|---|---|---|---|---|
| R1 | Django `npcs` | AI private regexes `_MASTERY_OR_REWARD`, `_PROMPT_INJECTION`, `_SECRECY` | `lai/apps/npcs/validation/persona.py` from `apps.ai.services.safety` | Private-name import |
| R2 | Django `question_studio` | AI provider override `_override` and a direct `BedrockModelClient` | `lai/apps/question_studio/generation.py`, `jobs.py` | Private-name import; provider layer below `run_turn` |
| R3 | AI | Domain models and helpers of `adventures`, `catalog`, `game_sessions`, `quests`, `progression`, `regions`, `education` | `lai/apps/ai/services/context.py`, `npc.py`, `learner.py`; `ai/adventure/pacing.py` | Direct ORM reads; no read-only context facade |
| R4 | Django `speech` | AI context builder `load_npc_narration` | `lai/apps/speech/services.py` | Internal service import |
| R5 | Django `education` | AI tutor content `SKILLS`, `get_skill` | `lai/apps/education/director.py` | Domain data from an AI module |
| R6 | Django `regions` | Game Engine capability ids | `regions/engine_bridge.py` `HOST_OWNED_PREFIXES`; `regions/platforming.py` `engine_platform_ids` | Mirror with no shared vector file (`tests/contracts/` has none) |
| R7 | `game/` package | Exposure, not a use | `game/package.json` `"./*": "./src/*.ts"` | No deep import found; React uses the root and 12 named subpaths |
| R8 | Django `quests` (LAI-AI-07 assembly) | AI provider routing, circuit and breaker | `lai/apps/quests/assembly.py` | Provider layer below `run_turn` |
| R10 | Django `question_studio` | AI provider type `ContentPart` | `lai/apps/question_studio/prompts.py` (`apps.ai.providers.base`) | Provider layer below `run_turn` (staff-only) |

**Proposed `apps.ai` public surface** (LAI-09's review of this page). Once the owner or the AI
Engine owner records it (in `lai/apps/ai/__init__.py` or [AI_SERVICE.md](../../AI_SERVICE.md)),
imports of these are entry points, not reach-ins:

- turn entry points, each through `run_turn` with its fallbacks, audit and limits:
  `services.companion`, `services.tutor`, `services.npc_hint.request_npc_hint` and
  `services.castle_director.request_castle_choice`;
- the shared safety vocabulary, as pure functions: `content_safety`, `limits`, `jscompat` and
  `services.safety.screen_untrusted_text`;
- read-only switches: `adventure.flags` and `services.usage.model_calls_enabled`.

Under that list, these imports are sanctioned (the former R9, and modules #301 left out):

| Importer | Uses |
|---|---|
| `npcs/castle_flavour.py` (no production caller) | `services.npc_hint` |
| `game_sessions/castle_views.py` | `services.castle_director` |
| `education/written_story.py` | `services.safety.screen_untrusted_text` |
| `game_sessions/route_variants.py` | `adventure.flags` |
| `catalog/authoring.py`, `npcs/validation/dialogue.py`, `education/views.py`, `quests/plan_validator.py`, `question_studio/validation.py` | `content_safety` |
| `regions/castle_events.py`, `npcs/ai.py` | `limits` |
| `question_studio/management/commands/studio_run_batch.py` | `services.usage.model_calls_enabled` |

R1 to R5, R8 and R10 stay reach-ins.

No reach-in into `game/`: it imports only itself and `three` (`game/src/boundary.test.ts`).

## 5. Integration points: one child entering a 3D adventure

The order each engine acts in on the main path today (a reading of the code, not a new contract):

1. **Catalog** (Django to client): `islands/` lists Realms, Places and Areas with `available` and
   `lockedReason` (NV6). `destinations/` answers open or locked per Place and Area (NV3, NV5).
2. **Entry** (Lifecycle): the entry gate reads `entry/` and offers Start, Continue, Start Over or
   Play Again (LC1 to LC4). A 3D Area also goes through `discovery.region_entry_open` (NV4, GD4).
3. **Scene build** (Game, Asset, Navigation): the region layout (GD4) or source manifest (DJ5) is
   built once, from persistent world changes only (GD6). Assets resolve through Django (GA2, GA3)
   with collision profiles (GA6). Gated scenery reads world keys at build.
4. **Spawn** (Game, Navigation): arrival (NV8), then safe spawn (CP1). Continue uses the place
   checkpoint, not the attempt's (CP3).
5. **Play** (Game to Django): play actions are graded by Django (GD3). Claims are validated, not
   stored (GD1, GD2). World changes come back as signals (GD6). Checkpoints are saved through the
   saver (CP2, S1).
6. **Help** (AI): NPC hints and companion turns run through `run_turn` with fallbacks (AI4, AI5,
   AI11). The director serves v1 only (AI2).
7. **Exit** (Navigation): standard exits and typed portals (N6, NV7) return to the Realm or the
   harbor; the next scene arrives through NV8.

## 6. Obsolete assumptions and legacy still on `main`

| Assumption | On `main` `5d1653fa` |
|---|---|
| "Amplify backend" | Retired (ADR-019). Remaining mentions are history or one-off import code: `lai/apps/assets/amplify_object_migration.py`, `catalog/importer.py` `import_amplify`. `react/src/features/director/reachability.ts` still cites an Amplify Lambda in its header (stale comment) |
| "Phaser is gone" | Not yet. `react/package.json` still depends on `phaser`, and the legacy island-map world views and `scenes/LocationScene.ts` still import it. `react/src/test/phaserRetirement.test.ts` stops it growing. Retirement waits on LAI-2303 and LAI-2304 |
| "Engine work happens on `core/gameengine` or `core/ge-scoring`" | Both retired; the engine is on `main`. Still named as live in [game-engine/README.md](../game-engine/README.md) (header) and [agent-ownership.md](../game-engine/agent-ownership.md) (stale) |
| "There is no Navigation Engine on `main`" (#301) | There is: section 3.3 and [docs/engineering/navigation/](../navigation/world-graph.md) |
| "Navigate to an objective is missing" (#301) | Partial (N4) |
| "`docs/ai/AI_ADVENTURE_ENGINE.md` does not exist" (#301) | It exists. Its link to `owner-decisions-2026-12-12-four-engine.md` is broken (that file is on a branch) |
| "The catalog serializer is `area_entry`" | It is `region_entry` |

## 7. Remaining architectural gaps

| # | Gap | Rows | Card | Release |
|---|---|---|---|---|
| G1 | Continue in a 3D scene ignores the attempt's checkpoint; the client never calls `entry/checkpoint/` | CP3, LC6 | X9DxI47t (01c), ZZac6bva (01b); parent 6ASLHv4W | Post-release: the place checkpoint and safe spawn are used, so no progress is lost |
| G2 | Published regions (Treasure Rush, Firepeak, North Pole) save no place checkpoint | S1 | X9DxI47t (product decision open) | Post-release |
| G3 | Checkpoint savers are not disposed on sign-out | CP2 | X9DxI47t follow-up | Post-release (a refused save is dropped) |
| G4 | The scene does not rebuild when a build key arrives mid-visit | GD6, NV6 | KEcFgIgI; helper PR #484, then LAI-12's view change | Post-release |
| G5 | Engine service ports have no production adapters; `loadAdventure` is not called | GD7, GA1, GA10, GA11, S2 | No card found (GE-001 ty0bjwmu is the parent) | Not release-relevant |
| G6 | `PortalRequested` is not forwarded or handled | N7, NV7 | NAV-ENGINE-04 (j1KPzXEV, Backlog) | Not release-relevant |
| G7 | Two destination sources (`DESTINATIONS` and `travel.ts`) | N5 | NAV-ENGINE-02 (88sXI9x0, Backlog), slice 02d | Not release-relevant |
| G8 | Objective guidance slices 2 and 3 | N4 | NAV-ENGINE-03 (Wh4e8S1a) | Not release-relevant |
| G9 | Lifecycle start backstop is off. Turning it on today breaks the Writing Room: it opens its session only on save, so every story after the first gets a 409 and cannot be saved | LC5 | LAI-ADV-LIFECYCLE-01a (1XbRPYaa); the Writing Room exemption is LAI-09's | Owner decision; keep it off until the Writing Room is exempt |
| G10 | Director client has no caller or test; v2 and v3 decisions are flagged off and not served | AI3, AI7, AI10 | LAI-AI-02; LAI-AI-06, AI-08 (first consumer), OD-11, OD-30 | Not release-relevant (flags off) |
| G11 | AI reads domain models directly, and several modules import AI internals; the `apps.ai` public surface is not yet recorded | AI6, R1 to R5, R8, R10 | LAI-09's QA-STAB-01 AI review (the status file `docs/status/2026-12-16-qa-stab-lai09-ai.md` exists only on branch `qa/LAI09-ai-stab`, not on `main`): D1 and D2 sit at R8 (an assembly database error gives the editor a 500; the per-route kill switch cannot target assembly), D4 at R4 (speech `npcNode` skips age-band gating), D3 at AI10 (pacing shares the `ADVENTURE_DIRECTOR` route name) | See that review for each defect's release class |
| G12 | No structural guard that AI writes nothing outside `apps.ai` | section 3.5 | No card found; LAI-09's QA-STAB-01 AI review covers the AI boundary | Not release-relevant (pinned per route) |
| G13 | No asset set per destination; navigation metadata not wired; budgets advisory. (The licence gate is enforced for every family since #504) | GA5, GA7, GA8 | LAI 07 / #300; ASSET-NAV-01; ASSET-BUDGET-01 | Owner decisions |
| G14 | No shared vector file for refused capability ids between Django and TypeScript | GD5, R6 | No card found | Not release-relevant |
| G15 | Claim intake stores nothing; `DEFERRED` claims earn nothing | GD2 | GE-100 to GE-110 | By design until the scoring ADR |
| G16 | Phaser not yet retired | section 6 | LAI-2303, LAI-2304 | Not release-relevant |
| G17 | Stale docs: the DJ1 backbone table, the engine README header and agent ownership, the broken owner-decisions link, the `reachability.ts` header | DJ1, section 6 | GE-STAB-01 (4BOzkIVz) or a docs follow-up | Docs only |
| G18 | Nothing in the NAV-ENGINE series is owner-accepted; ADR-085 is Proposed | sections 3.3, 3.4 | TQhTRsNP, 6ASLHv4W | Owner acceptance |
| G19 | Start Over is offered, and works, when `mayStartNew` is false (a band change or a lost unlock), so a saved attempt can restart out of band | LC2 | LAI-12's QA-STAB-01 sweep (`docs/status/2026-12-16-qa-stab-lai12-nav.md` on draft #495) | Owner decided 2026-12-16 (NGE-00 N7): No. Fixed by #537 (LAI-10; LAI-14 review APPROVE at `b120eac3`), merged to `main` as `5f871cec`: Start Over is hidden and refused (409 `start_over_not_allowed`, no state change) when `mayStartNew` is false. **Closed** |
| G20 | A 403 at entry showed an endless "Try again" | LC4 | Fixed by #495 (LAI-12), merged | Closed |

"No card found" means no card is named near the code or in its documents. The owner assigns one.

## 8. Keeping this page current

- A pull request that adds, removes or renames a public interface in these tables updates its row
  in the same branch.
- Cite only what is on `main`. Mark anything read from code but not pinned by a test as
  **(inferred)**.
- Re-baseline the whole page against a new owner QA baseline, and record the commit in the header.
