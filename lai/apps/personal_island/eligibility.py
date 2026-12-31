"""MLI-04: island eligibility, a pure read of server state (CONTRACTS.md sections 3 and 8).

`evaluate(child, eligibility)` answers one question: has this child earned the improvement? It
reads two existing records and writes nothing, stores nothing and keeps no copy of the source:

- `{"kind": "world_change", "locationSlug", "changeKey"}`: the exact (location, key) pair is
  among the child's recorded world changes (`progression.services.world_change_pairs`). The same
  key at another location does not count. A client cannot record a protected key, so this pair is
  server-written (`progression.client_changes`, `protected_changes`).
- `{"kind": "quest_completed", "questSlug"}`: the child's `QuestProgress` for that quest is
  COMPLETED.

Every condition must hold. The list is the stored rule, so no id or key is repeated here
(`seed.COVE_ELIGIBILITY` is the one copy). It fails closed: an empty list (a definition-only
slot), an unknown kind, a malformed condition or a missing field is "not eligible" and never
raises, so a bad rule cannot take a snapshot down. Eligibility is read each time (decision D9):
a child who finished the quest earlier qualifies without any backfill, and a replay changes
nothing because both records are unique per child.

There is no age-band check here. A child can only hold a COMPLETED quest row if the server let
them start the quest (`quests.services` refuses a child outside the quest's age bands), and this
function does not look at the child's age band again, so a child who later moves band keeps what
they earned. Both reads are scoped to the child; a rule with only one condition must not be
satisfied by a sibling's or another family's records (tested).
"""

from apps.progression.services import world_change_pairs
from apps.quests.models import QuestProgress, QuestStatus


def _text(value) -> str | None:
    return value if isinstance(value, str) and value else None


def evaluate(child, eligibility) -> bool:
    """True only when `eligibility` is a non-empty list and every condition is met for `child`."""
    if not isinstance(eligibility, list) or not eligibility:
        return False
    pairs: set[tuple[str, str]] | None = None
    for condition in eligibility:
        if not isinstance(condition, dict):
            return False
        kind = condition.get("kind")
        if kind == "world_change":
            location, key = _text(condition.get("locationSlug")), _text(condition.get("changeKey"))
            if location is None or key is None:
                return False
            if pairs is None:
                pairs = world_change_pairs(child)
            if (location, key) not in pairs:
                return False
        elif kind == "quest_completed":
            quest = _text(condition.get("questSlug"))
            if quest is None:
                return False
            done = (
                QuestProgress.objects.for_child(child)
                .filter(quest__slug=quest, status=QuestStatus.COMPLETED)
                .exists()
            )
            if not done:
                return False
        else:
            return False
    return True
