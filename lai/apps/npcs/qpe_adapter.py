"""QPE integration adapter for NPC quest-offer actions (ADR-092, nbde.qpe.v0).

Before the Quest and Progression Engine (ADR-091) merges, `_CatalogQpeAdapter` checks
`catalog.Quest` directly — identical behavior to the previous `state._offer` function.

When QPE merges:
1. Implement `_QpeServiceAdapter` using QPE's `QuestService`.
2. Call `set_adapter(qpe_service_adapter)` from QPE's `AppConfig.ready()`.
3. Update `state._offer` (or its successor) to use `get_adapter().offer_quest(...)`.
"""

from __future__ import annotations

from typing import Protocol, runtime_checkable


@runtime_checkable
class QpeAdapter(Protocol):
    """Interface the NPC Manager uses to interact with the Quest and Progression Engine."""

    def is_quest_eligible(self, child, quest_slug: str, age_band: str) -> bool:
        """True when the child may be offered this quest (not locked, eligible for band)."""
        ...

    def offer_quest(self, child, quest_slug: str) -> str | None:
        """
        Present the quest to the child.

        Returns the quest slug when the quest is eligible for the child's band; None otherwise.
        Does not grant rewards or mark the quest complete — QPE owns that.
        """
        ...


class _CatalogQpeAdapter:
    """Fallback adapter that checks catalog.Quest directly (pre-QPE behavior)."""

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


_adapter: QpeAdapter = _CatalogQpeAdapter()


def get_adapter() -> QpeAdapter:
    return _adapter


def set_adapter(adapter: QpeAdapter) -> None:
    global _adapter
    _adapter = adapter
