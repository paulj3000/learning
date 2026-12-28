# NBDE-14: Foundational Engine Integration Matrix

**Ticket:** NBDE-14 (sub-task of NBDE-00)
**Agent:** AWS-02
**Date:** 2026-12-17
**Branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`

---

## Overview

This matrix documents how the NBDE integrates with the four foundational engines: Game Engine,
Navigation Engine, Asset Engine, and AI Engine.

---

## Game Engine

| Aspect | Detail | Status |
|---|---|---|
| **NPC loading** | `npc.loaded` event → `on_spawn` trigger | Complete |
| **Interaction** | `npc.interact_requested` (tap, Enter/Space, touch) → `on_interact` trigger | Complete |
| **Approach** | `npc.approached` → `on_player_near` trigger | Complete |
| **Behavior states** | Behavior state machine emits typed events; engine receives and applies | Complete |
| **Animation** | `npcAnimator.ts` maps behavior states to clip names via `animationMap` | Complete |
| **Engine boundary** | Engine code emits events; never calls progression, awards progress, or calls AI | Complete |
| **Separation** | `npc-manager/contracts/engine.ts` defines the typed event interface | Complete |

## Navigation Engine

| Aspect | Detail | Status |
|---|---|---|
| **Waypoint movement** | `patrol`, `guide`, `scripted` behavior types use waypoints relative to placement | Complete |
| **Bounds enforcement** | `boundsRadius` prevents NPCs straying outside authored limits | Complete |
| **Blocking prevention** | NPCs pause movement during conversations; never block required routes | Complete |
| **Obstacle awareness** | Collision module (`behavior/collision.ts`) handles basic obstacle detection | Complete |
| **No competing engine** | NBDE uses Navigation Engine routes; never defines its own nav mesh | Maintained |
| **Anchored NPCs** | `pirate-pip` and future anchored NPCs: `stationary`/`reactive` only | Complete |

## Asset Engine

| Aspect | Detail | Status |
|---|---|---|
| **Model references** | `NpcModelVariant.model_asset` → `catalog.ContentAsset` → `assets.AssetVersion` | Complete |
| **Asset resolution** | Client uses `djangoAssetResolverFor(childId)` via `GET children/<child>/assets/` | Complete |
| **Versioning** | `NpcReleaseAsset` records exact version at publish time | Complete |
| **Animation inspection** | `asset.analyze_animation` (LAI-LAMBDA-009) advises clip mapping without publishing | Complete |
| **Fallback chain** | `ANIMATION_FALLBACKS` in vocabulary.py; `npcAnimator.ts` applies it | Complete |
| **No separate registry** | All assets go through `catalog.ContentAsset`; no second asset store | Maintained |
| **GLB uploads** | Supports future GLB uploads (Finn); no new asset infrastructure needed | Supported |

## AI Engine

| Aspect | Detail | Status |
|---|---|---|
| **Pipeline** | All AI calls through `lai/apps/ai`; never direct Bedrock from browser | Complete |
| **Dialogue modes** | AUTHORED (no AI), HYBRID (AI hints around authored nodes), AI (persona lines) | Complete |
| **Persona safety** | `NpcPersona.permitted_topics`, `max_response_chars`, `fallback_lines` | Complete |
| **Child-safety checks** | AI pipeline applies content safety before returning any generated line | Complete |
| **Fallback** | `fallback_lines` used when AI is off, slow, or refused | Complete |
| **Hint API** | `npcHintApi.ts` → `POST children/<child>/npcs/<id>/hint/` → Django AI pipeline | Complete |
| **No model credentials in browser** | AI never called from React or Three.js directly | Enforced |
| **No award via AI** | AI-generated dialogue never grants points, completes objectives, or issues rewards | Enforced |

---

## Contracts

All engine integrations are governed by:
- `docs/NPC_MANAGER_CONTRACTS.md` section 4 (triggers and events)
- `react/src/features/npc-manager/contracts/engine.ts` (typed game events)
- `lai/apps/npcs/vocabulary.py` (animation states, behavior types, adventure events)
