"""Decision D6 (owner, 2026-12-31): when a child's qualifying progress is permanently erased, the
island improvement selection built on it is removed and the site goes back to undeveloped.

What counts as "permanently erased" is an explicit event, never a guess from a read:

- the parent's bulk quest clear (`DELETE children/<id>/quests/`) calls
  `remove_unqualified_selections` in the same transaction (the hook is added by the quests code
  owner, LAI-12);
- child account deletion removes every island row by cascade;
- nothing else erases the quest or world-change layer. A cosmetic reset, a scoring-only reset
  (`DELETE .../scoring/`), an ordinary adventure replay and a withdrawn asset all leave qualifying
  progress in place, so they remove nothing.

Erased progress is never restored by reconciliation: a source that is earned again later is a new
completion, and the site then shows "ready", not the old choice. Reads never delete anything.
"""

from django.conf import settings
from django.db import transaction

from .models import ChildIslandSelection, IslandImprovementDefinition, Status


def _qualifies(child, slot_id: str, evaluate) -> bool:
    """True when some published rule for the slot still holds. Eligibility only: whether an asset
    can be shown today is a presentation matter and never decides this."""
    rules = IslandImprovementDefinition.objects.filter(
        slot_id=slot_id, status=Status.PUBLISHED
    ).values_list("eligibility", flat=True)
    return any(rule and evaluate(child, rule) for rule in rules)


def remove_unqualified_selections(child, evaluate=None) -> int:
    """Delete this child's selection rows whose slot no longer qualifies. Returns the count.

    Only this child's rows. A no-op when the feature flag is off. Call it inside the same
    transaction as the erasure so a failure rolls both back.
    """
    if not getattr(settings, "LAI_MY_ISLAND_ENABLED", False):
        return 0
    if evaluate is None:
        from .snapshot import default_evaluator

        evaluate = default_evaluator()
    removed = 0
    with transaction.atomic():
        for row in ChildIslandSelection.objects.select_for_update().filter(child=child):
            if not _qualifies(child, row.slot_id, evaluate):
                row.delete()
                removed += 1
    return removed
