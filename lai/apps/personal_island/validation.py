"""Publish validation for island definitions (MLI-02, contract section 3 and 10).

Pure checks that return problems; `publish_definition` and `publish_template` apply them. A
definition that fails is never published, so an invalid or unlicensed one cannot reach a child.
The eligibility check reads the protected registry (`progression.protected_changes`) so a rule
can only name a key the server alone writes (never a client-writable one).
"""

from django.db import transaction

from apps.catalog.importer import read_export
from apps.progression import protected_changes

from . import slots
from .models import IslandImprovementDefinition, IslandTemplate, Status

KINDS = ("world_change", "quest_completed")


def _quest_ids() -> set[str]:
    return {q.get("id") for q in read_export().collections.get("quests", [])}


def rule_problems(eligibility) -> list[str]:
    """Problems with a stored eligibility list (empty list is valid: definition-only)."""
    if not isinstance(eligibility, list):
        return ["eligibility must be a list"]
    problems: list[str] = []
    for index, condition in enumerate(eligibility):
        label = f"condition {index}"
        if not isinstance(condition, dict):
            problems.append(f"{label}: not an object")
            continue
        kind = condition.get("kind")
        if kind == "world_change":
            location, key = condition.get("locationSlug"), condition.get("changeKey")
            if not (isinstance(location, str) and isinstance(key, str) and location and key):
                problems.append(f"{label}: world_change needs locationSlug and changeKey")
                continue
            entry = protected_changes.lookup(key)
            if entry is None:
                problems.append(f"{label}: {key} is not a protected key")
            elif entry.client_writable:
                problems.append(f"{label}: {key} can be written by a client")
            elif entry.location_slug != location:
                problems.append(f"{label}: {key} belongs to {entry.location_slug}, not {location}")
        elif kind == "quest_completed":
            quest = condition.get("questSlug")
            if not (isinstance(quest, str) and quest):
                problems.append(f"{label}: quest_completed needs questSlug")
            elif quest not in _quest_ids():
                problems.append(f"{label}: unknown quest {quest}")
        else:
            problems.append(f"{label}: unknown kind")
    return problems


def _asset_problems(definition: IslandImprovementDefinition) -> list[str]:
    if definition.asset_id is None:
        if definition.pending_reason not in slots.PENDING_REASONS:
            return ["a pending reference must use a named reason"]
        return []
    if definition.pending_reason:
        return ["a real asset and a pending reason are both set"]
    version = definition.asset.default_version
    if version is None or version.status != "PUBLISHED":
        return ["the asset has no published version (licence gate not passed)"]
    return []


def definition_problems(definition: IslandImprovementDefinition) -> list[str]:
    problems: list[str] = []
    if definition.slot_id not in slots.SLOT_IDS:
        problems.append("unknown slot")
    if not slots.VARIANT_KEY.match(definition.variant_key or ""):
        problems.append("variant key must be lowercase kebab-case")
    problems += _asset_problems(definition)
    problems += rule_problems(definition.eligibility)
    siblings = IslandImprovementDefinition.objects.filter(slot_id=definition.slot_id).exclude(
        pk=definition.pk
    )
    if definition.is_default and siblings.filter(is_default=True, status=Status.PUBLISHED).exists():
        problems.append("the slot already has a published default")
    fallback = definition.retirement_fallback
    if fallback:
        target = siblings.filter(variant_key=fallback).first()
        if target is None or target.status != Status.PUBLISHED:
            problems.append("the retirement fallback must be a published variant of the same slot")
        elif target.retirement_fallback:
            problems.append("a retirement fallback chain is not allowed")
    return problems


@transaction.atomic
def publish_definition(definition: IslandImprovementDefinition) -> None:
    problems = definition_problems(definition)
    if problems:
        raise ValueError("; ".join(problems))
    definition.status = Status.PUBLISHED
    definition.save()


@transaction.atomic
def retire_definition(definition: IslandImprovementDefinition) -> None:
    """Retire a variant for new placement. Refused if it is another variant's fallback or the
    slot's only published default, so a slot is never left without a published default."""
    others = IslandImprovementDefinition.objects.filter(slot_id=definition.slot_id).exclude(
        pk=definition.pk
    )
    if others.filter(retirement_fallback=definition.variant_key, status=Status.PUBLISHED).exists():
        raise ValueError("another published variant uses this one as its fallback")
    if (
        definition.is_default
        and not others.filter(is_default=True, status=Status.PUBLISHED).exists()
    ):
        raise ValueError("a slot must keep a published default")
    definition.status = Status.RETIRED
    definition.save()


def template_problems(template: IslandTemplate) -> list[str]:
    problems: list[str] = []
    if list(template.slot_ids) != list(slots.SLOT_IDS):
        problems.append("a template must list the five fixed slots in order")
    for slot in slots.SLOT_IDS:
        if not IslandImprovementDefinition.objects.filter(
            slot_id=slot, is_default=True, status=Status.PUBLISHED
        ).exists():
            problems.append(f"slot {slot} has no published default")
    return problems


@transaction.atomic
def publish_template(template: IslandTemplate) -> None:
    problems = template_problems(template)
    if problems:
        raise ValueError("; ".join(problems))
    template.status = Status.PUBLISHED
    template.save()
