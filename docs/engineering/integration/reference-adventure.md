# Reference adventure: design

- **Status:** Proposed (ENG-QA-01, LAI 16). Design only. No code. Not owner-accepted.
- **Owner:** Project owner
- **Last reviewed:** 2026-12-07
- **Baseline:** `main` at `5c53ef9a` (`origin/main`, 2026-12-07)
- **Related tickets:** ENG-QA-01; NAV-ENGINE-01, ASSET-NAV-01, LAI-AI-20 (named in the ticket;
  no file on `main`); GE-065, GE-066, GE-077, LAI-2104S, LAI-2201, LAI-AI-02, LAI-AI-05,
  LAI-AI-05b, GE-100 to GE-110
- **Companion:** [cross-engine-contracts.md](cross-engine-contracts.md). Row ids such as GD6 or N4
  point to its section 3.

## 1. Purpose and rules

The reference adventure is a small, non-production adventure that proves the five engines
(Game, Asset, Navigation, AI, Django) work together through published interfaces only. It is an
integration test, not a child-facing release.

Rules for whoever builds it later (implementation is out of scope for this card):

1. Use only interfaces marked **existing** in the contract matrix, or ones a dependency card has
   since published. No private imports, and none of the reach-ins in section 4 of the matrix.
2. Django decides every outcome: correctness, progress, unlocks and rewards. The engine only sends
   claims and play actions (ADR-012, CLAUDE.md section 19).
3. Every jump has an accessible non-jump route. No timers. A fall costs nothing
   ([jumping standard](../../adventures/jumping-standard.md)).
4. AI is optional. Every AI moment has an authored fallback, and the adventure is fully playable
   with AI disabled.
5. Never shown to children: it needs a non-production destination flag, which does not exist
   yet (step 1).
6. One age band for the first run (Pathfinders), so `isGuidedBand` is false. A Sprouts pass later
   adds guided walk (N2) **(inferred choice)**.

## 2. Shape

Two places: the existing 3D Welcome Harbor hub (`HUB_REGION_ID`, LAI-2201), and one small
reference destination with two Areas linked by a bridge. The destination's working name in this
document is `ref-destination`; it is a placeholder, not an id.

```text
Welcome Harbor hub --(1 enter)--> Area A: landing, NPC, challenge, checkpoint
                                     |
                              (8 unlock, 9 bridge)
                                     v
                                  Area B: objective, portal back --(12)--> hub
```

## 3. The 13 steps

Each step names the interface it would use, its mark in the contract matrix, and, if something
is missing, the missing capability and the card that should own it. An owning card marked
**(inferred)** is this document's proposal; the owner assigns cards.

### Step 1: Enter a registered destination

| | |
|---|---|
| Child does | Picks the reference destination from the hub and arrives in Area A |
| Interfaces | `GET children/<id>/regions/` (`native_views.RegionListView`); `GET children/<id>/regions/<region_id>/` (`play_views.RegionView`); `react/src/features/region-play/regionManifestRepository.ts`; game `defineRealm` / `validateRealm` (`game/src/sdk/realm.ts`) |
| Matrix rows | GD4 existing, N5 partial |
| Missing capability | **One destination registry** that the hub, travel rules and engines all read. Today there are two: client `SOURCE_LOCATION_MANIFESTS` / `WORLD_DEFINITIONS` and Django-published regions. **Non-production visibility** for a destination (dev and test only) |
| Owning card | NAV-ENGINE-01 **(inferred)** for the registry. Non-production visibility: no card on `main`; needs one, with Django `regions` (owner to assign) |

### Step 2: Load an approved asset set

