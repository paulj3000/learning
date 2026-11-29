"""Doubloons (TR2-06, #135; owner decision O-5): exploration collectibles, counted, never paid.

A doubloon is a pickup placement with its own world change key and no reward rule
(`PickupCategory.DOUBLOON`). Picking one up records its key once. It never becomes a scoring
pickup (so no COINS under any policy rule for pickups), is never a star goal, grants no item and
no rule, and is shown only as the Area's "found N of M". It cannot be forged through the generic
world-change write (#141). Uses the real Treasure Cove seed with test doubloons added to it.
"""

import json

import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction

from apps.catalog.models import RewardRule
from apps.game_sessions import play
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.regions.models import PickupCategory, PlacementKind, WorldObjectPlacement
from apps.regions.treasure_rush_seed import REGION_ID
from apps.scoring import collectors
from apps.scoring.contracts import Currency, SourceKind
from apps.scoring.models import AwardLedgerEntry, ProgressionProjection
from apps.scoring.tests.test_collectors_and_reconcile import (
    entries,
    facts,
    key_placement,
    open_session,
    set_key_category,
    sync,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

KEYS = [f"TREASURE_COVE_TEST_DOUBLOON_{n}" for n in range(1, 6)]


def add_doubloons(region, keys=KEYS) -> list[WorldObjectPlacement]:
    rows = []
    for n, key in enumerate(keys, start=1):
        row = WorldObjectPlacement(
            region=region,
            entity_id=f"cove-test-doubloon-{n}",
            kind=PlacementKind.COLLECTIBLE,
            x=float(n),
            z=0.0,
            pickup_change_key=key,
            pickup_category=PickupCategory.DOUBLOON,
        )
        row.full_clean()
        row.save()
        rows.append(row)
    return rows


@pytest.fixture
def cove(treasure):
    treasure.doubloons = add_doubloons(treasure.region)
    return treasure


def collect(treasure, placement, child=None):
    child, session = open_session(treasure, child)
    return play.collect_pickup(session, placement)


def bootstrap(api, treasure, child=None):
    child = child or treasure.families.a1
    response = api(treasure.families.a).get(f"/api/v1/children/{child.pk}/regions/{REGION_ID}/")
    assert response.status_code == 200
    return response.json()


# --- the model --------------------------------------------------------------------------------


def test_a_doubloon_needs_its_own_key_and_no_reward_rule(cove):
    rule = RewardRule.objects.first()
    bad = [
        {"pickup_change_key": ""},
        {"pickup_change_key": "TREASURE_COVE_X", "pickup_reward_rule": rule},
    ]
    for n, fields in enumerate(bad):
        row = WorldObjectPlacement(
            region=cove.region,
            entity_id=f"bad-doubloon-{n}",
            kind=PlacementKind.COLLECTIBLE,
            x=0.0,
            z=0.0,
            pickup_category=PickupCategory.DOUBLOON,
            **fields,
        )
        with pytest.raises(ValidationError):
            row.full_clean()
        with pytest.raises(IntegrityError), transaction.atomic():
            row.save()


def test_existing_pickups_are_standard_and_unchanged(cove):
    key = key_placement(cove)
    assert key.pickup_category == PickupCategory.STANDARD
    assert key.is_pickup and not key.is_doubloon


# --- picking one up ---------------------------------------------------------------------------


def test_a_doubloon_records_its_key_once_and_grants_nothing(cove):
    child = cove.families.a1
    first = collect(cove, cove.doubloons[0])
    again = collect(cove, cove.doubloons[0])
    assert (first.picked_up, again.picked_up) == (True, False)
    assert first.reward is None and again.reward is None
    assert WorldChange.objects.filter(child=child, change_key=KEYS[0]).count() == 1
    assert not InventoryItem.objects.filter(child=child).exists()
    assert not GrantedRule.objects.filter(child=child).exists()


def test_the_area_shows_found_n_of_m_and_it_persists(cove, api):
    assert bootstrap(api, cove)["doubloons"] == {"found": 0, "total": 5}
    for placement in cove.doubloons[:3]:
        collect(cove, placement)
    collect(cove, cove.doubloons[0])  # a repeat is not a fourth
    body = bootstrap(api, cove)
    assert body["doubloons"] == {"found": 3, "total": 5}
    flags = {o["entityId"]: (o["doubloon"], o["collected"]) for o in body["objects"]}
    assert flags["cove-test-doubloon-1"] == (True, True)
    assert flags["cove-test-doubloon-5"] == (True, False)
    assert flags[key_placement(cove).entity_id][0] is False
    # Another child's count is their own; a sibling has found none.
    assert bootstrap(api, cove, cove.families.a2)["doubloons"] == {"found": 0, "total": 5}


def test_an_area_without_doubloons_shows_zero_of_zero(treasure, api):
    assert bootstrap(api, treasure)["doubloons"] == {"found": 0, "total": 0}


# --- scoring: no coins, never a star goal -----------------------------------------------------


def test_a_doubloon_is_never_a_scored_pickup_and_earns_no_coins(cove, scoring):
    child = cove.families.a1
    for placement in cove.doubloons:
        collect(cove, placement)
    assert facts(child, SourceKind.PICKUP_COLLECTED) == []
    sync(child)
    assert entries(child, SourceKind.PICKUP_COLLECTED) == []
    assert entries(child, currency=Currency.COINS) == []
    assert ProgressionProjection.objects.get(child=child).coins == 0


def test_a_doubloon_pays_nothing_even_where_pickups_of_its_category_would(cove, scoring):
    """The dev policy pays coins for COLLECTIBLE-category pickups. A doubloon has no item, but even
    the treasure-coin rule never sees it: it yields no pickup fact at all."""
    child = cove.families.a1
    set_key_category(cove, "COLLECTIBLE")
    collect(cove, key_placement(cove))  # a real coin pickup, for contrast
    collect(cove, cove.doubloons[0])
    sync(child)
    paid = [e.source_ref for e in entries(child, SourceKind.PICKUP_COLLECTED)]
    assert paid == [f"{REGION_ID}/{key_placement(cove).pickup_change_key}"]


def test_doubloons_are_never_star_goals(treasure):
    child = treasure.families.a1
    achieved = collectors._achieved(child)
    before = collectors._goals(REGION_ID, *achieved)
    add_doubloons(treasure.region)
    assert collectors._goals(REGION_ID, *collectors._achieved(child)) == before
    for placement in WorldObjectPlacement.objects.filter(pickup_category=PickupCategory.DOUBLOON):
        collect(treasure, placement)
    assert collectors._goals(REGION_ID, *collectors._achieved(child)) == before


def test_collecting_every_doubloon_changes_no_award(cove, scoring):
    child = cove.families.a1
    collect(cove, key_placement(cove))
    sync(child)
    before = sorted(
        AwardLedgerEntry.objects.filter(child=child).values_list(
            "source_kind", "source_ref", "currency", "amount"
        )
    )
    for placement in cove.doubloons:
        collect(cove, placement)
    sync(child)
    after = sorted(
        AwardLedgerEntry.objects.filter(child=child).values_list(
            "source_kind", "source_ref", "currency", "amount"
        )
    )
    assert after == before


# --- not forgeable (#141) ---------------------------------------------------------------------


@pytest.mark.parametrize("change_type", ["COLLECTIBLE_FOUND", "UNLOCK"])
def test_a_doubloon_cannot_be_claimed_through_the_generic_write(cove, api, change_type):
    child = cove.families.a1
    body = {"locationSlug": "pirate-builder-bay", "changeType": change_type, "changeKey": KEYS[0]}
    response = api(cove.families.a).post(
        f"/api/v1/children/{child.pk}/world-changes/", json.dumps(body), "application/json"
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "protected_change_key"
    assert bootstrap(api, cove)["doubloons"] == {"found": 0, "total": 5}


# --- O-8: Snappy's chest grants the Palm Grove Pearl a child may already own ------------------

PEARL = "palm-grove-pearl"
GROVE_RULE = "reward-treasure-cove-grove-chest"
CREEK_RULE = "reward-crocodile-creek-chest"  # LAI 01's slice rule (#136)
CREEK_TRIGGER = {"type": "WORLD_CHANGE", "changeKey": "CROCODILE_CREEK_TREASURE_FOUND"}


@pytest.fixture
def creek_rule(treasure):
    from apps.catalog.models import ItemDefinition

    shipped = RewardRule.objects.filter(rule_id=CREEK_RULE).first()
    if shipped is not None:
        # The slice ships the rule through the content export: test that one, as it ships.
        assert shipped.trigger == CREEK_TRIGGER
        assert list(shipped.items.values_list("item_id", flat=True)) == [PEARL]
        return shipped
    grove = RewardRule.objects.get(rule_id=GROVE_RULE)
    rule = RewardRule.objects.create(
        rule_id=CREEK_RULE,
        trigger=CREEK_TRIGGER,
        message="Snappy's treasure! A Palm Grove Pearl.",
        **{
            f.name: getattr(grove, f.name)
            for f in RewardRule._meta.concrete_fields
            if f.name not in {"id", "rule_id", "trigger", "message"} and not f.primary_key
        },
    )
    rule.items.set(ItemDefinition.objects.filter(item_id=PEARL))
    return rule


def fire(child, rule):
    from apps.inventory.services import grant_reward_rule

    return grant_reward_rule(child, rule)


def ledger_rows(child):
    return sorted(
        AwardLedgerEntry.objects.filter(child=child).values_list(
            "source_kind", "source_ref", "currency", "amount"
        )
    )


def test_a_child_who_owns_the_pearl_gets_nothing_new_from_the_creek_rule(
    treasure, creek_rule, scoring
):
    child = treasure.families.a1
    assert fire(child, RewardRule.objects.get(rule_id=GROVE_RULE)).new_item_ids == (PEARL,)
    sync(child)
    before = ledger_rows(child)
    creek = fire(child, creek_rule)
    assert creek.granted is True and creek.new_item_ids == ()  # the rule fires; no new item
    assert InventoryItem.objects.filter(child=child, item__item_id=PEARL).count() == 1
    assert [f.source_ref for f in facts(child, SourceKind.REWARD_RULE_GRANTED)] == [GROVE_RULE]
    sync(child)
    assert ledger_rows(child) == before  # no XP, learning points, coins or stars for it


def test_a_child_new_to_the_pearl_gets_it_once_from_the_creek_rule(treasure, creek_rule, scoring):
    child = treasure.families.a1
    assert fire(child, creek_rule).new_item_ids == (PEARL,)
    assert [f.source_ref for f in facts(child, SourceKind.REWARD_RULE_GRANTED)] == [CREEK_RULE]
    # The Grove later grants nothing new and adds no fact.
    assert fire(child, RewardRule.objects.get(rule_id=GROVE_RULE)).new_item_ids == ()
    assert [f.source_ref for f in facts(child, SourceKind.REWARD_RULE_GRANTED)] == [CREEK_RULE]


def test_replaying_the_creek_chest_grants_nothing(treasure, creek_rule, scoring):
    child = treasure.families.a1
    fire(child, creek_rule)
    sync(child)
    before = ledger_rows(child)
    replay = fire(child, creek_rule)
    assert replay.granted is False and replay.new_item_ids == ()
    assert GrantedRule.objects.filter(child=child, rule=creek_rule).count() == 1
    sync(child)
    assert ledger_rows(child) == before


def test_a_paying_policy_rule_for_grants_still_pays_once_for_the_pearl(
    treasure, creek_rule, scoring
):
    """Even under a policy that pays for every rule grant, owning the Pearl through two rules
    pays once: the duplicate grant is not a fact."""
    from apps.scoring import fixtures, policies
    from apps.scoring.models import AwardRule

    draft = fixtures.create_dev_policy()  # a new version of the dev policy, with one more rule
    AwardRule.objects.create(
        policy=draft,
        rule_key="keepsake-grant-test",
        source_kind=SourceKind.REWARD_RULE_GRANTED,
        currency=Currency.XP,
        amount=25,
        stacking_group="keepsake-grant-test",
    )
    policies.activate(draft)
    child = treasure.families.a1
    fire(child, RewardRule.objects.get(rule_id=GROVE_RULE))
    fire(child, creek_rule)
    sync(child)
    paid = entries(child, SourceKind.REWARD_RULE_GRANTED)
    assert [(e.source_ref, e.amount) for e in paid] == [(GROVE_RULE, 25)]
