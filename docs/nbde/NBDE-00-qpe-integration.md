# NBDE-12: QPE Integration Documentation

**Ticket:** NBDE-12
**Agent:** AWS-02
**Date:** 2026-12-17
**Branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`
**QPE Branch:** `feature/QPE-00-quest-progression-engine` (ADR-091, not merged)

---

## Overview

The NPC Behavior and Dialogue Engine integrates with the Quest and Progression Engine (QPE) for
quest-aware dialogue. This document records the required interface, the existing placeholder, and
the steps to complete integration when QPE merges.

**QPE is authoritative for quest lifecycle, objectives and progression eligibility. NPCs never
declare quests complete or issue rewards independently.**

---

## Existing foundation

The NPC Manager already implements the following QPE-related primitives:

### dialogue model (ChoiceAction)

```python
class ChoiceAction(models.TextChoices):
    NONE = "NONE"
    END = "END"
    SET_LOCAL_FLAG = "SET_LOCAL_FLAG"
    OFFER_QUEST = "OFFER_QUEST"  # signals a quest intro choice
```

A `NpcDialogueChoice` with `action = "OFFER_QUEST"` and `action_value = "<quest-slug>"` triggers
a quest offer when the child selects that choice.

### state.py — _offer() (current implementation)

```python
def _offer(quest_slug: str | None, age_band: str) -> str | None:
    """The quest slug when it is an active catalog quest for this band; otherwise no offer."""
    if not quest_slug:
        return None
    from apps.catalog.models import Quest

    quest = Quest.objects.filter(slug=quest_slug, active=True).values("age_bands").first()
    if quest is None:
        return None
    bands = quest["age_bands"] or []
    return quest_slug if not bands or age_band in bands else None
```

This checks `catalog.Quest` directly. When QPE merges, this delegates to the QPE adapter.

### Condition type: QUEST_STATUS

```python
# conditions.py — already supports:
{"type": "QUEST_STATUS", "quest": "<slug>", "status": "NOT_STARTED" | "ACTIVE" | "COMPLETED"}
```

Dialogue can already branch on quest status. `context_for()` reads `progression.QuestProgress`
directly — no QPE adapter needed here since WSE/QPE will expose this through the existing
`progression` app.

---

## QPE adapter interface (nbde.qpe.v0)

Defined in `lai/apps/npcs/qpe_adapter.py`:

```python
from typing import Protocol


class QpeAdapter(Protocol):
    """Interface the NPC Manager uses to interact with the Quest and Progression Engine."""

    def is_quest_eligible(self, child, quest_slug: str, age_band: str) -> bool:
        """True when the child may be offered this quest (not completed, not locked)."""
        ...

    def offer_quest(self, child, quest_slug: str) -> str | None:
        """
        Present the quest to the child.

        Returns the quest slug when the offer was accepted (the quest is now ACTIVE),
        None when the quest is ineligible, already completed, or the child declined.
        Does NOT grant rewards or mark the quest complete.
        """
        ...
```

### Pre-QPE stub

```python
# lai/apps/npcs/qpe_adapter.py — STUB (before QPE merges)


class _CatalogQpeAdapter:
    """Fallback that checks catalog.Quest directly (pre-QPE behavior, identical to _offer)."""

    def is_quest_eligible(self, child, quest_slug: str, age_band: str) -> bool:
        from apps.catalog.models import Quest

        quest = Quest.objects.filter(slug=quest_slug, active=True).values("age_bands").first()
        if quest is None:
            return False
        bands = quest["age_bands"] or []
        return not bands or age_band in bands

    def offer_quest(self, child, quest_slug: str) -> str | None:
        if self.is_quest_eligible(child, quest_slug, child.age_band):
            return quest_slug
        return None


_DEFAULT_ADAPTER = _CatalogQpeAdapter()
```

---

## Integration steps (when QPE merges)

1. Read QPE's public contracts (`feature/QPE-00-quest-progression-engine`).
2. Implement `_QpeServiceAdapter` in `qpe_adapter.py` that delegates to QPE's `QuestService`.
3. Replace `_DEFAULT_ADAPTER` with the real adapter, registered through Django's
   `AppConfig.ready()`.
4. Update `state._offer` to call `_DEFAULT_ADAPTER.offer_quest()`.
5. Add tests for the real adapter (using QPE's test fixtures).
6. Update this document with the final interface reference.

---

## NPC dialogue patterns for quest-aware interactions

### Before quest is started
```
Trigger: on_interact
Condition: QUEST_STATUS{quest: "pips-missing-treasure", status: "NOT_STARTED"}
Dialogue: quest introduction + ChoiceAction.OFFER_QUEST
```

### During quest (active)
```
Trigger: on_interact
Condition: QUEST_STATUS{quest: "pips-missing-treasure", status: "ACTIVE"}
Dialogue: objective guidance (authored, no AI reward)
```

### After quest completion
```
Trigger: on_interact
Condition: QUEST_STATUS{quest: "pips-missing-treasure", status: "COMPLETED"}
Dialogue: acknowledgment; once_per_child = False (repeatable)
```

### Quest completion reaction
```
Trigger: on_quest_complete
Dialogue: celebration; no rewards issued here (QPE owns that)
```

---

## Invariants

- NPCs never call `progression.QuestProgress.complete()` or `award_reward()`.
- `ChoiceAction.OFFER_QUEST` only signals the offer; QPE decides eligibility and starts the quest.
- `QUEST_STATUS` conditions read existing progress; they do not advance it.
- If QPE is unavailable, the stub adapter checks `catalog.Quest` as a safe fallback.

---

## Status

**Integration Pending.** The adapter interface is implemented and tested on this branch. Final
wiring to QPE's `QuestService` is deferred until QPE merges to main.

| Component | Status |
|---|---|
| `ChoiceAction.OFFER_QUEST` | Complete (existing) |
| `QUEST_STATUS` condition | Complete (existing) |
| `qpe_adapter.py` stub | Complete (this branch) |
| `test_qpe_adapter.py` | Complete (this branch) |
| QPE `QuestService` wiring | Pending QPE merge |
