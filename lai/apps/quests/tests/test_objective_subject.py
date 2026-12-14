"""NAV-ENGINE-03b: the additive `subject` on a quest objective (world-graph.md, "Objective ids").

The server names what an objective points the child at, as `<kind>:<id>` from the authored
objective only. Guidance turns it into a place; it never decides access and carries no child data.
"""

import pytest

from apps.progression.npcs import set_memory_flags
from apps.progression.tests.shared import imported_content  # noqa: F401
from apps.quests.engine import objective_subject


@pytest.mark.parametrize(
    ("objective", "subject"),
    [
        ({"kind": "TALK_TO", "npcId": "pirate-pip", "memoryFlag": "x"}, "npc:pirate-pip"),
        ({"kind": "HELP_NPC", "npcId": "fern"}, "npc:fern"),
        ({"kind": "DELIVER", "npcId": "fern", "itemId": "shell"}, "npc:fern"),
        ({"kind": "FIND", "itemId": "spiral-shell"}, "item:spiral-shell"),
        ({"kind": "CRAFT", "itemId": "kite"}, "item:kite"),
        (
            {"kind": "SOLVE", "adventureSlug": "repair-the-moonlight-bridge"},
            "adventure:repair-the-moonlight-bridge",
        ),
        ({"kind": "BUILD", "changeKey": "BRIDGE_REPAIRED"}, "world-change:BRIDGE_REPAIRED"),
        ({"kind": "EXPLORE", "locationSlug": "cove-care-beach"}, "place:cove-care-beach"),
        ({"kind": "DISCOVER", "discoveryKey": "harbor-tide-pool"}, "discovery:harbor-tide-pool"),
    ],
)
def test_each_primitive_names_its_authored_subject(objective, subject):
    assert objective_subject(objective) == subject


@pytest.mark.parametrize(
    "objective",
    [
        {"kind": "LEARN", "skillId": "counting"},
        {"kind": "SOMETHING_NEW", "npcId": "pirate-pip"},
        {"kind": "TALK_TO"},
        {"kind": "FIND", "itemId": ""},
        {"kind": "BUILD", "changeKey": 7},
        {},
    ],
)
def test_no_subject_rather_than_a_guess(objective):
    assert objective_subject(objective) is None


def test_a_complete_objective_names_nothing():
    assert objective_subject({"kind": "FIND", "itemId": "shell"}, complete=True) is None


def test_collect_names_the_first_listed_item_not_owned_yet():
    objective = {"kind": "COLLECT", "itemIds": ["a", "b", "c"], "requiredCount": 2}
    assert objective_subject(objective) == "item:a"
    assert objective_subject(objective, frozenset({"a"})) == "item:b"
    assert objective_subject(objective, frozenset({"a", "b", "c"})) is None
    assert objective_subject({"kind": "COLLECT", "itemIds": [None, 3]}) is None


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_play_api_serves_the_subject_and_clears_it_once_done(
    imported_content,  # noqa: F811
    families,
    api,
):
    child = families.a1
    set_memory_flags(child, "pirate-pip", ["heardAboutBridge"])
    response = api(families.a).post(
        f"/api/v1/children/{child.pk}/quests/repair-the-bridge/accept/", {}, "application/json"
    )
    assert response.status_code == 201
    objectives = {
        objective["id"]: objective
        for stage in response.json()["stages"]
        for objective in stage["objectives"]
    }
    # Proved on the server already: complete, so nothing to point at.
    assert objectives["bridge-talk-to-pip"]["complete"] is True
    assert objectives["bridge-talk-to-pip"]["subject"] is None
    # OD-39: a BUILD on the world change every band's bridge adventure records.
    assert objectives["bridge-solve-adventure"]["subject"] == "world-change:BRIDGE_REPAIRED"
    assert objectives["bridge-find-shell"]["subject"] == "item:spiral-shell"
    assert objectives["bridge-world-change"]["subject"] == "world-change:BRIDGE_REPAIRED"
    # Authored ids only: the child's id never appears in a subject.
    assert all(
        str(child.pk) not in (objective["subject"] or "") for objective in objectives.values()
    )
