"""The D6 single switch: both outcomes are pinned, so the owner's answer is a one-line change."""

import pytest

from apps.personal_island import erasure_rule
from apps.personal_island import snapshot as snapshot_module
from apps.personal_island.models import ChildIslandSelection
from apps.personal_island.seed import seed_island

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def test_default_until_the_owner_answers_is_that_the_row_survives():
    assert erasure_rule.selection_survives_source_erasure(None, "lighthouse") is True


def build(child, eligible):
    return snapshot_module.build_snapshot(child, lambda c, rules: eligible)


def lighthouse(body):
    return next(s for s in body["slots"] if s["slotId"] == "lighthouse")


def test_keep_outcome_a_row_survives_ineligibility_and_returns_with_the_source(families):
    seed_island()
    child = families.a1
    ChildIslandSelection.objects.create(child=child, slot_id="lighthouse", variant_key="variant-a")
    assert lighthouse(build(child, eligible=False))["state"] == "undeveloped"
    assert ChildIslandSelection.objects.filter(child=child).count() == 1
    revived = lighthouse(build(child, eligible=True))
    assert revived["state"] == "built" and revived["chosen"]["variantKey"] == "variant-a"


def test_delete_outcome_the_row_goes_when_the_slot_is_ineligible(families, monkeypatch):
    seed_island()
    monkeypatch.setattr(erasure_rule, "SELECTION_SURVIVES_SOURCE_ERASURE", False)
    child = families.a1
    ChildIslandSelection.objects.create(child=child, slot_id="lighthouse", variant_key="variant-a")
    assert lighthouse(build(child, eligible=False))["state"] == "undeveloped"
    assert ChildIslandSelection.objects.filter(child=child).count() == 0
    assert lighthouse(build(child, eligible=True))["state"] == "ready"
