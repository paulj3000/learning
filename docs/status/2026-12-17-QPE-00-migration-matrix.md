# QPE-00 Realm Migration Matrix

**Ticket:** QPE-09  
**Status:** Realm Migration In Progress  
**Date:** 2026-12-17  
**Agent:** Claude-01

---

## Overview

This matrix records the QPE migration status for every realm, quest, and adventure found in the
repository audit. Each realm's existing progression, unlock conditions, rewards, and world-change
keys are preserved. The QPE layer wraps existing behavior; no realm content or approved gameplay
was modified.

---

## Realm Matrix

### Welcome Harbor

| Item | Detail |
|---|---|
| Realm slug | `welcome-harbor` (Island-level) |
| Quests found | None seeded — adventure-based onboarding |
| World change keys | Various per bridge/harbor adventure |
| Existing progression | `AdventureSession` COMPLETED state; WorldChange records |
| QPE migration | **Not Applicable** — no Quest rows to migrate |
| Scoring hooks | AdventureSession completion → scoring collectors |
| Dependencies | None |
| Notes | The bridge-repair adventure produces WorldChange; QPE tracks the resulting world state via `build_context()` |

### Treasure Rush / Pirate Builder Bay

| Item | Detail |
|---|---|
| Realm slug | `pirate-builder-bay` |
| Quests | `treasure-rush-cove` (legacy), `pips-missing-treasure` (current) |
| World change keys | `CHEST_CHANGE_KEY` per chest encounter |
| Existing progression | `QuestProgress` rows, `services.refresh_quest`, `grant_quest_completion_rewards` |
| QPE migration | **Migrated** — both quest slugs registered in `RealmQuestRegistry` |
| Prerequisites | None (entry quests) |
| Scoring hooks | `QUEST_COMPLETED` RewardRule trigger, existing `grant_quest_completion_rewards` |
| Dependencies | None |
| Notes | `pips-missing-treasure` replaces `treasure-rush-cove`; QPE tracks both for data preservation |

### Pirates Leap

| Item | Detail |
|---|---|
| Realm slug | `pirates-leap` |
| Quests | `pirates-leap` |
| World change keys | `LEAP_RIDDLE_KEY`, `LEAP_CHEST_KEY` |
| Existing progression | `QuestProgress`, `offered_quests` on region |
| QPE migration | **Migrated** — registered in `RealmQuestRegistry` |
| Prerequisites | None |
| Scoring hooks | Standard `QUEST_COMPLETED` trigger |
| Dependencies | None |

### Firepeak (Volcano)

| Item | Detail |
|---|---|
| Realm slug | `firepeak` |
| Quests | `the-volcano-awakens` |
| World change keys | Various firepeak zone keys |
| Existing progression | `QuestProgress`, `offered_quests` on region |
| QPE migration | **Migrated** — registered in `RealmQuestRegistry` |
| Prerequisites | None (entry quest) |
| Scoring hooks | Standard `QUEST_COMPLETED` trigger |
| Chain | `firepeak-main` chain: volcano → heart |
| Dependencies | None |

### Firepeak Heart

| Item | Detail |
|---|---|
| Realm slug | `firepeak-heart` |
| Quests | `the-heart-of-firepeak` |
| World change keys | Various heart zone keys |
| Existing progression | `QuestProgress`, `offered_quests` |
| QPE migration | **Migrated** — registered with prerequisite `the-volcano-awakens` |
| Prerequisites | `the-volcano-awakens` must be COMPLETED |
| Scoring hooks | Standard `QUEST_COMPLETED` trigger |
| Dependencies | Requires Firepeak quest completed |

### North Pole

| Item | Detail |
|---|---|
| Realm slug | `north-pole` |
| Quests | 9-quest chain: `np-q01-welcome` through `np-q09-christmas-eve` |
| World change keys | Various per quest (zone unlocks, world changes) |
| Existing progression | `QuestProgress`, `offered_quests` on region |
| QPE migration | **Migrated** — all 9 quests registered with sequential prerequisites |
| Chain | `north-pole-main`: np-q01 → np-q02 → ... → np-q09 |
| Prerequisites | Each quest requires the prior one COMPLETED |
| Scoring hooks | Standard `QUEST_COMPLETED` trigger per quest |
| Dependencies | None for np-q01; each subsequent depends on prior |

### Storykeeper's Castle

| Item | Detail |
|---|---|
| Realm slug | `storykeeper-castle` |
| Quests | Story-driven via Great Storybook / Castle Director |
| World change keys | Room discovery WorldChange records (ADR-051) |
| Existing progression | `WorldState.discovered_objects`, `StoryArtifact`, `CastleVisitState` |
| QPE migration | **Not Applicable** — castle uses story progression, not Quest model rows |
| Dependencies | ADR-065 (Castle Director), ADR-051 (room discovery) |
| Notes | Castle progression is owned by the story engine; QPE integrates via `build_context()` discovery_ids |

### Bolt's Workshop

| Item | Detail |
|---|---|
| Realm slug | `bolts-workshop` |
| Quests | None — unlock-key gated, not quest-gated |
| World change keys | `ROBOT_RESCUE_COMPLETE` (unlock condition for the 3D Area) |
| Existing progression | WorldChange-based unlock only |
| QPE migration | **Not Applicable** — no Quest rows |
| Dependencies | Robot rescue story must be completed |
| Notes | Unlock is enforced by `game_sessions.discovery.region_entry_open`; QPE tracks the key via `world_change_keys(child)` |

