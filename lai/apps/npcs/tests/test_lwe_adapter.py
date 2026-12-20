"""Tests for the Living World Engine compatibility hook (ADR-092, nbde.lwe.v0)."""

import pytest

from apps.npcs import lwe_adapter
from apps.npcs.lwe_adapter import (
    LweScheduleHook,
    NoopLweScheduleHook,
    get_hook,
)

# ---------------------------------------------------------------------------
# Protocol conformance
# ---------------------------------------------------------------------------


def test_noop_hook_conforms_to_protocol():
    hook = NoopLweScheduleHook()
    assert isinstance(hook, LweScheduleHook)


# ---------------------------------------------------------------------------
# Noop hook behavior
# ---------------------------------------------------------------------------


class TestNoopHook:
    def setup_method(self):
        self.hook = NoopLweScheduleHook()

    def test_get_schedule_returns_none(self):
        result = self.hook.get_npc_schedule("pirate-pip", object())
        assert result is None

    def test_on_world_event_does_nothing(self):
        self.hook.on_world_event("weather_change", {"intensity": "light"})


# ---------------------------------------------------------------------------
# Default hook
# ---------------------------------------------------------------------------


def test_default_hook_is_noop():
    hook = get_hook()
    assert isinstance(hook, NoopLweScheduleHook)


# ---------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------


def test_set_hook_registers_custom_hook():
    class FakeHook:
        def get_npc_schedule(self, npc_id, world_time):
            return {"available": False}

        def on_world_event(self, event_type, payload):
            pass

    # Reset for test isolation
    original = lwe_adapter._hook
    original_flag = lwe_adapter._hook_registered
    try:
        lwe_adapter._hook = NoopLweScheduleHook()
        lwe_adapter._hook_registered = False
        lwe_adapter.set_hook(FakeHook())
        assert isinstance(lwe_adapter.get_hook(), FakeHook)
    finally:
        lwe_adapter._hook = original
        lwe_adapter._hook_registered = original_flag


def test_set_hook_twice_raises():
    class FakeHook:
        def get_npc_schedule(self, npc_id, world_time):
            return None

        def on_world_event(self, event_type, payload):
            pass

    original = lwe_adapter._hook
    original_flag = lwe_adapter._hook_registered
    try:
        lwe_adapter._hook = NoopLweScheduleHook()
        lwe_adapter._hook_registered = False
        lwe_adapter.set_hook(FakeHook())
        with pytest.raises(RuntimeError):
            lwe_adapter.set_hook(FakeHook())
    finally:
        lwe_adapter._hook = original
        lwe_adapter._hook_registered = original_flag


# ---------------------------------------------------------------------------
# Schedule hint safety rules
# ---------------------------------------------------------------------------


def test_noop_schedule_does_not_affect_npc():
    """With the noop hook, no NPC receives schedule overrides."""
    hook = get_hook()
    result = hook.get_npc_schedule("keeper-quill", None)
    assert result is None
