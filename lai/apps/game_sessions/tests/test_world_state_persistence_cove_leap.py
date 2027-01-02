"""Cove chest and Pirate's Leap riddle-bridge persistence across refresh, relogin and child
switch (Treasure Cove vertical slice, plan step 5).

`apps/progression/tests/test_world_state_persistence_flow.py` proves `WorldChange`/`WorldState`
survive a refresh, a relogin and a child switch, with a synthetic Welcome Harbor unlock. This
proves the same survival for the real Treasure Cove chest and the real Pirate's Leap chest and
riddle bridge, opened through the real server-graded play API (the same one
`test_pips_treasure.py` and `test_pirates_leap.py` use), not a raw `world-changes/` POST.

Runs with every engine flag at its default (off): DAD, ALE and WSE do not write `WorldChange`
rows themselves, so there is nothing flag-on to add here.
"""

import json

import pytest

from apps.core.content_status import ContentStatus
from apps.education.models import ChallengeSpec
from apps.game_sessions.tests.test_pips_treasure import REGION, Play
from apps.inventory.models import InventoryItem
from apps.progression.models import WorldChange
from apps.regions import pirates_leap_seed as leap
from apps.regions.treasure_rush_seed import CHEST_CHANGE_KEY, CHEST_ID

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def post(client, target, body=None):
    return client.post(target, json.dumps(body or {}), content_type="application/json")


def url(child, rest: str) -> str:
    return f"/api/v1/children/{child.pk}/{rest}"


def snapshot(client, child) -> dict:
    state = client.get(url(child, "world-state/")).json()
    changes = client.get(url(child, "world-changes/")).json()["worldChanges"]
    return {
        "checkpoint": state["lastCheckpointId"],
        "changes": sorted(c["changeKey"] for c in changes),
    }


def region_chests(client, child) -> dict:
    body = client.get(url(child, f"regions/{REGION}/")).json()
    return {c["entityId"]: c["isOpen"] for c in body["chests"]}


def owned(child, item_id) -> int:
    return InventoryItem.objects.filter(child=child, item__item_id=item_id).count()


def accept_leap(play):
    return post(play.client, f"{play.base}quests/{leap.LEAP_QUEST_ID}/accept/")


def test_cove_chest_survives_refresh_relogin_and_child_switch(treasure, api):
    family = treasure.families.a
    child, sibling = treasure.families.a1, treasure.families.a2
    play = Play(api(family), child)

    assert snapshot(play.client, child)["changes"] == []

    body = play.solve(CHEST_ID, wrong_first=True)  # a wrong answer first costs nothing
    assert body["correct"] is True
    played = snapshot(play.client, child)
    assert played["changes"] == [CHEST_CHANGE_KEY]
    assert region_chests(play.client, child)[CHEST_ID] is True

    # Refresh: a brand new client with the same sign-in reads the same state.
    refreshed_client = api(family)
    assert snapshot(refreshed_client, child) == played
    assert region_chests(refreshed_client, child)[CHEST_ID] is True

    # Relogin: another token for the same parent reads the same state, and the server holds it.
    relogin_client = api(family)
    assert snapshot(relogin_client, child) == played
    assert WorldChange.objects.filter(child=child, change_key=CHEST_CHANGE_KEY).count() == 1

    # A fresh client, a new play session: still can't open it again for more reward.
    reopened = Play(relogin_client, child).challenge(CHEST_ID)
    assert reopened.status_code >= 400
    assert WorldChange.objects.filter(child=child, change_key=CHEST_CHANGE_KEY).count() == 1

    # Switch to the sibling: nothing of the first child's chest is theirs.
    sibling_client = api(family)
    assert snapshot(sibling_client, sibling)["changes"] == []
    assert region_chests(sibling_client, sibling)[CHEST_ID] is False
    # ... and the first child's stays exactly as it was.
    assert snapshot(api(family), child) == played

    # Another family reaches neither child.
    stranger = api(treasure.families.b)
    for kid in (child, sibling):
        assert stranger.get(url(kid, "world-state/")).status_code == 404
        assert stranger.get(url(kid, "world-changes/")).status_code == 404


def test_leap_chest_and_riddle_bridge_survive_refresh_relogin_and_child_switch(treasure, api):
    ChallengeSpec.objects.filter(slug__startswith="pirates-leap-").update(
        status=ContentStatus.PUBLISHED
    )
    family = treasure.families.a
    child, sibling = treasure.families.a1, treasure.families.a2
    play = Play(api(family), child)
    accept_leap(play)

    play.solve(leap.LEAP_CHEST_ID)
    play.solve(leap.LEAP_RIDDLE_ID)
    played = snapshot(play.client, child)
    assert played["changes"] == sorted([leap.LEAP_CHEST_KEY, leap.LEAP_RIDDLE_KEY])
    assert owned(child, "pirates-leap-medal") == 1
    assert owned(child, "pirates-leap-sea-star") == 1

    # Refresh.
    refreshed_client = api(family)
    assert snapshot(refreshed_client, child) == played

    # Relogin.
    relogin_client = api(family)
    assert snapshot(relogin_client, child) == played
    assert WorldChange.objects.filter(child=child, change_key=leap.LEAP_CHEST_KEY).count() == 1
    assert WorldChange.objects.filter(child=child, change_key=leap.LEAP_RIDDLE_KEY).count() == 1

    # A fresh client, a new play session, after the relogin: still can't re-earn either reward.
    relogin_play = Play(relogin_client, child)
    assert relogin_play.challenge(leap.LEAP_CHEST_ID).status_code >= 400
    assert relogin_play.challenge(leap.LEAP_RIDDLE_ID).status_code >= 400
    assert owned(child, "pirates-leap-medal") == 1
    assert owned(child, "pirates-leap-sea-star") == 1

    # Switch to the sibling: nothing of the first child's leap progress is theirs.
    sibling_snapshot = snapshot(api(family), sibling)
    assert leap.LEAP_CHEST_KEY not in sibling_snapshot["changes"]
    assert leap.LEAP_RIDDLE_KEY not in sibling_snapshot["changes"]
    assert owned(sibling, "pirates-leap-medal") == 0
    # ... and the first child's stays exactly as it was.
    assert snapshot(api(family), child) == played

    # Another family reaches neither child.
    stranger = api(treasure.families.b)
    for kid in (child, sibling):
        assert stranger.get(url(kid, "world-state/")).status_code == 404
        assert stranger.get(url(kid, "world-changes/")).status_code == 404


def test_a_mid_course_checkpoint_survives_refresh_and_relogin(treasure, api):
    family = treasure.families.a
    child, sibling = treasure.families.a1, treasure.families.a2
    checkpoint = f"{REGION}:pirates-leap"

    client = api(family)
    client.patch(url(child, "world-state/"), {"lastCheckpointId": checkpoint}, "application/json")

    # Refresh.
    assert api(family).get(url(child, "world-state/")).json()["lastCheckpointId"] == checkpoint
    # Relogin.
    assert api(family).get(url(child, "world-state/")).json()["lastCheckpointId"] == checkpoint
    # The sibling's checkpoint is unaffected, and the sibling never got one.
    assert api(family).get(url(sibling, "world-state/")).json()["lastCheckpointId"] is None