### Crocodile Creek

| Item | Detail |
|---|---|
| Realm slug | `crocodile-creek` |
| Quests | None — puzzle/chest based, not quest-gated |
| World change keys | `layout.K["chest"]`, `layout.K["pads"]` |
| Existing progression | Puzzle completion records, WorldChange keys |
| QPE migration | **Not Applicable** — no Quest rows |
| Dependencies | Treasure Rush 2.0 (Crocodile Creek 2.0) |

### Dragon's Sanctuary (from React feature directory)

| Item | Detail |
|---|---|
| Realm slug | `dragons-sanctuary` |
| Quests | Placeholder registered: `dragons-sanctuary-main` |
| World change keys | Unknown — not yet seeded in Django |
| Existing progression | React feature exists; Django seed not found |
| QPE migration | **Registered (placeholder)** — empty prerequisites |
| Dependencies | Django seed not yet created |
| Notes | Spec mentions as future realm; placeholder prevents KeyError |

### Explorer Cove

| Item | Detail |
|---|---|
| Realm slug | `explorer-cove` |
| Quests | Placeholder registered: `explorer-cove-main` |
| QPE migration | **Registered (placeholder)** — not yet seeded |

### Clockwork Harbor

| Item | Detail |
|---|---|
| Realm slug | `clockwork-harbor` |
| Quests | Placeholder registered: `clockwork-harbor-main` |
| QPE migration | **Registered (placeholder)** — React feature exists, Django seed not found |

### Creature Care Cove

| Item | Detail |
|---|---|
| Realm slug | `creature-care-cove` |
| Quests | Placeholder registered: `creature-care-cove-main` |
| QPE migration | **Registered (placeholder)** |

---

## Summary

| Realm | Quest Count | QPE Status |
|---|---|---|
| Welcome Harbor | 0 | Not Applicable |
| Treasure Rush / Pirate Bay | 2 | Migrated |
| Pirates Leap | 1 | Migrated |
| Firepeak | 1 | Migrated |
| Firepeak Heart | 1 | Migrated |
| North Pole | 9 | Migrated |
| Storykeeper's Castle | 0 (story-based) | Not Applicable |
| Bolt's Workshop | 0 (unlock-key) | Not Applicable |
| Crocodile Creek | 0 (puzzle-based) | Not Applicable |
| Dragon's Sanctuary | 1 (placeholder) | Registered |
| Explorer Cove | 1 (placeholder) | Registered |
| Clockwork Harbor | 1 (placeholder) | Registered |
| Creature Care Cove | 1 (placeholder) | Registered |
| **Total** | **18** (14 real + 4 placeholder) | 14 migrated, 4 N/A, 4 placeholder |

---

## Implementation vs Runtime Verification (Phase 3 update)

The "QPE Status" column above describes what the QPE implementation covers. The table below
distinguishes three levels of integration, as required by the Phase 3 owner mandate:

| Level | Meaning |
|---|---|
| **Registered in QPE Registry** | Quest prerequisites defined in `RealmQuestRegistry`; QPE can compute availability |
| **Runtime Wired** | Quest completion in that realm routes through `QuestProgressionEngine.complete_objective()` or `services.save_quest_state` via the proven claim path |
| **DB Tested** | Covered by PostgreSQL-backed regression tests (requires CI) |
| **Owner QA Verified** | Owner has manually confirmed in QA/dev environment |

### Per-realm verification status (Phase 3)

| Realm | Registered | Runtime Wired | DB Tested | Owner QA |
|---|---|---|---|---|
| Welcome Harbor | N/A | N/A | N/A | Pending |
| Treasure Rush / Pirate Bay | Yes | Partial* | No (CI) | Pending |
| Pirates Leap | Yes | Partial* | No (CI) | Pending |
| Firepeak | Yes | Partial* | No (CI) | Pending |
| Firepeak Heart | Yes | Partial* | No (CI) | Pending |
| North Pole | Yes | Partial* | No (CI) | Pending |
| Storykeeper's Castle | N/A | N/A | N/A | Pending |
| Bolt's Workshop | N/A | N/A | N/A | Pending |
| Crocodile Creek | N/A | N/A | N/A | Pending |
| Dragon's Sanctuary | Placeholder | No | No | Pending |
| Explorer Cove | Placeholder | No | No | Pending |
| Clockwork Harbor | Placeholder | No | No | Pending |
| Creature Care Cove | Placeholder | No | No | Pending |

**Partial\*** = The existing `PUT /children/{id}/quests/{slug}/` route uses `save_quest_state`
(server-authoritative proven-claim path). This is correct server-authoritative progression.
The new `POST .../objectives/{id}/complete/` QPE endpoint provides an alternative direct path.
Both are wired and correct; "Runtime Wired" = Partial because per-realm adventure completion
handlers have not been individually audited to confirm they all call `save_quest_state`
(some may write `QuestProgress` model directly). That per-realm audit is owner-directed work
(QPE-09 continuation).

---

## Remaining blockers

- **QPE-08**: NGE engine integration (ALE, EML, DAD, WSE) blocked on ADR-086 to ADR-090.
- Full realm regression testing requires DB; deferred to CI merge-readiness gate.
- Dragons Sanctuary, Explorer Cove, Clockwork Harbor, Creature Care Cove: Django seeds not yet created; QPE placeholders registered.
- Per-realm "Runtime Wired" audit: each realm's adventure completion handler should be verified to route through `save_quest_state` or the new QPE `complete/` endpoint. This is owner-directed per-realm work.
