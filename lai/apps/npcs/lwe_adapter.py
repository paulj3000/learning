"""Living World Engine compatibility hook (ADR-092, nbde.lwe.v0).

Before the Living World Engine is built, `NoopLweScheduleHook` is always returned.

When the LWE is built:
1. Implement the LWE hook class.
2. Call `set_hook(lwe_hook_instance)` from the LWE's `AppConfig.ready()`.

The NPC Manager calls `get_hook()` only when evaluating schedule hints and world event reactions.
If the hook is noop, NPC behavior runs from authored profiles only.

**Rules:**
- The LWE may read NPC placements but never writes NpcBehaviorProfile, NpcPlacement,
  NpcConversationState, or NpcRelease rows.
- The hook is advisory; hints are applied only when safe (no active conversation, valid target).
- Anchored NPCs (ANCHORED_NPC_IDS) are never moved by schedule hints.
- set_hook may be called at most once; a second call raises RuntimeError.
"""

from __future__ import annotations

from typing import Protocol, runtime_checkable


@runtime_checkable
class LweScheduleHook(Protocol):
    """Optional hook the Living World Engine registers to influence NPC behavior."""

    def get_npc_schedule(self, npc_id: str, world_time: object) -> dict | None:
        """
        Returns a schedule override for `npc_id` at `world_time`, or None for no override.

        Schema (all keys optional)::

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
        Called when a world event occurs.

        event_type must be a key in ADVENTURE_EVENTS (vocabulary.py); the NPC Manager maps it
        to a reaction animation if the NPC's behavior profile lists it under `reactions`.
        No progress, rewards, or conversation state is changed here.
        """
        ...


class NoopLweScheduleHook:
    """Default hook when LWE is not installed: no schedule overrides, no world events."""

    def get_npc_schedule(self, npc_id: str, world_time: object) -> dict | None:
        return None

    def on_world_event(self, event_type: str, payload: dict) -> None:
        pass


_hook: LweScheduleHook = NoopLweScheduleHook()
_hook_registered = False


def get_hook() -> LweScheduleHook:
    return _hook


def set_hook(hook: LweScheduleHook) -> None:
    global _hook, _hook_registered
    if _hook_registered:
        raise RuntimeError("LWE hook may be registered only once.")
    _hook = hook
    _hook_registered = True
