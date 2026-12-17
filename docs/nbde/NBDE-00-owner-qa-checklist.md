# NBDE-19: Owner QA Checklist

**Ticket:** NBDE-19
**Agent:** AWS-02
**Date:** 2026-12-17
**Branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`

This checklist is for the owner to verify the NPC Behavior and Dialogue Engine before marking
the NBDE-00 epic complete. Each item has a Pass/Fail criterion.

---

## Section 1: Architecture and contracts

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| A-1 | ADR-092 reserved in DECISIONS.md | Row exists in registry table with Reserved status | |
| A-2 | ADR-092 text complete | `docs/nbde/ADR-092-nbde.md` covers all 8 decision points | |
| A-3 | Ownership boundary clear | NBDE vs QPE, LWE, NGE boundaries each have a documented do/do-not table | |
| A-4 | Contract version unchanged | `vocabulary.py` CONTRACT_VERSION = 1; no breaking change without a bump | |
| A-5 | Contract mirror test passes | `test_contract_mirror.py` passes (Python and TypeScript vocab in sync) | |

## Section 2: NPC runtime

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| R-1 | Published release serves only ACTIVE snapshot | Children never receive DRAFT content (verified by existing tests) | |
| R-2 | Catalog endpoint filters by age band | `GET children/<child>/npcs/` excludes NPCs outside the child's band | |
| R-3 | Scene endpoint filters by conditions | Spawn conditions evaluated per child; a failed condition hides the NPC | |
| R-4 | Variant resolution correct | Placement's requested variant used if available; fallback chain applied | |
| R-5 | No active release = 200 not 404 | `runtime.empty_catalog()` returns `release: 0`; no 404 for unpublished | |

## Section 3: Behavior state machine

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| B-1 | All 7 behavior types recognized | stationary, wander, patrol, follow, guide, reactive, scripted — all validate | |
| B-2 | Invalid parameters rejected | `behavior.parameter_problems` returns errors for out-of-range values | |
| B-3 | Anchored NPCs cannot use forbidden behaviors | pirate-pip: publish validation rejects follow/wander/patrol/guide | |
| B-4 | Stationary NPC stays at placement | stationary with facePlayer = true turns toward the child; does not move | |
| B-5 | Patrol NPC follows waypoints | Waypoint loop executes; NPC returns to first waypoint after last | |
| B-6 | Behavior pauses during dialogue | NPC stops movement while conversation is active | |
| B-7 | boundsRadius enforced | NPC does not stray beyond boundsRadius from its placement | |

## Section 4: Dialogue engine

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| D-1 | Highest priority dialogue selected | Multiple matching dialogues: highest priority wins; ties break by key | |
| D-2 | Age band filtering works | Sprout dialogue not shown to Explorers; Explorer dialogue not shown to Sprouts | |
| D-3 | Condition evaluation correct | QUEST_STATUS, WORLD_CHANGE, FIRST_VISIT, LOCAL_FLAG all gate correctly | |
| D-4 | once_per_child enforced | A dialogue with oncePerChild = true never appears again after first viewing | |
| D-5 | Choice navigation works | Selecting a choice advances to its next_node; END choice closes conversation | |
| D-6 | SET_LOCAL_FLAG persists | Local flag set by a choice is stored and read by subsequent conditions | |
| D-7 | OFFER_QUEST returns slug | ChoiceAction.OFFER_QUEST returns quest slug when quest is eligible | |
| D-8 | Advance refuses when choices visible | Calling advance on a node with visible choices raises InvalidChoice | |
| D-9 | Cycle guard prevents infinite loop | A dialogue with circular next pointers ends cleanly (MAX_STEPS guard) | |
| D-10 | AI dialogue never awards progress | HYBRID/AI dialogue lines return text only; no progression changes | |
| D-11 | AI fallback used when model unavailable | NpcPersona.fallback_lines returned when AI pipeline fails | |
| D-12 | Released dialogue superseded by new release | Old conversation cursor detected and closed on release change | |

## Section 5: Contextual memory

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| M-1 | Child isolation enforced | Child A's local flags, seen dialogues, and visit count are not visible to Child B | |
| M-2 | Tenant isolation enforced | A parent may access only their own children's NPC state | |
| M-3 | Local flags bounded | Maximum 32 flags per child-NPC pair; excess flags are silently ignored | |
| M-4 | Seen dialogue keys bounded | Maximum 200 seen dialogue keys per child-NPC pair | |
| M-5 | No free-form memory | NpcConversationState stores only cursor, flags, and seen keys; never raw chat text | |

## Section 6: Security and authorization

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| S-1 | Child-scoped routes require auth | Unauthenticated requests return 401; wrong family returns 404 | |
| S-2 | Game runtime cookie region-scoped | Cookie accepted only on the 3D Area it was issued for | |
| S-3 | Server-only fields not in runtime response | persona, dialogues, spawnConditions, island not in `GET .../npcs/` responses | |
| S-4 | AI pipeline has safety checks | Content safety checks run before any generated line is returned | |
| S-5 | No secrets in source | No API keys, model credentials, or child PII in NPC content files | |
| S-6 | Publish requires permission | `publish_npcrelease` permission required; unpermissioned staff cannot publish | |
| S-7 | Rollback requires permission | `rollback_npcrelease` permission required | |

## Section 7: Integration stubs

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| I-1 | QPE adapter stub returns safe default | `qpe_adapter.offer_quest` returns slug when catalog.Quest is active | |
| I-2 | LWE hook noop by default | `lwe_adapter.get_hook()` returns NoopLweScheduleHook when LWE not installed | |
| I-3 | NGE stub adapters return safe defaults | All NGE adapters return non-error defaults; NPC behavior is unchanged | |
| I-4 | Stubs tested | `test_qpe_adapter.py`, `test_lwe_adapter.py`, `test_nge_adapters.py` all pass | |

## Section 8: Realm migration

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| Rn-1 | Treasure Rush Pip: on Manager | test_treasure_pip_seed passes; Pip dialogue served by NPC Manager | |
| Rn-2 | Castle NPCs: on Manager | test_castle_* seeds pass; Quill, Orion, Ember served by NPC Manager | |
| Rn-3 | Firepeak NPCs: on Manager | test_firepeak_npcs_seed passes; all 5 Firepeak NPCs on Manager | |
| Rn-4 | North Pole NPCs: on Manager | test_north_pole_npcs_seed passes; all 10 North Pole NPCs on Manager | |
| Rn-5 | Migration matrix complete | NBDE-00-migration-matrix.md identifies all known NPCs and their status | |
| Rn-6 | Legacy module has no new features | No additions to `react/src/features/npc/` after NBDE baseline | |

## Section 9: Performance and accessibility

| # | Check | Criterion | Pass/Fail |
|---|---|---|---|
| P-1 | Inactive NPC suspension | NPCs beyond visibility range do not run update loops | |
| P-2 | Distance-based updates | Behavior update frequency scales with player distance | |
| P-3 | Reduced motion respected | Reduced motion setting disables non-essential animations | |
| P-4 | Dialogue subtitles always visible | Dialogue text visible even when voice is disabled | |
| P-5 | Interaction keyboard accessible | NPC interaction reachable via keyboard (Enter/Space); no click-only flows | |

---

## Sign-off

Owner QA Pending. The agent (AWS-02) confirms all implementation items are complete and all
unit tests pass. Owner QA and owner acceptance are separate gates; the agent never marks these.
