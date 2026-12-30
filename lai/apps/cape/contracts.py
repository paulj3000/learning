"""CAPE public engine-registration contracts (ADR-096, CAPE-02).

Any Django app that owns authorable content registers itself here via
`register_engine()`. CAPE uses registrations to:

- enumerate all authorable content types in the workspace;
- delegate per-engine validation and dependency discovery;
- coordinate cross-engine publication batches.

DS9 engines (QPE, NBDE, LWE, OIE, LAE) are registered with their content
kinds.  `validation_hook` and `dependency_hook` are not yet wired — that
work is deferred until each engine's implementation task after the DS9
integration lands on main (ADR-091 to ADR-095).
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

# ---------------------------------------------------------------------------
# Registration data
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class EngineContentKind:
    """One authorable content kind within an engine."""

    kind_id: str
    display_name: str
    is_child_facing: bool = True


@dataclass
class EngineContentRegistration:
    """Everything CAPE needs to know about one engine's authorable content."""

    engine_id: str
    engine_name: str
    kinds: list[EngineContentKind] = field(default_factory=list)
    validation_hook: Callable[[Any, Any], list[str]] | None = None
    dependency_hook: Callable[[str, str, str], list[tuple[str, str, str]]] | None = None
    contract_version: str = "1.0"


# ---------------------------------------------------------------------------
# Registry
# ---------------------------------------------------------------------------

_ENGINE_REGISTRY: dict[str, EngineContentRegistration] = {}


def register_engine(reg: EngineContentRegistration) -> None:
    """Register an engine with CAPE.  Idempotent: re-registration replaces the old entry."""
    _ENGINE_REGISTRY[reg.engine_id] = reg


def get_registered_engines() -> list[EngineContentRegistration]:
    return list(_ENGINE_REGISTRY.values())


def get_engine(engine_id: str) -> EngineContentRegistration | None:
    return _ENGINE_REGISTRY.get(engine_id)


def all_kind_ids() -> set[str]:
    return {k.kind_id for reg in _ENGINE_REGISTRY.values() for k in reg.kinds}


# ---------------------------------------------------------------------------
# Built-in engine registrations (called from CapeConfig.ready)
# ---------------------------------------------------------------------------


def _register_builtin_engines() -> None:
    """Register LAI's built-in content engines."""

    register_engine(
        EngineContentRegistration(
            engine_id="catalog",
            engine_name="Content Catalog",
            kinds=[
                EngineContentKind("island", "Island (World)"),
                EngineContentKind("place", "Place (Location)"),
                EngineContentKind("adventure", "Adventure"),
                EngineContentKind("adventure-step", "Adventure Step"),
                EngineContentKind("quest", "Quest"),
                EngineContentKind("story", "Story"),
                EngineContentKind("npc", "NPC Definition"),
                EngineContentKind("item", "Item"),
                EngineContentKind("collectible-set", "Collectible Set"),
                EngineContentKind("reward-rule", "Reward Rule"),
                EngineContentKind("learning-objective", "Learning Objective"),
            ],
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="regions",
            engine_name="Regions / 3D Areas",
            kinds=[
                EngineContentKind("area-copy", "3D Area Copy"),
                EngineContentKind("area-puzzle", "3D Area Puzzle"),
                EngineContentKind("castle-event", "Castle Event"),
            ],
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="education",
            engine_name="Educational Mechanics",
            kinds=[
                EngineContentKind("challenge-spec", "Challenge Specification"),
            ],
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="question_studio",
            engine_name="Question Studio",
            kinds=[
                EngineContentKind("question", "Question"),
                EngineContentKind("question-pool", "Question Pool"),
            ],
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="assets",
            engine_name="Asset Library",
            kinds=[
                EngineContentKind("content-asset", "Content Asset", is_child_facing=False),
            ],
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="audio",
            engine_name="Sound Manager",
            kinds=[
                EngineContentKind("sound-cue", "Sound Cue", is_child_facing=False),
                EngineContentKind("sound-release", "Sound Release", is_child_facing=False),
            ],
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="npcs",
            engine_name="NPC Manager",
            kinds=[
                EngineContentKind("npc-persona", "NPC Persona"),
                EngineContentKind("npc-release", "NPC Release"),
            ],
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="scoring",
            engine_name="Scoring Engine",
            kinds=[
                EngineContentKind("scoring-policy", "Scoring Policy", is_child_facing=False),
            ],
        )
    )

    # --- DS9 engines (merged into integration/deep-space-nine, PR #561) ---
    # validation_hook / dependency_hook are deferred to per-engine implementation
    # tasks once the integration branch lands on main (ADR-091 to ADR-095 pending).

    register_engine(
        EngineContentRegistration(
            engine_id="qpe",
            engine_name="Quest and Progression Engine",
            kinds=[
                EngineContentKind("quest-template", "Quest Template"),
                EngineContentKind("quest-objective", "Quest Objective"),
            ],
            contract_version="1.0",
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="nbde",
            engine_name="NPC Behavior and Dialogue Engine",
            kinds=[
                EngineContentKind("npc-behavior-profile", "NPC Behavior Profile"),
                EngineContentKind("dialogue-graph", "Dialogue Graph"),
            ],
            contract_version="1.0",
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="lwe",
            engine_name="Living World Engine",
            kinds=[
                EngineContentKind("environment-profile", "Environment Profile"),
                EngineContentKind("weather-profile", "Weather Profile"),
                EngineContentKind("seasonal-profile", "Seasonal Profile"),
            ],
            contract_version="1.0",
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="oie",
            engine_name="Object Interaction Engine",
            kinds=[
                EngineContentKind("interactable-config", "Interactable Object Config"),
                EngineContentKind("interaction-type", "Interaction Type"),
            ],
            contract_version="1.0",
        )
    )

    register_engine(
        EngineContentRegistration(
            engine_id="lae",
            engine_name="Learning Analytics Engine",
            kinds=[
                EngineContentKind("analytics-mapping", "Educational Analytics Mapping"),
                EngineContentKind("skill-evidence-spec", "Skill Evidence Specification"),
            ],
            contract_version="1.0",
        )
    )

    # --- CAE, the seventh DS9 engine (ADR-097, docs/cae/CAE-CONTRACTS.md section 9) ---------------
    # Stable ids are "cae/<kind>/<key>". The records stay in `apps.characters`; CAPE owns the
    # publication workflow and nothing here edits a status.
    register_engine(
        EngineContentRegistration(
            engine_id="cae",
            engine_name="Character and Avatar Engine",
            kinds=[
                EngineContentKind("rig-version", "Rig Version", is_child_facing=False),
                EngineContentKind("appearance-definition", "Appearance Definition"),
                EngineContentKind("appearance-part", "Appearance Part"),
                EngineContentKind("outfit", "Outfit"),
            ],
            contract_version="cae.v0",
        )
    )