| | |
|---|---|
| Child does | Nothing visible. Area A's models, textures and sounds load |
| Interfaces | `GET children/<id>/assets/` (`lai/apps/assets/resolver.py`); `createDjangoAssetResolver` (`react/src/api/assets/djangoAssetResolver.ts`); `react/src/features/region-play/regionAssets.ts`; licence gate `publish_refusal` (`lai/apps/assets/licences.py`) |
| Matrix rows | GA2 existing, GA3 existing, GA1 partial, GA4 partial, GA5 missing |
| Missing capability | A **named, approved asset set** per destination: one resolvable list with an approval state. A **licence gate for models and audio** (R14). A **production adapter for the engine's `ASSET_MANAGER` port**, so engine-side code does not need the React loader |
| Owning card | ASSET-NAV-01 **(inferred)** for the asset set. R14 belongs to the Asset Engine initiative ([ASSET_OWNER_DECISIONS.md](../../ASSET_OWNER_DECISIONS.md) D13); no card id on `main`. The `ASSET_MANAGER` adapter: GE SDK and services workstream (GE-050 to GE-056) **(inferred)** |

### Step 3: Walk and jump

| | |
|---|---|
| Child does | Walks to a low ledge and jumps it, or takes the ramp beside it |
| Interfaces | `movement.locomotion`, `movement.jump` capabilities; `game/src/movement/firstPersonController.ts`; `gameplay.jumpChallenges` with its accessible route; claims `jump.challenge.completed` / `jump.alternative.used` |
| Matrix rows | Game core (public-contracts sections 4 to 6): existing. Tests: `game/src/movement/firstPersonController.jump.test.ts`, `jumpConfiguration.test.ts`; `game/src/components/puzzlesChallenges.test.ts` |
| Missing capability | None for play. Jump claims are `DEFERRED` (GD2), so the jump must not be what earns progress |
| Owning card | Existing GE and LAI-JMP cards |

### Step 4: Talk to an NPC

| | |
|---|---|
| Child does | Talks to one guide NPC, who gives the task |
| Interfaces | `GET children/<id>/regions/<region_id>/npcs/`; `.../npcs/<npc_id>/interactions/` and the conversation actions (`lai/apps/npcs/urls.py`); `useNpcSceneHost.tsx`; `POST sessions/<id>/npcs/<entity_id>/talk/` (`play-npc-talk`); claim `npc.interaction.completed` (informational) |
| Matrix rows | AI4 existing (dialogue host); GD3 existing; GD7 partial (engine `NPC_MANAGER` port is fake only) |
| Missing capability | None if the host drives the NPC, as all realms do today. If the reference adventure is to prove the engine port, it needs a **production `NPC_MANAGER` adapter** |
| Owning card | Existing NPC Manager cards; adapter: GE-050 to GE-056 **(inferred)** |

### Step 5: Navigate to an objective

| | |
|---|---|
| Child does | Finds the way to the task's object in Area A, with help if needed |
| Interfaces | `buildWalkGrid`, `findWalkPath`, `isReachable` (`game/src/navigation/`); `manifestWalkability`, `walkTargetsOf` (`react/src/features/island-map/three/runtime/manifestWalkability.ts`); `createGuidedWalk` for Sprouts |
| Matrix rows | N1 existing, N2 existing, N3 partial, N4 missing |
| Missing capability | **Objective navigation**: turn the active quest step or NPC request into a world target, then show a route or marker, or guide the walk, for every age band. Also a test that asset collision profiles and the walk grid agree (N3) |
| Owning card | NAV-ENGINE-01 (objective navigation) **(inferred)**; ASSET-NAV-01 (collision to walkability) **(inferred)** |

### Step 6: Complete a challenge

| | |
|---|---|
| Child does | Opens a chest and answers one question |
| Interfaces | `POST sessions/<id>/chests/<entity_id>/challenge/`; `POST attempts/<attempt_id>/answer/`; `POST sessions/<id>/puzzles/<puzzle_id>/solve/` (`lai/apps/game_sessions/urls.py`); engine `ChestsApi.submitAnswer` emitting `learning.answer.submitted` |
| Matrix rows | GD3 existing, GD1 existing |
| Missing capability | None |
| Owning card | Existing (GE-100 to GE-110 for scoring) |

### Step 7: Get a server-confirmed progression update

