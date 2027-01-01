"""MLI-07: the Phase 1 vertical slice, end to end, on the real backend.

A child enters My Island and sees five undeveloped landmarks. They finish Pip's Missing Treasure
through the real play API (chests, key, puzzle, the talk with Pip); the SERVER writes the completed
quest and the protected world change; the lighthouse turns ready with its three looks; the child
(or a parent) chooses one and it is built; it persists across a new client and a child's own
session; a replay adds nothing; the appearance reset keeps what was earned. Real Postgres, the real
content export, the real seed, no mocked eligibility, no monkeypatching.

Not covered here, by design: anything that needs a browser, a device or WebGL (the owner's QA), the
caretaker intro and animals (deferred out of Phase 1), and the production lighthouse model (the
owner supplies it; the D5 placeholder is a pending reference, never a drawn model).
"""

# ruff: noqa: F811  (fixtures reused from other test modules are redefined as test arguments)

import json

import pytest

from apps.game_sessions.tests.test_pips_treasure import (
    LANDING,
    Play,
    play_to_the_finale,
    quest,
)
from apps.inventory.models import InventoryItem
from apps.personal_island import slots
from apps.personal_island.models import ChildIslandSelection
from apps.personal_island.seed import seed_island
from apps.progression.models import WorldChange
from apps.quests.models import QuestProgress, QuestStatus
from apps.regions.pips_treasure_seed import PIPS_QUEST_ID, QUEST_COMPLETE_KEY
from apps.scoring.models import AwardLedgerEntry
from apps.users import services
from apps.users.models import ParentAccount
from apps.users.tests.conftest import (  # noqa: F401  (fixtures reused for a live child session)
    child_client,
    child_pool,
    provision,
    sign_in,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

LOOKS = ["default", "variant-a", "variant-b"]


@pytest.fixture
def world(treasure, settings):
    """The real published cove plus the seeded island definitions, with the island flag on."""
    settings.LAI_MY_ISLAND_ENABLED = True
    seed_island()
    return treasure.families


def island_url(child):
    return f"/api/v1/children/{child.pk}/island/"


def slot_url(child, slot="lighthouse"):
    return f"/api/v1/children/{child.pk}/island/slots/{slot}/"


def reset_url(child):
    return f"/api/v1/children/{child.pk}/island/appearance/reset/"


def put(client, child, variant, revision):
    body = {"variantKey": variant, "expectedRevision": revision}
    return client.put(slot_url(child), data=json.dumps(body), content_type="application/json")


def snapshot(client, child) -> dict:
    response = client.get(island_url(child))
    assert response.status_code == 200, response.content
    return response.json()


def lighthouse(body) -> dict:
    return next(s for s in body["slots"] if s["slotId"] == "lighthouse")


def earned(child):
    """What the child has earned, as rows: the quest, the protected world change, the choice."""
    return (
        QuestProgress.objects.filter(child=child, status=QuestStatus.COMPLETED).count(),
        WorldChange.objects.filter(child=child, change_key=QUEST_COMPLETE_KEY).count(),
        ChildIslandSelection.objects.filter(child=child).count(),
    )


def finish_the_cove(client, child) -> Play:
    """Pip's Missing Treasure through the play API, the way the game client does it."""
    play = Play(client, child)
    play_to_the_finale(play)
    done = play.talk().json()
    assert done["questUpdates"][0]["status"] == "COMPLETED"
    return play


# --- steps 1 and 2: enter the island, five landmarks, none developed ---------------------------


def test_a_child_enters_the_island_and_sees_five_undeveloped_landmarks(world, api, cognito):
    body = snapshot(api(world.a), world.a1)
    assert [s["slotId"] for s in body["slots"]] == list(slots.SLOT_IDS)
    assert len(body["slots"]) == 5
    for one in body["slots"]:
        assert one["state"] == "undeveloped"
        assert one["chosen"] is None and one["options"] == [] and one["revision"] == 0
    assert earned(world.a1) == (0, 0, 0)


def test_accepting_and_part_playing_the_quest_does_not_make_the_lighthouse_ready(
    world, api, cognito
):
    client = api(world.a)
    play = Play(client, world.a1)
    play.accept()
    play.solve(LANDING)
    assert quest(world.a1).status == QuestStatus.ACTIVE
    assert lighthouse(snapshot(client, world.a1))["state"] == "undeveloped"
    assert put(client, world.a1, "variant-a", 0).status_code == 409  # not earned yet


def test_a_forged_completion_is_refused_and_earns_nothing(world, api, cognito):
    client = api(world.a)
    forged = client.post(
        f"/api/v1/children/{world.a1.pk}/world-changes/",
        {
            "locationSlug": "pirate-builder-bay",
            "changeType": "UNLOCK",
            "changeKey": QUEST_COMPLETE_KEY,
        },
        "application/json",
    )
    assert forged.status_code == 400
    assert forged.json()["error"]["code"] == "protected_change_key"
    assert earned(world.a1) == (0, 0, 0)
    assert lighthouse(snapshot(client, world.a1))["state"] == "undeveloped"


# --- the accomplishment: the server writes both records, the lighthouse is ready ---------------


def test_finishing_pips_quest_through_the_api_makes_the_lighthouse_ready_with_three_looks(
    world, api, cognito
):
    client = api(world.a)
    finish_the_cove(client, world.a1)
    assert earned(world.a1) == (1, 1, 0)  # written by the server, none by the island
    ready = lighthouse(snapshot(client, world.a1))
    assert ready["state"] == "ready" and ready["chosen"] is None and ready["revision"] == 0
    assert [o["variantKey"] for o in ready["options"]] == LOOKS
    assert [o["isDefault"] for o in ready["options"]] == [True, False, False]
    # the other four landmarks stay definition-only
    others = [s for s in snapshot(client, world.a1)["slots"] if s["slotId"] != "lighthouse"]
    assert len(others) == 4 and all(s["state"] == "undeveloped" for s in others)


# --- choosing, retrying, persisting -------------------------------------------------------------


def test_choosing_a_look_builds_the_lighthouse_and_a_lost_response_retry_changes_nothing(
    world, api, cognito
):
    client = api(world.a)
    finish_the_cove(client, world.a1)
    first = put(client, world.a1, "variant-a", 0)
    assert first.status_code == 200
    built = lighthouse(first.json())
    assert built["state"] == "built" and built["revision"] == 1
    assert built["chosen"]["variantKey"] == "variant-a"
    # the reference is the D5 placeholder, or an asset id: a reference either way, never a file
    assert built["chosen"]["assetRef"]["kind"] in {"pending", "asset"}
    retry = put(client, world.a1, "variant-a", 0)  # the same request, the response was lost
    assert retry.status_code == 200 and lighthouse(retry.json())["revision"] == 1
    assert ChildIslandSelection.objects.filter(child=world.a1).count() == 1
    stale = put(client, world.a1, "variant-b", 0)
    assert stale.status_code == 409 and stale.json()["code"] == "stale_revision"
    assert lighthouse(snapshot(client, world.a1))["chosen"]["variantKey"] == "variant-a"


def test_the_choice_persists_for_a_new_client_and_a_new_request(world, api, cognito):
    finish_the_cove(api(world.a), world.a1)
    put(api(world.a), world.a1, "variant-b", 0)
    later = api(world.a)  # a fresh client, nothing carried over in memory (QA07)
    built = lighthouse(snapshot(later, world.a1))
    assert built["state"] == "built" and built["chosen"]["variantKey"] == "variant-b"
    assert built["revision"] == 1


def test_the_childs_own_session_sees_the_same_island(world, api, cognito, provision, sign_in):
    finish_the_cove(api(world.a), world.a1)
    put(api(world.a), world.a1, "variant-a", 0)
    child_side, _body = sign_in(provision(world.a, world.a1))
    built = lighthouse(snapshot(child_side, world.a1))
    assert built["state"] == "built" and built["chosen"]["variantKey"] == "variant-a"
    # a child's session cannot read a sibling's island or another family's
    assert child_side.get(island_url(world.a2)).status_code == 404
    assert child_side.get(island_url(world.b1)).status_code == 404


# --- replay, reset, and what the island never touches ------------------------------------------


def test_a_replay_adds_nothing_and_keeps_the_choice(world, api, cognito):
    client = api(world.a)
    play = finish_the_cove(client, world.a1)
    put(client, world.a1, "variant-a", 0)
    before = earned(world.a1)
    ledger = AwardLedgerEntry.objects.filter(child=world.a1).count()
    play.talk()  # talk to Pip again
    play.leave()
    play.come_back()
    play.talk()
    assert earned(world.a1) == before == (1, 1, 1)  # exactly one world change, one choice (QA08)
    assert AwardLedgerEntry.objects.filter(child=world.a1).count() == ledger == 0
    assert lighthouse(snapshot(client, world.a1))["chosen"]["variantKey"] == "variant-a"


def test_the_appearance_reset_keeps_the_quest_the_world_change_and_the_built_lighthouse(
    world, api, cognito
):
    client = api(world.a)
    finish_the_cove(client, world.a1)
    put(client, world.a1, "variant-b", 0)
    reset = client.post(reset_url(world.a1))
    assert reset.status_code == 200
    after = lighthouse(reset.json())
    assert after["state"] == "built" and after["chosen"]["variantKey"] == "default"
    assert earned(world.a1) == (1, 1, 1)  # the row stays; the look goes back to the default (QA10)
    assert quest(world.a1).status == QuestStatus.COMPLETED


def test_choosing_and_resetting_award_nothing_and_change_no_other_record(world, api, cognito):
    client = api(world.a)
    finish_the_cove(client, world.a1)
    before = (
        WorldChange.objects.filter(child=world.a1).count(),
        InventoryItem.objects.filter(child=world.a1).count(),
        AwardLedgerEntry.objects.filter(child=world.a1).count(),
        QuestProgress.objects.filter(child=world.a1).count(),
    )
    put(client, world.a1, "variant-a", 0)
    client.post(reset_url(world.a1))
    put(client, world.a1, "variant-b", 2)
    after = (
        WorldChange.objects.filter(child=world.a1).count(),
        InventoryItem.objects.filter(child=world.a1).count(),
        AwardLedgerEntry.objects.filter(child=world.a1).count(),
        QuestProgress.objects.filter(child=world.a1).count(),
    )
    assert after == before  # no currency, reward, XP, world change or quest row from the island


# --- isolation ----------------------------------------------------------------------------------


def test_a_sibling_and_another_family_do_not_inherit_the_accomplishment_or_the_choice(
    world, api, cognito
):
    client = api(world.a)
    finish_the_cove(client, world.a1)
    put(client, world.a1, "variant-a", 0)
    # the sibling is ELIGIBLE too (finished the cove) but has chosen nothing: a read that mixed up
    # children's selections would show a1's choice on a2, and a write that mixed up rows would
    # start a2 at a1's revision
    finish_the_cove(client, world.a2)
    sibling = lighthouse(snapshot(client, world.a2))
    assert sibling["state"] == "ready" and sibling["chosen"] is None and sibling["revision"] == 0
    own = lighthouse(snapshot(client, world.a1))
    assert own["state"] == "built" and own["chosen"]["variantKey"] == "variant-a"
    assert own["revision"] == 1
    first = put(client, world.a2, "variant-b", 0)  # the sibling's own first write starts at 0
    assert first.status_code == 200
    assert lighthouse(first.json())["revision"] == 1
    assert lighthouse(first.json())["chosen"]["variantKey"] == "variant-b"
    assert lighthouse(snapshot(client, world.a1))["chosen"]["variantKey"] == "variant-a"
    assert ChildIslandSelection.objects.filter(child=world.a1).count() == 1
    assert ChildIslandSelection.objects.filter(child=world.a2).count() == 1
    # another family: undeveloped, and its parent cannot read or write this family's islands
    assert lighthouse(snapshot(api(world.b), world.b1))["state"] == "undeveloped"
    assert earned(world.b1) == (0, 0, 0)
    stranger = api(world.b)
    assert stranger.get(island_url(world.a1)).status_code == 404
    assert put(stranger, world.a1, "variant-b", 1).status_code == 404
    assert stranger.post(reset_url(world.a1)).status_code == 404
    assert lighthouse(snapshot(client, world.a1))["chosen"]["variantKey"] == "variant-a"


# --- every age band -----------------------------------------------------------------------------


@pytest.mark.parametrize("band", ["SPROUT", "PATHFINDER", "EXPLORER"])
def test_the_whole_slice_works_for_every_age_band(world, api, cognito, band):
    parent = ParentAccount.objects.get_or_create_for_cognito(f"sub-band-{band.lower()}")
    child = services.create_child_profile(
        parent,
        nickname=f"Band-{band}",
        age_band=band,
        avatar_key="FOX",
        reading_mode="READ_ALONG",
        interests=[],
    )
    client = api(parent)
    assert lighthouse(snapshot(client, child))["state"] == "undeveloped"
    finish_the_cove(client, child)
    assert [o["variantKey"] for o in lighthouse(snapshot(client, child))["options"]] == LOOKS
    built = lighthouse(put(client, child, "variant-a", 0).json())
    assert built["state"] == "built" and built["chosen"]["variantKey"] == "variant-a"
    assert earned(child) == (1, 1, 1)


# --- the flag ----------------------------------------------------------------------------------


def test_with_the_island_flag_off_the_game_is_unchanged_and_the_island_is_not_there(
    world, api, cognito, settings
):
    settings.LAI_MY_ISLAND_ENABLED = False
    client = api(world.a)
    finish_the_cove(client, world.a1)  # Pip's quest completes exactly as before
    assert quest(world.a1).status == QuestStatus.COMPLETED
    assert WorldChange.objects.filter(child=world.a1, change_key=QUEST_COMPLETE_KEY).count() == 1
    assert client.get(island_url(world.a1)).status_code == 404
    assert put(client, world.a1, "variant-a", 0).status_code == 404
    assert client.post(reset_url(world.a1)).status_code == 404
    settings.LAI_MY_ISLAND_ENABLED = True  # switching it on later: the earned lighthouse is ready
    assert lighthouse(snapshot(client, world.a1))["state"] == "ready"


def test_the_stored_rule_is_exactly_the_real_quest_and_key_the_play_api_produces(world):
    """The slice is only meaningful while the stored rule, the quest and the key agree: the rule
    on every published lighthouse look is built here from the real constants, not from the seed."""
    from apps.personal_island.models import IslandImprovementDefinition, Status

    expected = [
        {
            "kind": "world_change",
            "locationSlug": "pirate-builder-bay",
            "changeKey": QUEST_COMPLETE_KEY,
        },
        {"kind": "quest_completed", "questSlug": PIPS_QUEST_ID},
    ]
    looks = IslandImprovementDefinition.objects.filter(
        slot_id="lighthouse", status=Status.PUBLISHED
    )
    assert sorted(looks.values_list("variant_key", flat=True)) == sorted(LOOKS)
    assert all(look.eligibility == expected for look in looks)
    others = IslandImprovementDefinition.objects.exclude(slot_id="lighthouse")
    assert all(not d.eligibility for d in others)  # the other four stay definition-only
