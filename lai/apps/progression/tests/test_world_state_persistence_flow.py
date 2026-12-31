"""One child's progress across a refresh, a relogin and a switch of child (Production Readiness 3).

The unit tests cover each route. This follows the whole journey a parent sees: the child plays
(a world change, a character met, a checkpoint), the page is refreshed (a fresh client, same
sign-in), the parent signs in again (a new token), the parent switches to the sibling, and the
other family tries to reach the same records. What the first child wrote is exactly there every
time, never leaks to the sibling, and the checkpoint is what the scene read-port resumes at. Runs
with every engine flag at its default (off).
"""

import pytest

from apps.progression.models import WorldChange, WorldState
from apps.progression.tests.shared import imported_content  # noqa: F401

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

CHANGE = {
    "locationSlug": "lantern-tide-pools",
    "changeType": "UNLOCK",
    "changeKey": "TIDE_GATE_OPEN",
}


@pytest.fixture
def content(imported_content, families):  # noqa: F811
    return families


def url(child, rest: str) -> str:
    return f"/api/v1/children/{child.pk}/{rest}"


def snapshot(client, child) -> dict:
    """What the island's BR20 snapshot reads for one child."""
    state = client.get(url(child, "world-state/")).json()
    changes = client.get(url(child, "world-changes/")).json()["worldChanges"]
    return {
        "checkpoint": state["lastCheckpointId"],
        "met": state["metCharacterIds"],
        "changes": sorted(c["changeKey"] for c in changes),
    }


def test_progress_survives_refresh_relogin_and_child_switch(content, api):
    playing = api(content.a)
    child, sibling = content.a1, content.a2
    assert snapshot(playing, child) == {"checkpoint": None, "met": [], "changes": []}

    # The child plays.
    assert playing.post(url(child, "world-changes/"), CHANGE, "application/json").status_code == 201
    path = url(child, "world-state/")
    playing.patch(path, {"metCharacterId": "pirate-pip"}, "application/json")
    playing.patch(path, {"lastCheckpointId": "welcome-harbor:dock"}, "application/json")
    played = snapshot(playing, child)
    assert played == {
        "checkpoint": "welcome-harbor:dock",
        "met": ["pirate-pip"],
        "changes": ["TIDE_GATE_OPEN"],
    }

    # Refresh: a brand new client with the same sign-in reads the same state.
    assert snapshot(api(content.a), child) == played

    # Relogin: another token for the same parent reads the same state, and the server holds it.
    assert snapshot(api(content.a), child) == played
    assert WorldState.objects.get(child=child).last_checkpoint_id == "welcome-harbor:dock"
    assert WorldChange.objects.filter(child=child).count() == 1

    # Switch to the sibling: nothing of the first child's is theirs.
    assert snapshot(playing, sibling) == {"checkpoint": None, "met": [], "changes": []}
    playing.patch(
        url(sibling, "world-state/"),
        {"lastCheckpointId": "welcome-harbor:lookout"},
        "application/json",
    )
    assert snapshot(playing, sibling)["checkpoint"] == "welcome-harbor:lookout"
    # ... and the first child's checkpoint did not move.
    assert snapshot(playing, child) == played

    # Another family reaches neither.
    stranger = api(content.b)
    for kid in (child, sibling):
        assert stranger.get(url(kid, "world-state/")).status_code == 404
        assert stranger.get(url(kid, "world-changes/")).status_code == 404
    assert snapshot(playing, child) == played


def test_a_checkpoint_saved_while_playing_is_where_the_scene_resumes(content, api):
    """The WSE read port, flag off, answers with the saved place (the fallback)."""
    client = api(content.a)
    client.patch(
        url(content.a1, "world-state/"),
        {"lastCheckpointId": "welcome-harbor:dock"},
        "application/json",
    )
    body = client.get(url(content.a1, "scenes/welcome-harbor/checkpoint/")).json()
    assert body["source"] == "FALLBACK" and body["checkpointId"] == "welcome-harbor:dock"
    other = client.get(url(content.a2, "scenes/welcome-harbor/checkpoint/")).json()
    assert other["checkpointId"] != "welcome-harbor:dock"


def test_a_repeat_world_change_never_duplicates_across_a_refresh(content, api):
    client = api(content.a)
    client.post(url(content.a1, "world-changes/"), CHANGE, "application/json")
    again = api(content.a).post(url(content.a1, "world-changes/"), CHANGE, "application/json")
    assert again.status_code == 200
    assert WorldChange.objects.filter(child=content.a1, change_key="TIDE_GATE_OPEN").count() == 1