| | |
|---|---|
| Child does | Sees the reward and the change Django returns |
| Interfaces | Play-route responses (rewards, world changes); `GET children/<id>/progress/`, `world-changes/`, `world-state/` (`lai/apps/progression/urls.py`) |
| Matrix rows | GD3 existing, S1 existing, GD2 partial |
| Missing capability | None for a challenge-based step. Progress from jump or course claims needs a **claim intake** with a retention decision ([TRUST_BOUNDARY.md](../../scoring/TRUST_BOUNDARY.md) section 4); the reference adventure avoids depending on it |
| Owning card | Existing; claim intake: GE-100 to GE-110 scoring cards **(inferred)** |

### Step 8: Unlock a route

| | |
|---|---|
| Child does | The world change from step 7 opens the way to Area B |
| Interfaces | Bridge `api.setSignals` with `world:<changeKey>` (`engineBridgeProgress.ts` `worldSignals`); doors, checkpoints and platforms `requiresSignalId`; manifest `requirements` and `entryRequirements`; `isWorldUnlocked` (`react/src/features/worlds/travel.ts`) for destination-level routes |
| Matrix rows | GD6 existing, N8 existing, N5 partial |
| Missing capability | None inside one destination. Unlocks between destinations read the client registry only (step 1 gap) |
| Owning card | Existing (GE-065); between destinations: NAV-ENGINE-01 **(inferred)** |

### Step 9: Cross a bridge or portal

| | |
|---|---|
| Child does | Crosses the mended bridge into Area B. Later, uses a portal (step 12) |
| Interfaces | Bridge: a collider removed by its `rect.id` when the world change holds (`locationManifest.ts`), or a door gated by a signal. Portal: `gameplay.portals` (`game/src/components/portals.ts`) emits `PortalRequested` |
| Matrix rows | N8 existing (bridge pattern); N7 partial (portal) |
| Missing capability | **Portal transition in the host**: the bridge does not forward `PortalRequested` (`FORWARDED_GAMEPLAY_EVENTS`), and no host loads the target Area. Area-to-Area transition inside one destination is not in any contract |
| Owning card | NAV-ENGINE-01 **(inferred)**, with a GE bridge change through GE-004 (contract owner) |

### Step 10: Get context-aware AI help

| | |
|---|---|
| Child does | Asks the NPC for a hint in Area B |
| Interfaces | NPC hint and asks: `.../interactions/<conversation>/hint/` (`InteractionHintView`), `npcHintApi.ts`; adventure director `POST children/<id>/adventure/director/` with `createAdventureSignal`; tutor turns `ai/tutor-turns/` |
| Matrix rows | AI4 existing, AI2 existing, AI1 existing, AI3 partial, AI7 missing |
| Missing capability | A **host that sends director signals** (no caller of `requestAdventureDecision` on `main`, and no test). **Context from navigation and objective state** (where the child is stuck, what is reachable) in the AI context |
| Owning card | LAI-AI-20 **(inferred)**; the director client test and caller: LAI-AI-02 follow-up **(inferred)** |

### Step 11: Recover at a checkpoint

| | |
|---|---|
| Child does | Falls off the bridge and returns, unharmed, to the last checkpoint |
| Interfaces | `gameplay.checkpoints`, `gameplay.hazards` recovery, `PlayerRecovered`; bridge forwards `CourseCheckpointReached` for the "Safe spot" toast; `PATCH world-state/` `lastCheckpointId` |
| Matrix rows | Game core existing (tests: `game/src/stabilization/checkpointState.test.ts`, `game/src/components/waterRecovery.test.ts`); S1 existing |
| Missing capability | None. `course.checkpoint.reached` is informational and earns nothing, which is correct |
| Owning card | Existing (GE, ER-09) |

### Step 12: Return to the hub

