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

import logging

from django.db import transaction

from .models import ChildIslandSelection, IslandImprovementDefinition, Status
from .validation import rule_problems

logger = logging.getLogger("lai.personal_island")


class IslandConfigurationError(Exception):
    """A slot's eligibility rule is missing or malformed, so a selection cannot be judged.

    Raised inside an erasure so the whole transaction rolls back: nothing is deleted on a
    judgment that cannot be made. The message names the slot only, never a child.
    """

    def __init__(self, slot_id: str):
        super().__init__(f"island slot {slot_id!r} has a missing or malformed eligibility rule")
        self.slot_id = slot_id


def _qualifies(child, slot_id: str, evaluate) -> bool:
    """True when some non-draft rule for the slot still holds (published or retired alike).

    Eligibility only: whether an asset can be shown today is presentation and never decides this.
    A slot with no non-draft definition, an empty rule or a malformed rule cannot be judged and
    raises `IslandConfigurationError`; it is never treated as "not qualified".
    """
    rules = list(
        IslandImprovementDefinition.objects.exclude(status=Status.DRAFT)
        .filter(slot_id=slot_id)
        .values_list("eligibility", flat=True)
    )
    if not rules or any(not rule or rule_problems(rule) for rule in rules):
        logger.error("island erasure: unjudgeable eligibility rule for slot %s", slot_id)
        raise IslandConfigurationError(slot_id)
    return any(evaluate(child, rule) for rule in rules)


def remove_unqualified_selections(child, evaluate=None) -> int:
    """Delete this child's selection rows whose slot no longer qualifies. Returns the count.

    Only this child's rows. This privacy deletion is NOT gated by the feature flag (turning the
    flag off, clearing, then on again must not resurrect an old choice); with no rows it is a
    cheap no-op. Retiring variants never mass-deletes (retired rules still judge). A missing or
    malformed rule never deletes: it raises `IslandConfigurationError` and the surrounding
    transaction rolls back (nothing deleted, nothing half-erased). Call it inside the same
    transaction as the erasure and let the exception propagate.
    """
    if evaluate is None:
        from .snapshot import default_evaluator

        evaluate = default_evaluator()
    removed = 0
    with transaction.atomic():
        for row in (
            ChildIslandSelection.objects.select_for_update().filter(child=child).order_by("slot_id")
        ):
            if not _qualifies(child, row.slot_id, evaluate):
                row.delete()
                removed += 1
    return removed


def unjudgeable_slots() -> list[str]:
    """Slot ids with a non-draft definition whose rule is empty or malformed (read only).

    A parent's quest clear fails closed for a child with a selection in such a slot, so staff
    should find these before a parent does: `manage.py check_island_rules` reports them. A slot
    that is definition-only by design (no selection can exist) shows up too; that is expected for
    the slots without a rule yet.
    """
    bad: set[str] = set()
    for slot_id, rule in (
        IslandImprovementDefinition.objects.exclude(status=Status.DRAFT)
        .values_list("slot_id", "eligibility")
        .order_by("slot_id")
    ):
        if not rule or rule_problems(rule):
            bad.add(slot_id)
    return sorted(bad)
