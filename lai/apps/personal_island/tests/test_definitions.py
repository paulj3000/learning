"""MLI-02: definitions, publish validation and the seed (see CONTRACTS.md)."""

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import IntegrityError
from django.test import override_settings

from apps.personal_island import slots
from apps.personal_island.models import IslandImprovementDefinition, IslandTemplate, Status
from apps.personal_island.seed import COVE_ELIGIBILITY, seed_island
from apps.personal_island.validation import (
    publish_definition,
    publish_template,
    retire_definition,
    rule_problems,
)

pytestmark = pytest.mark.django_db


def make(slot="library", variant="default", **extra):
    values = {"pending_reason": slots.PENDING_NOT_AUTHORED, "is_default": variant == "default"}
    values.update(extra)
    return IslandImprovementDefinition.objects.create(slot_id=slot, variant_key=variant, **values)


def test_seed_creates_five_slots_and_is_idempotent():
    first = seed_island()
    again = seed_island()
    assert first == {"definitions_created": 7, "template_created": 1}
    assert again == {"definitions_created": 0, "template_created": 0}
    published = IslandImprovementDefinition.objects.filter(status=Status.PUBLISHED)
    assert set(published.values_list("slot_id", flat=True)) == set(slots.SLOT_IDS)
    template = IslandTemplate.objects.get()
    assert template.status == Status.PUBLISHED and template.slot_ids == list(slots.SLOT_IDS)


def test_the_cove_pair_is_held_once_on_the_lighthouse_only():
    seed_island()
    lighthouse = IslandImprovementDefinition.objects.filter(slot_id="lighthouse")
    assert {d.variant_key for d in lighthouse} == {"default", "variant-a", "variant-b"}
    assert all(d.eligibility == COVE_ELIGIBILITY for d in lighthouse)
    assert all(d.pending_reason == slots.PENDING_D5 and d.asset_id is None for d in lighthouse)
    others = IslandImprovementDefinition.objects.exclude(slot_id="lighthouse")
    assert all(d.eligibility == [] for d in others)


def test_cove_rule_passes_the_registry_check():
    assert rule_problems(COVE_ELIGIBILITY) == []


@pytest.mark.parametrize(
    "rule",
    [
        "not a list",
        ["not an object"],
        [{"kind": "mystery"}],
        [{"kind": "world_change", "locationSlug": "pirate-builder-bay"}],
        [{"kind": "world_change", "locationSlug": "x", "changeKey": "NOT_A_PROTECTED_KEY"}],
        [
            {
                "kind": "world_change",
                "locationSlug": "treasure-cove",
                "changeKey": "TREASURE_COVE_QUEST_COMPLETE",
            }
        ],
        [
            {
                "kind": "world_change",
                "locationSlug": "clockwork-harbor",
                "changeKey": "CLOCKWORK_LIGHTHOUSE_FIXED",
            }
        ],
        [{"kind": "quest_completed", "questSlug": "no-such-quest"}],
        [{"kind": "quest_completed"}],
    ],
)
def test_bad_rules_are_rejected(rule):
    assert rule_problems(rule)


def test_unknown_slot_bad_variant_and_double_asset_are_rejected():
    from apps.personal_island.validation import definition_problems

    assert "unknown slot" in definition_problems(make("garage", "default"))
    assert definition_problems(make("library", "Bad Key", is_default=False))
    # no asset and no pending reason is refused by the database
    with pytest.raises(IntegrityError):
        IslandImprovementDefinition.objects.create(slot_id="museum", variant_key="x")


def test_invalid_definition_is_never_published():
    bad = make("library", "default", eligibility=[{"kind": "mystery"}])
    with pytest.raises(ValueError):
        publish_definition(bad)
    bad.refresh_from_db()
    assert bad.status == Status.DRAFT


def test_one_published_default_per_slot():
    publish_definition(make("library", "default"))
    second = make("library", "other", is_default=True)
    with pytest.raises(ValueError, match="published default"):
        publish_definition(second)


def test_fallback_must_be_a_published_variant_of_the_same_slot_and_not_a_chain():
    publish_definition(make("library", "default"))
    draft = make("library", "draft-one", is_default=False)
    bad = make("library", "uses-draft", is_default=False, retirement_fallback="draft-one")
    with pytest.raises(ValueError, match="fallback"):
        publish_definition(bad)
    publish_definition(make("library", "a", is_default=False, retirement_fallback="default"))
    chained = make("library", "b", is_default=False, retirement_fallback="a")
    with pytest.raises(ValueError, match="chain"):
        publish_definition(chained)
    assert draft.status == Status.DRAFT


def test_retire_refuses_a_fallback_target_and_the_last_default():
    seed_island()
    default = IslandImprovementDefinition.objects.get(slot_id="lighthouse", variant_key="default")
    with pytest.raises(ValueError):  # variant-a and variant-b use it as their fallback
        retire_definition(default)
    only = IslandImprovementDefinition.objects.get(slot_id="museum", variant_key="default")
    with pytest.raises(ValueError, match="published default"):
        retire_definition(only)
    variant = IslandImprovementDefinition.objects.get(slot_id="lighthouse", variant_key="variant-a")
    retire_definition(variant)
    variant.refresh_from_db()
    assert variant.status == Status.RETIRED


def test_template_needs_every_slot_to_have_a_published_default():
    template = IslandTemplate.objects.create(slot_ids=list(slots.SLOT_IDS))
    with pytest.raises(ValueError, match="no published default"):
        publish_template(template)


def test_seed_command_is_a_noop_when_the_flag_is_off(capsys):
    with override_settings(LAI_MY_ISLAND_ENABLED=False):
        call_command("seed_my_island", "--apply")
    assert "off" in capsys.readouterr().out
    assert IslandImprovementDefinition.objects.count() == 0


def test_seed_command_is_dry_run_by_default_and_applies_locally(capsys):
    with override_settings(LAI_MY_ISLAND_ENABLED=True):
        call_command("seed_my_island")
        assert IslandImprovementDefinition.objects.count() == 0
        call_command("seed_my_island", "--apply")
    assert IslandImprovementDefinition.objects.filter(status=Status.PUBLISHED).count() == 7


def test_seed_command_refuses_a_non_local_database_host():
    databases = {"default": {"HOST": "prod.example.internal"}}
    with override_settings(LAI_MY_ISLAND_ENABLED=True, DATABASES=databases):
        with pytest.raises(CommandError):
            call_command("seed_my_island", "--apply")


def test_a_pending_reference_must_use_a_named_reason():
    from apps.personal_island.validation import definition_problems

    unnamed = make("library", "default", pending_reason="whatever")
    assert any("named reason" in p for p in definition_problems(unnamed))
    named = make("museum", "default", pending_reason=slots.PENDING_NOT_AUTHORED)
    assert not any("named reason" in p for p in definition_problems(named))
