"""Choosing and resetting an island look (MLI-05; contract sections 5 and 10).

One transaction per write. Eligibility is recomputed inside it from the child's own records (never
from a prior GET). Rows are locked in slot order so a reset and a choice cannot deadlock or
interleave. The island never writes `WorldChange`, and reset never touches earned records.
"""

from django.db import IntegrityError, transaction

from . import erasure_rule, slots, snapshot
from .models import (
    ChildIslandSelection,
    ChildIslandSettings,
    ChildIslandSettingsAudit,
    IslandImprovementDefinition,
    Status,
)

MESSAGES = {
    "bad_request": "Something was missing. Please try again.",
    "unknown_slot": "That place is not on the island.",
    "unknown_variant": "That look is not available.",
    "not_eligible": "That look is not ready yet.",
    "stale_revision": "The island changed. Here is how it looks now.",
    "child_change_not_allowed": "Ask a grown-up to turn this on.",
}


class Refused(Exception):
    def __init__(self, code: str, *, status: int):
        super().__init__(code)
        self.code = code
        self.status = status


def child_may_change(child) -> bool:
    row = ChildIslandSettings.objects.for_child(child).first()
    return bool(row and row.child_may_change)


def _offered(child, slot_id: str, variant_key: str, evaluate) -> IslandImprovementDefinition:
    """The published, eligible, exposable definition, else the same refusal for every miss."""
    if slot_id not in slots.SLOT_IDS:
        raise Refused("unknown_slot", status=400)
    definition = (
        IslandImprovementDefinition.objects.select_related("asset")
        .filter(slot_id=slot_id, variant_key=variant_key, status=Status.PUBLISHED)
        .first()
    )
    # A draft, retired, other-slot, nonexistent or unexposable variant: one answer.
    if definition is None or snapshot.exposed_option(definition) is None:
        raise Refused("unknown_variant", status=400)
    if not definition.eligibility or not evaluate(child, definition.eligibility):
        raise Refused("not_eligible", status=409)
    return definition


def choose(child, slot_id, variant_key, expected_revision, evaluate) -> None:
    try:
        _choose(child, slot_id, variant_key, expected_revision, evaluate)
    except Refused as refused:
        # D6 switch: when the slot is found ineligible, the old choice may or may not be kept.
        if refused.code == "not_eligible" and not erasure_rule.selection_survives_source_erasure(
            child, slot_id
        ):
            ChildIslandSelection.objects.filter(child=child, slot_id=slot_id).delete()
        raise


def _choose(child, slot_id, variant_key, expected_revision, evaluate) -> None:
    if not isinstance(variant_key, str) or not isinstance(expected_revision, int):
        raise Refused("bad_request", status=400)
    if isinstance(expected_revision, bool) or expected_revision < 0:
        raise Refused("bad_request", status=400)
    with transaction.atomic():
        definition = _offered(child, slot_id, variant_key, evaluate)  # eligibility first
        row = (
            ChildIslandSelection.objects.select_for_update()
            .filter(child=child, slot_id=slot_id)
            .first()
        )
        if row is None:
            if expected_revision != 0:
                raise Refused("stale_revision", status=409)
            try:
                with transaction.atomic():
                    ChildIslandSelection.objects.create(
                        child=child,
                        slot_id=slot_id,
                        variant_key=definition.variant_key,
                        revision=1,
                    )
                return
            except IntegrityError:  # a concurrent first write won; treat it as the stored row
                row = (
                    ChildIslandSelection.objects.select_for_update()
                    .filter(child=child, slot_id=slot_id)
                    .first()
                )
        if row.variant_key == definition.variant_key:
            return  # a retry of a change that already happened: no-op, revision unchanged
        if row.revision != expected_revision:
            raise Refused("stale_revision", status=409)
        row.variant_key = definition.variant_key
        row.revision += 1
        row.save()


def reset(child) -> None:
    """Every built slot goes back to its default look. Rows stay (the slot stays built); a slot
    already at default is left alone, so the revision moves only for a real change."""
    with transaction.atomic():
        defaults = {
            d.slot_id: d.variant_key
            for d in IslandImprovementDefinition.objects.filter(
                is_default=True, status=Status.PUBLISHED
            )
        }
        rows = (
            ChildIslandSelection.objects.select_for_update().filter(child=child).order_by("slot_id")
        )
        for row in rows:
            target = defaults.get(row.slot_id)
            if target and row.variant_key != target:
                row.variant_key = target
                row.revision += 1
                row.save()


def set_child_may_change(child, value: bool) -> bool:
    with transaction.atomic():
        settings_row, _ = ChildIslandSettings.objects.select_for_update().get_or_create(child=child)
        if settings_row.child_may_change != value:
            ChildIslandSettingsAudit.objects.create(
                child=child,
                actor=ChildIslandSettingsAudit.ACTOR_PARENT,
                old_value=settings_row.child_may_change,
                new_value=value,
            )
            settings_row.child_may_change = value
            settings_row.save()
    return value
