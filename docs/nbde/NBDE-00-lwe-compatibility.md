# NBDE-15: Living World Engine Compatibility Contract

**Ticket:** NBDE-15
**Agent:** AWS-02
**Date:** 2026-12-17
**Branch:** `feature/NBDE-00-npc-behavior-dialogue-engine`

---

## Purpose

The Living World Engine (LWE) is a planned engine that will own world clocks, weather, global
events and NPC schedules. This document defines the boundary between the NPC Behavior and
Dialogue Engine (NBDE) and the LWE so that future LWE development does not require rearchitecting
the NPC Manager.

---

## Ownership boundary

| NBDE owns | LWE owns |
|---|---|
| Individual NPC behavior states | World clock and time-of-day |
| NPC dialogue and contextual memory | Weather and environmental effects |
| NPC placement and authored routes | Global world events |
| NPC arrival/departure authored scripts | NPC schedules (time-based routing) |
| NPC reactions to authored events | Seasonal content calendar |
| Child-NPC relationship state | Cross-NPC coordination |

**Rule:** The LWE may read NPC placements and behavior profiles. The LWE must not write
`NpcBehaviorProfile`, `NpcPlacement`, `NpcConversationState`, or `NpcRelease` rows.

**Rule:** The NBDE receives LWE inputs as opaque schedule hints and world events. It never reads
the LWE's internal state directly (no cross-app model access).

---

## LWE hook interface (nbde.lwe.v0)

Defined in `lai/apps/npcs/lwe_adapter.py`:

```python
from typing import Protocol


class LweScheduleHook(Protocol):
    """
    Optional hook the Living World Engine registers to influence NPC behavior.

    When no hook is registered (before LWE exists), NPCs run from authored behavior only.
    The hook is advisory: the NPC Manager applies a schedule hint only when it is safe to do so
    (the NPC is not in a conversation; the placement is active; the target position is valid).
    """

    def get_npc_schedule(self, npc_id: str, world_time: object) -> dict | None:
        """
        Returns a schedule override for the NPC at the given world time, or None for no override.

        Schema:
        {
          "behavior_override": "<behavior key>" | None,
          "waypoint_target": {"x": float, "z": float} | None,
          "animation_state": "<state>" | None,
          "face_direction": float | None,   # radians
          "available": bool | None,          # None = use authored availability
        }
        """
        ...

    def on_world_event(self, event_type: str, payload: dict) -> None:
        """
        Called when a world event occurs that NPCs may react to.

        event_type examples: "weather_change", "time_of_day", "seasonal_event", "npc_arrival".
        The NPC Manager maps event_type to an NPC reaction animation if the NPC's behavior
        profile has a matching reaction key. No state is written here.
        """
        ...


class NoopLweScheduleHook:
    """Default hook when LWE is not installed."""

    def get_npc_schedule(self, npc_id: str, world_time: object) -> dict | None:
        return None

    def on_world_event(self, event_type: str, payload: dict) -> None:
        pass
```

### Registration

The LWE registers its hook in its `AppConfig.ready()`:

```python
# In LWE's apps.py (future)
from apps.npcs import lwe_adapter

lwe_adapter.set_hook(MyLweHook())
```

The NPC Manager uses `lwe_adapter.get_hook()` to retrieve the registered hook (or the noop).

---

## NPC schedule hint application rules

When the LWE returns a schedule hint:

1. If the NPC is in an active conversation: schedule hint is deferred until the conversation ends.
2. If the hint's `behavior_override` names a valid behavior profile: apply it temporarily.
   The authored behavior resumes when the schedule period ends or the override is cleared.
3. If the hint sets `available: False`: the NPC is hidden from the scene until the hint changes.
   This must not hide an NPC during an active conversation.
4. All hint values are advisory: if a waypoint target is outside the placement's `boundsRadius`,
   it is clamped to the boundary.
5. The LWE never controls dialogue, quest offers, or rewards through schedule hints.

---

## World event reaction mapping

NPC `NpcBehaviorProfile.parameters.reactions` maps `adventure event` names to animation states.
The LWE can emit its own event types (e.g. `"weather_change"`) to trigger NPC reactions if the
NPC's behavior profile lists them under `reactions`.

**Example:**
```json
{
  "type": "reactive",
  "parameters": {
    "reactions": {
      "weather_change": "think",
      "seasonal_event": "celebrate",
      "time_of_day": "wave"
    }
  }
}
```

New LWE event types are added to `ADVENTURE_EVENTS` in `vocabulary.py` through a contract
amendment to ADR-092 (not a bump to `CONTRACT_VERSION` unless breaking).

---

## Compatibility checklist

When the LWE is designed, verify:

- [ ] LWE reads NPC placements through `GET children/<child>/regions/<id>/npcs/`; never queries
  the NPC Manager's database tables directly.
- [ ] LWE hook is registered only once at startup; `set_hook` raises if called twice.
- [ ] LWE schedule hints never carry quest slugs, reward references, or progression data.
- [ ] World events use only keys declared in `ADVENTURE_EVENTS` or added through ADR-092 amendment.
- [ ] LWE respects `ANCHORED_NPC_IDS`; anchored NPCs are not moved by schedule hints.
- [ ] The LWE is not a required dependency; `NoopLweScheduleHook` keeps the game fully playable
  without it.

---

## Status

**Interface Defined.** The compatibility contract is declared. Implementation is deferred until
the LWE project begins.

| Component | Status |
|---|---|
| Ownership boundary | Defined (this document) |
| `lwe_adapter.py` interface | Complete (this branch) |
| World event reaction mapping | Defined (this document) |
| Registration mechanism | Defined (this document) |
| LWE implementation | Pending (future project) |