| | |
|---|---|
| Child does | Uses the portal or the leave button and is back in Welcome Harbor |
| Interfaces | `navigationTarget.ts` (`'world'` to the 3D hub, GE-077); `IslandExitContext.tsx` and `realmExplorerPath` (`react/src/features/portal/exit/`); `POST sessions/<id>/pause/` or `complete/` (`play-session-action`) |
| Matrix rows | N6 existing, GD8 existing; N7 partial if the portal is used |
| Missing capability | A portal back needs the step 9 portal transition. The leave button already works |
| Owning card | Existing (GE-077, LAI-2201); portal: NAV-ENGINE-01 **(inferred)** |

### Step 13: Resume saved progress

| | |
|---|---|
| Child does | Leaves, comes back later, and is at the furthest checkpoint with the bridge still open |
| Interfaces | `POST children/<id>/regions/<region_id>/session/` (200 resumed); `GET world-state/`, `world-changes/`; bridge `api.resume(checkpointIds)` and `setSignals`; `engineBridgeProgress.ts` `bridgeCheckpoints` |
| Matrix rows | GD8 existing, S1 existing, GD6 existing, S2 partial |
| Missing capability | None for server progress. A **production `SAVE_RESTORE` adapter** to restore presentation (camera mode and the like) is missing. It is optional, because the server wins |
| Owning card | Existing (GE-065, GE-066); adapter: GE-050 to GE-056 **(inferred)** |

## 4. Readiness summary

| Step | Ready on `main`? | Blocking gap | Owner |
|---|---|---|---|
| 1 Enter destination | Partly | Single destination registry; non-production flag | NAV-ENGINE-01 **(inferred)**; new card |
| 2 Approved asset set | Partly | Asset set; R14 licence gate | ASSET-NAV-01 **(inferred)**; Asset Engine initiative |
| 3 Walk and jump | Yes | none | GE, LAI-JMP |
| 4 Talk to NPC | Yes (host) | none (engine port optional) | NPC Manager |
| 5 Navigate to objective | No | Objective navigation | NAV-ENGINE-01 **(inferred)** |
| 6 Complete challenge | Yes | none | GE-100 to GE-110 |
| 7 Server progression | Yes | none (claim intake not used) | GE-100 to GE-110 |
| 8 Unlock route | Yes (in a destination) | none | GE-065 |
| 9 Bridge or portal | Bridge yes; portal no | Portal transition | NAV-ENGINE-01 **(inferred)** with GE-004 |
| 10 AI help | Partly | Director caller; navigation context | LAI-AI-20 **(inferred)** |
| 11 Checkpoint recovery | Yes | none | GE |
| 12 Return to hub | Yes (leave button) | Portal route only | GE-077, LAI-2201 |
| 13 Resume | Yes | none (presentation adapter optional) | GE-065, GE-066 |

Eight steps can be built on `main` as it is (3, 4, 6, 7, 8, 11, 12 by the leave button, 13). The
reference adventure as a whole waits for: the destination registry and non-production flag
(step 1), the asset set (step 2), objective navigation (step 5), the portal transition (step 9)
and navigation-aware AI help (step 10).

## 5. Suggested order (inferred)

1. Non-production destination flag and single registry (step 1). Everything else lands in it.
2. Asset set (step 2), so the destination loads a fixed approved set.
3. Build steps 3, 4, 6, 7, 8, 11, 12 (leave button) and 13 on existing interfaces. This is a
   useful slice already.
4. Objective navigation (step 5) and portal transition (steps 9 and 12), both NAV-ENGINE-01.
5. AI help with navigation context (step 10), LAI-AI-20, last, because it reads what step 5
   publishes.

## 6. What acceptance should check (when it is built)

These describe the checks, not code:

- Each step's interface is exercised by a targeted test that imports only public entry points.
  An import guard like `game/src/boundary.test.ts` can confirm none of the matrix's reach-ins
  (R1 to R7) is used.
- With AI disabled, steps 1 to 13 still complete, and step 10 shows the authored fallback.
- The jump in step 3 and its accessible route produce the same server outcome.
- Steps 7, 8 and 13 read state only from Django responses, never from a client claim.
- The destination never appears for a child account outside dev and test (step 1 flag).
