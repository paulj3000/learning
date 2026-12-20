"""The one place CAE reads inventory and quest state (CAE-04; contract section 8, N6).

Reads only: `inventory.services.owned_item_ids` and completed `quests.QuestProgress` rows.
CAE never grants anything; cosmetic rewards are granted by the existing reward paths. Nothing in
`scoring`, `progression`, `inventory` or `quests` imports this app (a test pins it).
"""

from __future__ import annotations

from apps.inventory.services import owned_item_ids
from apps.quests.models import QuestProgress, QuestStatus


class UnlockContext:
    """What one child has, read lazily once per request."""

    def __init__(self, child):
        self.child = child
        self._items: set[str] | None = None
        self._quests: set[str] | None = None

    def items(self) -> set[str]:
        if self._items is None:
            self._items = set(owned_item_ids(self.child))
        return self._items

    def quests(self) -> set[str]:
        if self._quests is None:
            self._quests = set(
                QuestProgress.objects.for_child(self.child)
                .filter(status=QuestStatus.COMPLETED)
                .values_list("quest__slug", flat=True)
            )
        return self._quests

    def is_unlocked(self, rule: dict) -> bool:
        kind = rule.get("type")
        if kind == "FREE":
            return True
        if kind == "ITEM":
            return rule.get("key") in self.items()
        if kind == "QUEST":
            return rule.get("key") in self.quests()
        return False
