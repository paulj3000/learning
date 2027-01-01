"""The Phase 1 island content, written once (MLI-02; contract sections 2, 3 and 8).

The Treasure Cove pair lives here and nowhere else: MLI-04 evaluates what the definition holds and
MLI-07's tests read the definition. The lighthouse variants use the pending D5 reference (no asset,
no stand-in model); the other four slots are definition-only (no rule, always undeveloped).
"""

from django.db import transaction

from . import slots
from .models import IslandImprovementDefinition, IslandTemplate, Status
from .validation import publish_definition, publish_template

COVE_ELIGIBILITY = [
    {
        "kind": "world_change",
        "locationSlug": "pirate-builder-bay",
        "changeKey": "TREASURE_COVE_QUEST_COMPLETE",
    },
    {"kind": "quest_completed", "questSlug": "pips-missing-treasure"},
]

#: (slot, variant keys); the first is the default. Lighthouse has three, the others one.
VARIANTS = {
    "lighthouse": (slots.DEFAULT_VARIANT, "variant-a", "variant-b"),
    "library": (slots.DEFAULT_VARIANT,),
    "botanical-garden": (slots.DEFAULT_VARIANT,),
    "invention-workshop": (slots.DEFAULT_VARIANT,),
    "museum": (slots.DEFAULT_VARIANT,),
}


@transaction.atomic
def seed_island() -> dict[str, int]:
    """Create any missing row and publish it. Existing rows are never edited (idempotent)."""
    created = 0
    for slot, variants in VARIANTS.items():
        for index, variant in enumerate(variants):
            lighthouse = slot == "lighthouse"
            definition, was_created = IslandImprovementDefinition.objects.get_or_create(
                slot_id=slot,
                variant_key=variant,
                defaults={
                    "pending_reason": slots.PENDING_D5
                    if lighthouse
                    else slots.PENDING_NOT_AUTHORED,
                    "is_default": index == 0,
                    "eligibility": COVE_ELIGIBILITY if lighthouse else [],
                    "retirement_fallback": "" if index == 0 else slots.DEFAULT_VARIANT,
                },
            )
            created += was_created
            if definition.status == Status.DRAFT:
                publish_definition(definition)
    template, template_created = IslandTemplate.objects.get_or_create(
        template_id=slots.TEMPLATE_ID,
        template_version=1,
        defaults={"slot_ids": list(slots.SLOT_IDS)},
    )
    if template.status == Status.DRAFT:
        publish_template(template)
    return {"definitions_created": created, "template_created": int(template_created)}
