"""Tests for the next-generation engine integration stubs (ADR-092, nbde.nge.v0)."""

from apps.npcs.nge_adapters import (
    AleAdapter,
    DadAdapter,
    EmlAdapter,
    WseAdapter,
    _StubAleAdapter,
    _StubDadAdapter,
    _StubEmlAdapter,
    _StubWseAdapter,
    get_ale_adapter,
    get_dad_adapter,
    get_eml_adapter,
    get_wse_adapter,
)

# ---------------------------------------------------------------------------
# Protocol conformance
# ---------------------------------------------------------------------------


def test_stub_ale_conforms_to_protocol():
    assert isinstance(_StubAleAdapter(), AleAdapter)


def test_stub_wse_conforms_to_protocol():
    assert isinstance(_StubWseAdapter(), WseAdapter)


def test_stub_eml_conforms_to_protocol():
    assert isinstance(_StubEmlAdapter(), EmlAdapter)


def test_stub_dad_conforms_to_protocol():
    assert isinstance(_StubDadAdapter(), DadAdapter)


# ---------------------------------------------------------------------------
# Safe defaults — NPC behavior unchanged by missing engines
# ---------------------------------------------------------------------------


def test_ale_stub_returns_null_skill_level():
    result = _StubAleAdapter().get_skill_context(None, "EXPLORER")
    assert result == {"skill_level": None}


def test_wse_stub_returns_none_falls_back():
    result = _StubWseAdapter().get_world_changes(None, "treasure-cove")
    assert result is None


def test_eml_stub_returns_null_mechanic():
    result = _StubEmlAdapter().get_active_mechanic(None, "some-region")
    assert result == {"mechanic_type": None}


def test_dad_stub_returns_empty_adventures():
    result = _StubDadAdapter().get_eligible_adventures(None)
    assert result == {"eligible_adventures": []}


# ---------------------------------------------------------------------------
# Registry accessors return stubs by default
# ---------------------------------------------------------------------------


def test_get_ale_adapter_returns_stub():
    assert isinstance(get_ale_adapter(), _StubAleAdapter)


def test_get_wse_adapter_returns_stub():
    assert isinstance(get_wse_adapter(), _StubWseAdapter)


def test_get_eml_adapter_returns_stub():
    assert isinstance(get_eml_adapter(), _StubEmlAdapter)


def test_get_dad_adapter_returns_stub():
    assert isinstance(get_dad_adapter(), _StubDadAdapter)
