"""QPE realm integration: centralized prerequisite registry (QPE-09, ADR-091).

Each realm registers its quest prerequisites here so QuestProgressionEngine can evaluate
availability without importing realm-specific seed modules. The migration layer: realm seeds
define content; QPE evaluates progression.

Usage — in a realm's seed or apps.py ready() handler::

    from apps.quests.realm_integration import RealmQuestRegistry, QuestPrerequisiteSpec

    RealmQuestRegistry.register(QuestPrerequisiteSpec(
        quest_slug="np-q02-toy-workshop",
        required_quest_slugs=["np-q01-welcome"],
        required_world_change_keys=[],
        min_age_band=None,
    ))

The registry is in-process only. It is populated at Django startup and never persisted.
"""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class QuestPrerequisiteSpec:
    """Machine-readable prerequisite specification for one quest."""

    quest_slug: str
    required_quest_slugs: list[str] = field(default_factory=list)
    required_world_change_keys: list[str] = field(default_factory=list)
    min_age_band: str | None = None


@dataclass(frozen=True)
class CrossRealmQuestChain:
    """An ordered sequence of quests that span one or more realms."""

    chain_id: str
    realm_id: str
    quest_slugs: list[str]
    description: str = ""


class RealmQuestRegistry:
    """Central in-process registry of quest prerequisites from all realms.

    Thread-safe for reads. Writes happen only at startup (Django `ready()`).
    """

    _prerequisites: dict[str, QuestPrerequisiteSpec] = {}
    _chains: dict[str, CrossRealmQuestChain] = {}

    @classmethod
    def register(cls, spec: QuestPrerequisiteSpec) -> None:
        """Register (or replace) the prerequisites for one quest slug."""
        cls._prerequisites[spec.quest_slug] = spec

    @classmethod
    def register_chain(cls, chain: CrossRealmQuestChain) -> None:
        cls._chains[chain.chain_id] = chain

    @classmethod
    def get_prerequisites(cls, quest_slug: str) -> QuestPrerequisiteSpec | None:
        return cls._prerequisites.get(quest_slug)

    @classmethod
    def get_all(cls) -> list[QuestPrerequisiteSpec]:
        return list(cls._prerequisites.values())

    @classmethod
    def get_chain(cls, chain_id: str) -> CrossRealmQuestChain | None:
        return cls._chains.get(chain_id)

    @classmethod
    def get_all_chains(cls) -> list[CrossRealmQuestChain]:
        return list(cls._chains.values())

    @classmethod
    def _reset(cls) -> None:
        """Test-only: clear all registered specs."""
        cls._prerequisites = {}
        cls._chains = {}


# ---------------------------------------------------------------------------
# Known realm registrations
# ---------------------------------------------------------------------------
# These are authoritative for the realms that are seed-defined. Each realm's
# seed owns its quest chain logic; we mirror the prerequisites here so QPE can
# evaluate them without importing seed code at runtime.


def _register_known_realms() -> None:
    """Register prerequisites for all known realm quests.

    Called once from apps/quests/apps.py ready(). Do not call directly.
    """

    # --- Treasure Rush / Pirate Builder Bay --------------------------------
    # Legacy quest, still tracked for data preservation.
    RealmQuestRegistry.register(
        QuestPrerequisiteSpec(
            quest_slug="treasure-rush-cove",
            required_quest_slugs=[],
            required_world_change_keys=[],
        )
    )
    # Upgraded quest (pips-missing-treasure replaces treasure-rush-cove).
    RealmQuestRegistry.register(
        QuestPrerequisiteSpec(
            quest_slug="pips-missing-treasure",
            required_quest_slugs=[],
            required_world_change_keys=[],
        )
    )

    # --- Pirates Leap -------------------------------------------------------
    RealmQuestRegistry.register(
        QuestPrerequisiteSpec(
            quest_slug="pirates-leap",
            required_quest_slugs=[],
            required_world_change_keys=[],
        )
    )

    # --- Firepeak (volcano) -------------------------------------------------
    RealmQuestRegistry.register(
        QuestPrerequisiteSpec(
            quest_slug="the-volcano-awakens",
            required_quest_slugs=[],
            required_world_change_keys=[],
        )
    )

    # --- Firepeak Heart ------------------------------------------------------
    # Requires completing the volcano quest first (world change confirms the
    # volcano is calmed: the heart becomes accessible).
    RealmQuestRegistry.register(
        QuestPrerequisiteSpec(
            quest_slug="the-heart-of-firepeak",
            required_quest_slugs=["the-volcano-awakens"],
            required_world_change_keys=[],
        )
    )

    # --- North Pole (9-quest chain) -----------------------------------------
    # np-q01 is the entry quest; each subsequent quest requires the previous.
    _NP = [
        "np-q01-welcome",
        "np-q02-toy-workshop",
        "np-q03-candy-cane-forest",
        "np-q04-frozen-lake",
        "np-q05-missing-reindeer",
        "np-q06-gingerbread-mystery",
        "np-q07-snowflake-mountain",
        "np-q08-restore-the-star",
        "np-q09-christmas-eve",
    ]
    RealmQuestRegistry.register(
        QuestPrerequisiteSpec(
            quest_slug=_NP[0],
            required_quest_slugs=[],
            required_world_change_keys=[],
        )
    )
    for i in range(1, len(_NP)):
        RealmQuestRegistry.register(
            QuestPrerequisiteSpec(
                quest_slug=_NP[i],
                required_quest_slugs=[_NP[i - 1]],
                required_world_change_keys=[],
            )
        )

    # Register the North Pole chain
    RealmQuestRegistry.register_chain(
        CrossRealmQuestChain(
            chain_id="north-pole-main",
            realm_id="north-pole",
            quest_slugs=list(_NP),
            description="Nine-quest North Pole adventure chain",
        )
    )

    # --- Firepeak chain -----------------------------------------------------
    RealmQuestRegistry.register_chain(
        CrossRealmQuestChain(
            chain_id="firepeak-main",
            realm_id="firepeak",
            quest_slugs=["the-volcano-awakens", "the-heart-of-firepeak"],
            description="Firepeak two-quest chain (volcano then heart)",
        )
    )

    # --- Future realms (not yet seeded) ------------------------------------
    # Creature Care Cove, Clockwork Harbor, Dragon's Sanctuary, Explorer Cove:
    # registered with empty prerequisites; real prerequisites added when their
    # seeds are created. This allows QPE to report them as AVAILABLE from day one
    # rather than raising KeyError.
    for _future_slug in (
        "creature-care-cove-main",
        "clockwork-harbor-main",
        "dragons-sanctuary-main",
        "explorer-cove-main",
    ):
        RealmQuestRegistry.register(
            QuestPrerequisiteSpec(
                quest_slug=_future_slug,
                required_quest_slugs=[],
                required_world_change_keys=[],
            )
        )
