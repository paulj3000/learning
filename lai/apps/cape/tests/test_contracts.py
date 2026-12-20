"""Tests for CAPE engine contracts (CAPE-02)."""

import pytest

from apps.cape.contracts import (
    _ENGINE_REGISTRY,
    EngineContentKind,
    EngineContentRegistration,
    all_kind_ids,
    get_engine,
    get_registered_engines,
    register_engine,
)


@pytest.fixture(autouse=True)
def reset_registry():
    """Restore registry state around each test."""
    original = dict(_ENGINE_REGISTRY)
    yield
    _ENGINE_REGISTRY.clear()
    _ENGINE_REGISTRY.update(original)


def test_register_engine_stores_registration():
    reg = EngineContentRegistration(
        engine_id="test_engine",
        engine_name="Test Engine",
        kinds=[EngineContentKind("test-kind", "Test Kind")],
    )
    register_engine(reg)
    assert get_engine("test_engine") is reg


def test_get_registered_engines_returns_all():
    reg1 = EngineContentRegistration(engine_id="e1", engine_name="E1")
    reg2 = EngineContentRegistration(engine_id="e2", engine_name="E2")
    register_engine(reg1)
    register_engine(reg2)
    ids = {r.engine_id for r in get_registered_engines()}
    assert "e1" in ids
    assert "e2" in ids


def test_register_engine_overwrites_duplicate():
    reg1 = EngineContentRegistration(engine_id="dup", engine_name="First")
    reg2 = EngineContentRegistration(engine_id="dup", engine_name="Second")
    register_engine(reg1)
    register_engine(reg2)
    assert get_engine("dup").engine_name == "Second"


def test_get_engine_returns_none_for_unknown():
    assert get_engine("nonexistent_xyz") is None


def test_all_kind_ids_returns_set():
    reg = EngineContentRegistration(
        engine_id="kinds_test",
        engine_name="Kinds Test",
        kinds=[
            EngineContentKind("alpha", "Alpha"),
            EngineContentKind("beta", "Beta"),
        ],
    )
    register_engine(reg)
    ids = all_kind_ids()
    assert "alpha" in ids
    assert "beta" in ids


def test_builtin_engines_registered_at_import():
    ids = {r.engine_id for r in get_registered_engines()}
    assert "catalog" in ids
    assert "regions" in ids
    assert "education" in ids
    assert "question_studio" in ids
    assert "assets" in ids


def test_dsn_engine_stubs_registered():
    ids = {r.engine_id for r in get_registered_engines()}
    assert "qpe" in ids
    assert "nbde" in ids
    assert "lwe" in ids
    assert "oie" in ids
    assert "lae" in ids


def test_ds9_engines_have_stable_contract_version():
    """DS9 engines are merged (integration/deep-space-nine, PR #561); stubs are retired."""
    for eid in ("qpe", "nbde", "lwe", "oie", "lae"):
        reg = get_engine(eid)
        assert reg is not None, f"DS9 engine {eid} not registered"
        assert "pending" not in reg.contract_version.lower(), (
            f"DS9 engine {eid} still has a stub contract_version: {reg.contract_version!r}"
        )
        assert reg.contract_version, f"DS9 engine {eid} has empty contract_version"


def test_cae_registers_its_four_kinds_with_a_contract_version():
    reg = get_engine("cae")
    assert reg is not None and reg.contract_version == "cae.v0"
    kinds = {k.kind_id: k.is_child_facing for k in reg.kinds}
    assert kinds == {
        "rig-version": False,
        "appearance-definition": True,
        "appearance-part": True,
        "outfit": True,
    }
