# QPE-00 NGE Integration Plan

**Status:** Integration Pending  
**Branch:** `feature/QPE-00-quest-progression-engine`  
**Blocking branch:** `docs/NGE-00-audit-contracts` (ADR-086 to ADR-090)  
**Last updated:** 2026-12-17

---

## Summary

The Quest and Progression Engine (QPE) is independently implementable and has been
implemented. Full integration with the four next-generation engines requires their ADRs to
land on main first. This document records what changes are needed, where the stubs live,
and what will trigger the integration work.

---

## Integration trigger

When `docs/NGE-00-audit-contracts` is accepted and merged to main:

1. `git rebase origin/main` on `feature/QPE-00-quest-progression-engine`
2. Implement the four adapter stubs (see below) against the finalized contracts
3. Add integration tests for each adapter
4. Re-run the full test suite via EC2 CI gate: `python3 scripts/ci/aws_ci.py run`
5. Update PR #555 with integration evidence and test results

---

## ADR-086: ALE service boundary (ale.v0)

**Branch:** `docs/NGE-00-audit-contracts`  
**QPE stub:** `QPEALEAdapter` in `lai/apps/quests/qpe_service.py`

**QPE integration points:**
- `QuestProgressionEngine.get_quest_availability()` will consult ALE for LEARN-kind
  objective prerequisites (currently permissive — skips the ALE check until the contract is defined)
- `complete_objective()` will accept an `EvidenceRecord` from ALE when the objective type
  is `EDUCATIONAL_SKILL`, routing evidence verification through ALE rather than trusting the client
- The `QPEALEAdapter.check_skill_prerequisites()` stub returns `True` unconditionally until the
  `ale.v0` contract provides `ALEService.child_has_skills()`

**What changes when ADR-086 merges:**
```python
# In QPEALEAdapter.check_skill_prerequisites:
from ale.v0 import ALEService

return ALEService().child_has_skills(child, skill_ids)
```

---

## ADR-087: WSE consolidation (wse.v0)

**Branch:** `docs/NGE-00-audit-contracts`  
**QPE stub:** `QPEWSEAdapter` in `lai/apps/quests/qpe_service.py`

**QPE integration points:**
- `check_world_state_prerequisites()`: **already functional** — wired to
  `apps.progression.services.world_change_keys()` directly (which WSE will wrap)
- `apply_quest_consequences()`: **no-op** until WSE provides a stable world-consequence
  contract; currently quest completion world changes are applied by `services.py`'s
  `save_quest_state` path which writes `WorldChange` rows directly

**What changes when ADR-087 merges:**
```python
# In QPEWSEAdapter.check_world_state_prerequisites:
from wse.v0 import WSEService

return WSEService().child_holds_world_changes(child, keys)

# In QPEWSEAdapter.apply_quest_consequences:
from wse.v0 import WSEService

WSEService().apply_quest_world_changes(child, quest)
```

---

## ADR-088: EML mechanic registration (eml.v0)

**Branch:** `docs/NGE-00-audit-contracts`  
**QPE stub:** `QPEEMLAdapter` in `lai/apps/quests/qpe_service.py`

**QPE integration points:**
- Mechanic outcomes map to quest objective types (`EDUCATIONAL_MECHANIC`)
- EML completion events route through QPE's `complete_objective()` with the mechanic
  outcome as evidence
- `QPEEMLAdapter.mechanic_outcome_to_objective_id()` returns `None` until the EML
  registration contract provides the `mechanic_kind → objective_id` mapping

**What changes when ADR-088 merges:**
```python
# In QPEEMLAdapter.mechanic_outcome_to_objective_id:
from eml.v0 import EMLRegistry

return EMLRegistry.objective_for_mechanic(mechanic_kind, result)
```

---

## ADR-089: DAD orchestration (dad.v0)

**Branch:** `docs/NGE-00-audit-contracts`  
**QPE stub:** `QPEDADAdapter` in `lai/apps/quests/qpe_service.py`

**QPE integration points:**
- DAD is a **consumer** of QPE, not a provider: DAD calls
  `QuestProgressionEngine.get_quest_journal()` and `get_all_quest_availabilities()`
  to get current progression context for adventure recommendations
- These QPE APIs are stable and usable by DAD today without any ADR-089 work
- `QPEDADAdapter.notify_quest_state_changed()` is a no-op stub; when ADR-089 merges,
  it will invalidate DAD's recommendation cache when a quest state changes

**What changes when ADR-089 merges:**
```python
# In QPEDADAdapter.notify_quest_state_changed:
from dad.v0 import DynamicAdventureDirector

DynamicAdventureDirector().invalidate_quest_cache(child, quest_slug)
```

---

## Foundational engine integration (not blocked)

| Engine | Integration | Status | Location |
|---|---|---|---|
| Game Engine | Quest objective completion events dispatched via `signals.py` | Wired | `lai/apps/quests/signals.py` |
| Scoring | Quest completion reward eligibility via `notify_quest_completed()` | Partial | `qpe_service.py` |
| Navigation | QPE provides locked-destination reasons via `get_quest_availability()` | Interface documented | `qpe_service.py` |
| Asset Engine | Quest icon/badge assets via existing asset contracts (`ContentAsset`) | No change needed | Existing `apps.assets` |

The scoring integration is "Partial" because:
- `grant_quest_completion_rewards()` already fires reward rules on quest completion (via `services.py`)
- `notify_quest_completed()` provides a QPE-coordinated path for the same, with error isolation
- Full scoring orchestration (points summaries, learning insights) uses `apps.scoring` directly

---

## React Quest Journal: runtime data flow

The existing `routes/QuestJournal.tsx` (registered at `/island/:childId/quests`) is the
child-facing journal. It is accessible from:
- `ChildShell.tsx` navigation item ("Quests", destination `quest-journal`)
- `adventureRoutes.ts` `portalPath()` for `kind: 'quest-journal'`
- Direct URL: `/island/<childId>/quests`

**Current data source:** Client-side `buildQuestJournal()` from `features/quests/journal.ts`
using `QUEST_DEFINITIONS` and `listQuestStates()`.

**QPE API endpoint:** `GET /api/children/{id}/quest-journal/` returns server-computed
availability from `QuestProgressionEngine`.

**Phase 3 status:** The QPE endpoint is live; the existing route uses client-side data as
its primary source (which calls `syncQuestProgress` to push server state before reading).
Migrating the route to the QPE API is the next step once the QPE endpoint is fully tested
in CI. The unmounted `features/quest-journal/` components (Phase 2) were retired on
2026-12-31 (QPE-12, #499): nothing imported them, they had no tests, and they could not start a
quest or sync progress, which the live route does. The server endpoint stays. Step 6 below
adapts the live route to read it.

---

## Open actions (post-NGE merge)

| # | Action | Trigger |
|---|---|---|
| 1 | Implement `QPEALEAdapter.check_skill_prerequisites()` | ADR-086 merges |
| 2 | Implement `QPEWSEAdapter.apply_quest_consequences()` | ADR-087 merges |
| 3 | Implement `QPEEMLAdapter.mechanic_outcome_to_objective_id()` | ADR-088 merges |
| 4 | Implement `QPEDADAdapter.notify_quest_state_changed()` | ADR-089 merges |
| 5 | Run full DB regression suite (`aws_ci.py run`) | Any time (independent of NGE) |
| 6 | Migrate `routes/QuestJournal.tsx` to QPE API as primary source | QPE CI-verified |
| 7 | Realm runtime wiring (per-realm adventure completion → QPE) | Owner direction per realm |
| 8 | Independent code review | Owner assigns reviewer |
