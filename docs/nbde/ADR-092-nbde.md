# ADR-092: NPC Behavior and Dialogue Engine — Centralized NPC Runtime, Dialogue, and Engine Integration Contracts

**Status:** Proposed
**Branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`
**Reserved:** 2026-12-17 by AWS-02 (NBDE-00 directive)
**Baseline SHA:** `5f871cec`

---

## Context

Learning Adventure Island has an NPC Manager (`lai/apps/npcs/`, `react/src/features/npc-manager/`)
built on ADR-054. That system implements character management, behavior profiles, dialogue trees,
contextual memory, AI personas, and published releases. It is in production use for Pip, Quill,
Orion, Ember, and all Firepeak and North Pole NPCs.

Three concerns justify a governance record beyond ADR-054:

1. **Third-generation engine integration.** Four next-generation engines (ALE, EML, DAD, WSE,
   ADR-086 to ADR-090) and the Quest and Progression Engine (QPE, ADR-091) are being developed in
   parallel. NPCs must consume their outputs without duplicating engine logic, and the integration
   contracts need to be declared before those engines finalize their interfaces.

2. **Living World Engine forward compatibility.** A Living World Engine is planned. NPCs must own
   only individual NPC behavior and dialogue; the LWE will own world clocks, weather and global
   events. The boundary needs to be declared now to prevent future coupling.

3. **Legacy NPC module.** A pre-NPC-Manager React module (`features/npc/`) co-exists. Its
   migration path and retirement plan need to be recorded.

This ADR declares those contracts and the NBDE as the single authoritative NPC runtime.

---

## Decision

### 1. The NPC Behavior and Dialogue Engine is the existing NPC Manager

The NPC Manager (`lai/apps/npcs/`, `react/src/features/npc-manager/`) is the NBDE. No competing
NPC runtime is introduced. The NBDE extends and documents the existing system; it does not replace
it.

### 2. Engine ownership boundaries

| NPC Manager (NBDE) owns | Does not own |
|---|---|
| Character identity, profiles, personas | Quest lifecycle (QPE) |
| Model variants, placements | World clock, weather (LWE) |
| Behavior state machine | Environmental events (LWE) |
| Dialogue selection and traversal | Learning assessment/mastery (ALE) |
| NPC-local flags (`NpcConversationState`) | Puzzle mechanics (EML) |
| Child-NPC relationship level | Adventure eligibility (DAD) |
| AI hint pipeline | Checkpoint/scene restoration details (WSE) |
| Published immutable releases | Asset versioning (Asset Engine) |

### 3. QPE integration contract (nbde.qpe.v0)

The existing `ChoiceAction.OFFER_QUEST` dialogue action signals that a dialogue choice offered a
quest. The NPC Manager calls the QPE quest service to verify eligibility and start the quest,
using an injected adapter interface:

```python
# lai/apps/npcs/qpe_adapter.py
class QpeAdapter(Protocol):
    def is_quest_eligible(self, child, quest_slug: str, age_band: str) -> bool: ...
    def offer_quest(self, child, quest_slug: str) -> str | None: ...
```

Before QPE merges, the existing `catalog.Quest` lookup in `state._offer` continues to function as
the fallback. After QPE merges, the adapter delegates to QPE's `QuestService`.

**QPE remains authoritative for quest lifecycle, objectives and progression eligibility. NPCs
never declare quests complete or issue rewards independently.**

### 4. Next-generation engine integration contracts (nbde.nge.v0)

Before each NGE finalizes its interface, the NBDE publishes a placeholder adapter:

| Engine | NBDE reads | NBDE never does |
|---|---|---|
| ALE (ADR-086) | `ale.get_skill_context(child, age_band)` for educational guidance | Assess mastery independently |
| EML (ADR-088) | `eml.get_active_mechanic(child, region_id)` for mechanic introductions | Implement puzzle rules |
| DAD (ADR-089) | `dad.get_eligible_adventures(child)` for activity recommendations | Override eligibility |
| WSE (ADR-087) | `wse.get_world_changes(child, place)` (already via `conditions.context_for`) | Duplicate checkpoint store |

Adapters start as no-op stubs returning safe defaults. When an engine merges, its adapter is
wired to the real service. Contract details land with each engine's ADR.

### 5. Living World Engine boundary (nbde.lwe.v0)

The NBDE exposes a schedule hook for the LWE:

```python
# lai/apps/npcs/lwe_adapter.py
class LweScheduleHook(Protocol):
    def get_npc_schedule(self, npc_id: str, world_time: object) -> dict | None: ...
    def on_world_event(self, event_type: str, payload: dict) -> None: ...
```

Before the LWE exists the hook is unused; NPC behavior is authored without schedules. When the
LWE is built it registers its hook through Django's application configuration. The NBDE calls the
hook only if one is registered; otherwise it falls back to authored behavior. The LWE may read
NPC placements but never writes `NpcBehaviorProfile` or `NpcConversationState` rows.

### 6. Legacy NPC module migration (nbde.migration.v0)

`react/src/features/npc/` is a deprecated first-generation module. Its content is migrated to
the NPC Manager on a realm-by-realm basis (see `docs/nbde/NBDE-00-migration-matrix.md`). The
legacy module must not receive new feature additions. It is retired when every caller has been
migrated and verified.

### 7. Anchored NPCs

`pirate-pip` is permanently anchored (ADR-054): only `stationary` or `reactive` behaviors, or no
behavior, are allowed. The anchored-NPC list lives in `lai/apps/npcs/validation/behavior.py`.
Adding an NPC to the anchored list requires a contract amendment to this ADR.

### 8. Contract version

This ADR extends the NPC Manager contract (ADR-054) at **nbde.v1**. `CONTRACT_VERSION` in
`vocabulary.py` remains `1`; a breaking change bumps it and requires a full release cycle.

---

## Consequences

- The NBDE is not a new engine; it is the governed version of the existing NPC Manager.
- QPE, NGE, and LWE integrations are possible without touching the core engine.
- The legacy `features/npc/` module has a documented retirement path.
- Each integration adds one adapter module, not a new engine.
- Tests for each adapter stub verify safe fallback behavior before the real engine exists.

---

## Validation against `main` `5f871cec` (2026-12-17, AWS-02)

| Property | Evidence |
|---|---|
| ADR-054 extended, not replaced | `lai/apps/npcs/models.py` unchanged; migration `0001` unchanged |
| No new competing NPC Manager | No new `apps/npcs*` app; `npc-manager/` is the only frontend runtime |
| QPE adapter interface | `lai/apps/npcs/qpe_adapter.py` (this branch) |
| LWE hook interface | `lai/apps/npcs/lwe_adapter.py` (this branch) |
| NGE stub adapters | `lai/apps/npcs/nge_adapters.py` (this branch) |
| ADR-092 reserved in registry | DECISIONS.md row (this branch) |
| Tests for adapters | `lai/apps/npcs/tests/test_qpe_adapter.py`, `test_lwe_adapter.py` |
