"""Next-generation engine integration stubs (ADR-092, nbde.nge.v0).

Four next-generation engines (ALE, WSE, EML, DAD; ADR-086 to ADR-089) are being developed in
parallel. Each stub returns a safe default so NPC behavior is unchanged until the real engine
merges.

When an engine merges:
1. Implement `_<Engine>ServiceAdapter` using the engine's public contracts.
2. Call `set_<engine>_adapter(adapter)` from the engine's `AppConfig.ready()`.
3. Update the relevant NPC Manager service to call `get_<engine>_adapter()`.

None of these adapters is a required dependency. Missing adapters never raise exceptions.
"""

from __future__ import annotations

from typing import Protocol, runtime_checkable

# ---------------------------------------------------------------------------
# ALE — Adaptive Learning Engine (ADR-086)
# ---------------------------------------------------------------------------


@runtime_checkable
class AleAdapter(Protocol):
    """Read skill-level context from the Adaptive Learning Engine."""

    def get_skill_context(self, child, age_band: str) -> dict:
        """
        Returns current skill context for `child` at `age_band`.

        Safe default: ``{"skill_level": None}`` (use age_band as proxy).
        """
        ...


class _StubAleAdapter:
    def get_skill_context(self, child, age_band: str) -> dict:
        return {"skill_level": None}


# ---------------------------------------------------------------------------
# WSE — World State and Checkpoint Engine (ADR-087)
# ---------------------------------------------------------------------------


@runtime_checkable
class WseAdapter(Protocol):
    """Read world-change context from the World State and Checkpoint Engine."""

    def get_world_changes(self, child, place: str) -> dict | None:
        """
        Returns world changes for `child` at `place`, or None to fall back to
        ``conditions.context_for`` reading ``progression.WorldChange`` directly.
        """
        ...


class _StubWseAdapter:
    def get_world_changes(self, child, place: str) -> dict | None:
        return None  # falls back to existing conditions.context_for path


# ---------------------------------------------------------------------------
# EML — Educational Mechanics Library (ADR-088)
# ---------------------------------------------------------------------------


@runtime_checkable
class EmlAdapter(Protocol):
    """Read active mechanic context from the Educational Mechanics Library."""

    def get_active_mechanic(self, child, region_id: str) -> dict:
        """
        Returns the active mechanic for `child` in `region_id`.

        Safe default: ``{"mechanic_type": None}`` (no mechanic-specific dialogue).
        """
        ...


class _StubEmlAdapter:
    def get_active_mechanic(self, child, region_id: str) -> dict:
        return {"mechanic_type": None}


# ---------------------------------------------------------------------------
# DAD — Dynamic Adventure Director (ADR-089)
# ---------------------------------------------------------------------------


@runtime_checkable
class DadAdapter(Protocol):
    """Read eligible adventure recommendations from the Dynamic Adventure Director."""

    def get_eligible_adventures(self, child) -> dict:
        """
        Returns adventure recommendations for `child`.

        Safe default: ``{"eligible_adventures": []}`` (no recommendations available).
        """
        ...


class _StubDadAdapter:
    def get_eligible_adventures(self, child) -> dict:
        return {"eligible_adventures": []}


# ---------------------------------------------------------------------------
# Adapter registry
# ---------------------------------------------------------------------------

_ale: AleAdapter = _StubAleAdapter()
_wse: WseAdapter = _StubWseAdapter()
_eml: EmlAdapter = _StubEmlAdapter()
_dad: DadAdapter = _StubDadAdapter()


def get_ale_adapter() -> AleAdapter:
    return _ale


def get_wse_adapter() -> WseAdapter:
    return _wse


def get_eml_adapter() -> EmlAdapter:
    return _eml


def get_dad_adapter() -> DadAdapter:
    return _dad


def set_ale_adapter(adapter: AleAdapter) -> None:
    global _ale
    _ale = adapter


def set_wse_adapter(adapter: WseAdapter) -> None:
    global _wse
    _wse = adapter


def set_eml_adapter(adapter: EmlAdapter) -> None:
    global _eml
    _eml = adapter


def set_dad_adapter(adapter: DadAdapter) -> None:
    global _dad
    _dad = adapter
