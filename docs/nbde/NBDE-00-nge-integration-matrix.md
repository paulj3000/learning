# NBDE-13: Next-Generation Engine Integration Matrix

**Ticket:** NBDE-13
**Agent:** AWS-02
**Date:** 2026-12-17
**Branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`

---

## Overview

Four next-generation engines are being developed in parallel (ADR-086 to ADR-090). This matrix
records what the NBDE reads from each engine, what it must never duplicate, and the status of
each integration.

All integrations are **stub adapters** returning safe defaults until the engine merges. The NBDE
never degrades NPC behavior when an engine is unavailable.

---

## Engine integration matrix

### Adaptive Learning Engine (ALE, ADR-086)

| Aspect | Detail |
|---|---|
| **What NBDE reads** | `ale.get_skill_context(child, age_band)` — current mastery band and active skill focus |
| **What NBDE does** | Selects appropriate educational vocabulary in NPC dialogue; respects skill level in hint complexity |
| **What NBDE never does** | Assess mastery independently; award skill progress; override ALE's band assessment |
| **Dialogue integration** | ALE context may be added to `ConditionContext` as `skill_level` after ADR-086 finalizes; until then, `age_band` is the proxy |
| **Fallback** | Use child's `age_band` from profile (existing behavior) |
| **Adapter** | `nge_adapters.AleAdapter` (stub returns `{"skill_level": None}`) |
| **Status** | Stub complete; pending ADR-086 finalization |

### World State and Checkpoint Engine (WSE, ADR-087)

| Aspect | Detail |
|---|---|
| **What NBDE reads** | `wse.get_world_changes(child, place)` — persistent world changes affecting NPC dialogue |
| **What NBDE does** | Already reads world changes through `conditions.context_for()` → `progression.WorldChange`; WSE replaces this read path after ADR-087 |
| **What NBDE never does** | Write checkpoint data; manage scene restoration; duplicate the checkpoint store |
| **Dialogue integration** | `WORLD_CHANGE` conditions already work; after ADR-087 merges, `context_for` delegates to WSE instead of querying `progression.WorldChange` directly |
| **Fallback** | Direct `progression.WorldChange` query (existing behavior) |
| **Adapter** | `nge_adapters.WseAdapter` (stub wraps existing `context_for`) |
| **Status** | Stub complete; existing behavior is production-ready; pending ADR-087 |

### Educational Mechanics Library (EML, ADR-088)

| Aspect | Detail |
|---|---|
| **What NBDE reads** | `eml.get_active_mechanic(child, region_id)` — current mechanic type (for NPC introductions) |
| **What NBDE does** | NPC introduces an active mechanic through authored dialogue; NPC acknowledges verified outcomes |
| **What NBDE never does** | Implement puzzle rules; grade answers; issue EML rewards |
| **Dialogue integration** | Mechanic type exposed as optional `ConditionContext` field after ADR-088; authored dialogue trees branch per mechanic |
| **Fallback** | No mechanic-aware context (NPC uses generic educational dialogue) |
| **Adapter** | `nge_adapters.EmlAdapter` (stub returns `{"mechanic_type": None}`) |
| **Status** | Stub complete; pending ADR-088 finalization |

### Dynamic Adventure Director (DAD, ADR-089)

| Aspect | Detail |
|---|---|
| **What NBDE reads** | `dad.get_eligible_adventures(child)` — activities the DAD recommends |
| **What NBDE does** | NPC offers or introduces eligible adventures through authored dialogue |
| **What NBDE never does** | Override adventure eligibility; replace DAD recommendations; unlock restricted activities |
| **Dialogue integration** | DAD recommendations may appear in a `ConditionContext` extension; NPCs use authored trees to introduce them |
| **Fallback** | No DAD recommendations; NPC uses generic activity guidance |
| **Adapter** | `nge_adapters.DadAdapter` (stub returns `{"eligible_adventures": []}`) |
| **Status** | Stub complete; pending ADR-089 finalization |

---

## Adapter module (`lai/apps/npcs/nge_adapters.py`)

All four adapters are defined in a single module. Each is a no-op stub returning safe defaults.
When an engine merges, its adapter is wired to the real service through Django's `AppConfig.ready()`.

```python
# Pattern for all NGE adapters:
class _StubAdapter:
    def get_skill_context(self, child, age_band):
        return {"skill_level": None}

    def get_world_changes(self, child, place):
        return None  # falls back to context_for

    def get_active_mechanic(self, child, region_id):
        return {"mechanic_type": None}

    def get_eligible_adventures(self, child):
        return {"eligible_adventures": []}
```

No engine is a required dependency. Missing adapters never raise exceptions; they return the
safe default.

---

## Integration steps (for each engine, when it merges)

1. Read the engine's public contracts (its ADR and contracts document).
2. Implement `_<Engine>ServiceAdapter` in `nge_adapters.py`.
3. Register the adapter in the engine's `AppConfig.ready()`.
4. Update `conditions.context_for()` or the relevant service to call the adapter.
5. Add tests using the engine's test fixtures.
6. Update this matrix row's status.

---

## Integration status summary

| Engine | ADR | Interface stub | Wired to real engine | Tests |
|---|---|---|---|---|
| ALE | ADR-086 (Reserved) | Yes (this branch) | Pending | Stub tests |
| WSE | ADR-087 (Reserved) | Yes (wraps existing) | Pending | Existing + stub |
| EML | ADR-088 (Reserved) | Yes (this branch) | Pending | Stub tests |
| DAD | ADR-089 (Reserved) | Yes (this branch) | Pending | Stub tests |
