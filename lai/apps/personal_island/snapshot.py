"""The versioned island snapshot (MLI-03; contract sections 4 and 10).

Everything here is derived on read from published definitions, the child's own selection rows and
an injected eligibility evaluator (MLI-04). Nothing about the source is stored, and nothing a
parent or the scoring system holds reaches the output: the field list below is explicit.
"""

import json
from collections.abc import Callable

from . import eligibility, erasure_rule, slots
from .models import ChildIslandSelection, IslandImprovementDefinition, IslandTemplate, Status

SCHEMA_VERSION = 1

#: evaluate(child, eligibility_list) -> bool. Must be read-only and fail closed. MLI-04 supplies
#: the real one; until then nothing is eligible.
Evaluator = Callable[[object, list], bool]


def never_eligible(child, eligibility) -> bool:
    return False


def default_evaluator() -> Evaluator:
    """The evaluator the views use: MLI-04's read-only rule check, answered once per rule.

    One is made per request, so nothing is carried between requests. A slot's variants hold the
    same stored rule, so the source records are read once per slot, not once per variant.
    """
    answers: dict[tuple[object, str], bool] = {}

    def evaluate(child, rules) -> bool:
        key = (getattr(child, "pk", None), json.dumps(rules, sort_keys=True, default=str))
        if key not in answers:
            answers[key] = eligibility.evaluate(child, rules)
        return answers[key]

    return evaluate


class IslandUnavailable(Exception):
    """No published template: the feature has not been seeded (answered as a 404)."""


def _asset_ref(definition: IslandImprovementDefinition) -> dict | None:
    if definition.asset_id is not None:
        # The licence gate ran at publish time; re-check at read time that a published version
        # still serves, else the option is left out and the slot falls back (contract section 11).
        version = definition.asset.default_version
        if version is None or version.status != "PUBLISHED":
            return None
        return {"kind": "asset", "assetId": definition.asset.asset_id}
    if definition.pending_reason == slots.PENDING_D5:
        return {"kind": "pending", "pendingReason": slots.PENDING_D5}
    return None  # a placeholder that is not exposable: the option is left out


def exposed_option(definition: IslandImprovementDefinition) -> dict | None:
    """The option a child can be shown for this definition, or None (not exposable)."""
    return _option(definition)


def _option(definition: IslandImprovementDefinition) -> dict | None:
    ref = _asset_ref(definition)
    if ref is None:
        return None
    return {
        "variantKey": definition.variant_key,
        "definitionId": definition.definition_id,
        "assetRef": ref,
        "isDefault": definition.is_default,
    }


def _resolve_chosen(published: dict[str, IslandImprovementDefinition], slot_id, variant_key):
    """The published definition a stored choice now means: itself, its fallback, or the default."""
    if variant_key in published:
        return published[variant_key]
    retired = IslandImprovementDefinition.objects.filter(
        slot_id=slot_id, variant_key=variant_key
    ).first()
    if retired is not None and retired.retirement_fallback in published:
        return published[retired.retirement_fallback]
    return next((d for d in published.values() if d.is_default), None)


def _slot(child, slot_id, evaluate: Evaluator, selections: dict[str, ChildIslandSelection]):
    published = {
        d.variant_key: d
        for d in IslandImprovementDefinition.objects.filter(
            slot_id=slot_id, status=Status.PUBLISHED
        ).select_related("asset")
    }
    # A definition with no rule is definition-only: never eligible, evaluator not called.
    eligible = [d for d in published.values() if d.eligibility and evaluate(child, d.eligibility)]
    options = [o for o in map(_option, eligible) if o is not None]
    undeveloped = {
        "slotId": slot_id,
        "state": "undeveloped",
        "chosen": None,
        "options": [],
        "revision": 0,
    }
    if not options:
        row = selections.get(slot_id)
        if row is not None and not erasure_rule.selection_survives_source_erasure(child, slot_id):
            row.delete()  # D6 switch: an ineligible slot's old choice is not kept
        return undeveloped
    exposed = {o["variantKey"] for o in options}
    row = selections.get(slot_id)
    if row is None:
        return {**undeveloped, "state": "ready", "options": options}
    chosen = _resolve_chosen(
        {k: d for k, d in published.items() if k in exposed}, slot_id, row.variant_key
    )
    chosen_option = _option(chosen) if chosen is not None else None
    return {
        "slotId": slot_id,
        "state": "built" if chosen_option else "ready",
        "chosen": chosen_option,
        "options": options,
        "revision": row.revision,
    }


def build_snapshot(child, evaluate: Evaluator = never_eligible) -> dict:
    template = (
        IslandTemplate.objects.filter(template_id=slots.TEMPLATE_ID, status=Status.PUBLISHED)
        .order_by("-template_version")
        .first()
    )
    if template is None:
        raise IslandUnavailable
    selections = {s.slot_id: s for s in ChildIslandSelection.objects.for_child(child)}
    return {
        "schemaVersion": SCHEMA_VERSION,
        "template": {
            "templateId": template.template_id,
            "templateVersion": template.template_version,
            "sceneRegionId": template.scene_region_id,
            "spawnId": template.spawn_id,
            "exitId": template.exit_id,
        },
        "slots": [_slot(child, slot_id, evaluate, selections) for slot_id in slots.SLOT_IDS],
    }
