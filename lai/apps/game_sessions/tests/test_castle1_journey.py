"""Castle 1.0 regression journeys (SC-R12 protection, owner brief 2026-12-04).

The owner accepted Storykeeper Castle 1.0 on 2026-12-01. Each castle part has its own tests;
these follow one child of each age band through the routes the castle client calls, end to end:

- the Great Storybook quest is accepted, then every page comes back only from real play;
- playing the band's castle adventures completes the quest and grants the seal and keepsakes;
- rooms are recorded in the castle's order, and the secret room stays hidden until found;
- replaying everything is practice: no second record, item, rule or quest completion;
- a sibling and another family see none of it.

Answers are built from the exported adventures themselves, so a content change that breaks a
castle adventure, its page or its reward fails here.
"""

import json
import uuid
from pathlib import Path

import pytest
from django.utils import timezone

from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression import discoveries
from apps.progression.models import NpcRelationship, WorldChange
from apps.quests.models import QuestProgress, QuestStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

ADVENTURES = {
    a["slug"]: a
    for a in json.loads(
        (Path(__file__).resolve().parents[4] / "content/exported/adventures.json").read_text()
    )["adventures"]
}

SEAL = "great-storybook-seal"
NOOK = "castle-tapestry-stair"
SECRET_DOOR = "the-castles-secret-door"
QUESTS = {
    "SPROUT": "restore-the-great-storybook-sprouts",
    "PATHFINDER": "restore-the-great-storybook-pathfinders",
    "EXPLORER": "restore-the-great-storybook-explorers",
}


@pytest.fixture
def fam(treasure):
    return treasure.families


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def band(child, value):
    child.age_band = value
    child.save()
    return child


def meet_quill(child):
    """Quill offers the quest; meeting him is NPC dialogue, outside this journey."""
    now = timezone.now()
    NpcRelationship.objects.create(
        child=child,
        npc_id="keeper-quill",
        relationship_points=1,
        relationship_level="STRANGER",
        memory_flags={"metQuill": True},
        first_met_at=now,
        last_interacted_at=now,
    )


def right_answer(presentation: dict) -> dict:
    kind = presentation["kind"]
    if kind == "choice":
        return {"kind": "choice", "optionId": presentation["correctOptionId"]}
    if kind == "creative-choice":
        return {"kind": "creative-choice", "optionId": presentation["options"][0]["id"]}
    if kind == "ordering":
        return {"kind": "ordering", "order": list(presentation["correctOrder"])}
    if kind == "number-input":
        return {"kind": "number-input", "value": presentation["correctValue"]}
    assert kind in ("narrative", "reflection", "world-change", "complete"), kind
    return {"kind": kind}


def wrong_answer(presentation: dict) -> dict | None:
    if presentation["kind"] == "choice":
        other = next(
            o["id"] for o in presentation["options"] if o["id"] != presentation["correctOptionId"]
        )
        return {"kind": "choice", "optionId": other}
    return None


def post(client, path, body=None):
    return client.post(path, body or {}, "application/json")


def play(client, child, slug, *, with_a_wrong_try=False) -> dict:
    """Play an adventure through the answers route, step by step, as the castle client does."""
    started = post(client, f"{base(child)}adventures/{slug}/session/")
    assert started.status_code in (200, 201), started.content
    session = started.json()
    steps = {s["id"]: s for s in ADVENTURES[slug]["steps"]}
    step_id, last = session["currentStepId"], None
    for _ in range(len(steps) + 1):
        presentation = steps[step_id]["presentation"]
        if with_a_wrong_try and (wrong := wrong_answer(presentation)):
            records = WorldChange.objects.for_child(child).count()
            response = answer(client, child, session["id"], step_id, wrong)
            assert response["correctness"] == "INCORRECT"
            assert WorldChange.objects.for_child(child).count() == records
        last = answer(client, child, session["id"], step_id, right_answer(presentation))
        if last["session"]["status"] == "COMPLETED":
            return last
        step_id = last["nextStepId"]
    raise AssertionError(f"{slug} never completed")


def answer(client, child, session_id, step_id, payload) -> dict:
    response = post(
        client,
        f"{base(child)}sessions/{session_id}/answers/",
        {"stepId": step_id, "answer": payload, "requestId": str(uuid.uuid4())},
    )
    assert response.status_code in (200, 201), response.content
    return response.json()


def storybook(client, child) -> dict:
    response = client.get(f"{base(child)}castle/storybook/")
    assert response.status_code == 200, response.content
    return response.json()


def restored_ids(book) -> set[str]:
    return {p["id"] for p in book["pages"] if p["restored"]}


def rewards(client, child) -> dict:
    return client.get(f"{base(child)}rewards/").json()


def footprint(child) -> tuple:
    """Everything a replay must leave unchanged."""
    return (
        WorldChange.objects.for_child(child).count(),
        InventoryItem.objects.for_child(child).count(),
        GrantedRule.objects.for_child(child).count(),
        QuestProgress.objects.for_child(child).filter(status=QuestStatus.COMPLETED).count(),
    )


def accept(client, child, band_name):
    meet_quill(child)
    response = post(client, f"{base(child)}quests/{QUESTS[band_name]}/accept/")
    assert response.status_code == 201, response.content
    quest = QuestProgress.objects.for_child(child).get(quest__slug=QUESTS[band_name])
    assert quest.status == QuestStatus.ACTIVE


def quest_status(child, band_name) -> str:
    return QuestProgress.objects.for_child(child).get(quest__slug=QUESTS[band_name]).status


def client_finishes_the_quest(client, child, band_name):
    """What `features/quests/api.ts` does after a story finishes: save the projected state.

    An adventure completion walks quests forward on the server; a story chapter does not, so the
    castle client projects the quest and saves it with PUT, and the server checks every claim
    against the child's own records before it grants anything.
    """
    from apps.catalog.models import Quest

    stages = Quest.objects.get(slug=QUESTS[band_name]).source["stages"]
    body = {
        "status": QuestStatus.COMPLETED,
        "currentStageId": stages[-1]["id"],
        "completedStageIds": [s["id"] for s in stages],
        "completedObjectiveIds": [
            o["id"] for s in stages for o in s["objectives"] if not o.get("optional")
        ],
    }
    return client.put(f"{base(child)}quests/{QUESTS[band_name]}/", body, "application/json")


def owns(child, item_id) -> int:
    return InventoryItem.objects.for_child(child).filter(item__item_id=item_id).count()


def nothing_for(client, child):
    assert WorldChange.objects.for_child(child).count() == 0
    assert rewards(client, child) == {"ownedItemIds": [], "grantedRuleIds": []}
    assert restored_ids(storybook(client, child)) == set()


# --- the journeys -------------------------------------------------------------------------------


def test_a_pathfinder_restores_the_book_by_playing_and_replay_changes_nothing(fam, api):
    client, child = api(fam.a), band(fam.a1, "PATHFINDER")
    accept(client, child, "PATHFINDER")
    book = storybook(client, child)
    assert book["band"] == "PATHFINDER" and not book["complete"]
    assert restored_ids(book) == set()

    # The first story brings back its page; a wrong answer on the way records nothing.
    play(client, child, "the-storykeepers-tale", with_a_wrong_try=True)
    book = storybook(client, child)
    assert restored_ids(book) == {"page-first-story"}
    assert not book["complete"] and quest_status(child, "PATHFINDER") == QuestStatus.ACTIVE
    assert owns(child, SEAL) == 0

    # The Painted Words brings back the second required page and finishes the quest.
    done = play(client, child, "the-painted-words")
    assert QUESTS["PATHFINDER"] in done["completion"]["questsCompleted"]
    book = storybook(client, child)
    assert book["complete"] and book["restoredRequired"] == book["totalRequired"] == 2
    assert {"page-first-story", "page-painted-words"} <= restored_ids(book)
    assert quest_status(child, "PATHFINDER") == QuestStatus.COMPLETED
    owned = rewards(client, child)["ownedItemIds"]
    assert owned.count(SEAL) == 1 and owned.count("painted-words-brush") == 1
    assert (
        WorldChange.objects.for_child(child).filter(change_key="GREAT_STORYBOOK_RESTORED").count()
        == 1
    )

    # Replay is practice: both adventures again, with the other Painted Words set too.
    before = footprint(child)
    play(client, child, "the-storykeepers-tale")
    play(client, child, "the-painted-words")
    play(client, child, "the-painted-words-again")
    assert footprint(child) == before
    assert storybook(client, child)["complete"]

    nothing_for(client, fam.a2)
    nothing_for(api(fam.b), fam.b1)


def test_a_sprout_restores_the_book_with_the_picture_story_and_replay_changes_nothing(fam, api):
    client, child = api(fam.a), band(fam.a1, "SPROUT")
    accept(client, child, "SPROUT")
    assert restored_ids(storybook(client, child)) == set()

    done = play(client, child, "quills-picture-story")
    assert QUESTS["SPROUT"] in done["completion"]["questsCompleted"]
    book = storybook(client, child)
    assert book["band"] == "SPROUT" and book["complete"]
    assert "page-painted-words" not in {p["id"] for p in book["pages"]}
    assert rewards(client, child)["ownedItemIds"].count(SEAL) == 1

    before = footprint(child)
    play(client, child, "quills-picture-story")
    assert footprint(child) == before
    nothing_for(client, fam.a2)


def test_an_explorer_restores_the_book_through_the_secret_door_story_once(fam, api):
    client, child = api(fam.a), band(fam.a1, "EXPLORER")
    accept(client, child, "EXPLORER")
    story = f"{base(child)}stories/{SECRET_DOOR}/"
    assert post(client, f"{story}start/").status_code in (200, 201)

    play(client, child, "secret-door-chapter-1-three-clues", with_a_wrong_try=True)
    assert post(client, f"{story}chapters/three-clues/complete/").status_code == 200
    assert "page-three-clues" in restored_ids(storybook(client, child))
    assert owns(child, "three-clues-lens") == 1
    assert quest_status(child, "EXPLORER") == QuestStatus.ACTIVE

    play(client, child, "secret-door-chapter-2-pattern-lock")
    assert post(client, f"{story}chapters/the-pattern-lock/complete/").status_code == 200
    assert not storybook(client, child)["complete"]
    # Claiming the quest before the last page exists is refused and grants nothing.
    early = client_finishes_the_quest(client, child, "EXPLORER")
    assert early.status_code >= 400 and owns(child, SEAL) == 0

    final = post(client, f"{story}chapters/what-was-waiting/complete/")
    assert final.status_code == 200, final.content
    book = storybook(client, child)
    assert book["complete"] and book["restoredRequired"] == book["totalRequired"] == 3
    assert owns(child, "secret-door-key") == 1
    # The story finishing does not walk the quest; the client's saved projection does.
    assert quest_status(child, "EXPLORER") == QuestStatus.ACTIVE
    saved = client_finishes_the_quest(client, child, "EXPLORER")
    assert saved.status_code == 200, saved.content
    assert quest_status(child, "EXPLORER") == QuestStatus.COMPLETED
    owned = rewards(client, child)["ownedItemIds"]
    assert owned.count(SEAL) == 1 and owned.count("secret-door-key") == 1

    before = footprint(child)
    play(client, child, "secret-door-chapter-1-three-clues")
    play(client, child, "secret-door-chapter-2-pattern-lock")
    post(client, f"{story}chapters/what-was-waiting/complete/")
    assert client_finishes_the_quest(client, child, "EXPLORER").status_code == 200
    assert footprint(child) == before
    nothing_for(client, fam.a2)


def test_rooms_are_recorded_in_castle_order_and_the_secret_room_waits_for_the_nook(fam, api):
    client, child = api(fam.a), fam.a1
    rooms = f"{base(child)}castle/rooms/"
    for room in ("great-library", "entry-hall", "trophy-room", "entry-hall"):
        assert post(client, rooms, {"roomId": room}).status_code in (200, 201)
    listed = client.get(rooms).json()
    found = [r["roomId"] if isinstance(r, dict) else r for r in listed["rooms"]]
    assert found == ["entry-hall", "great-library", "trophy-room"]
    # Room records restore no page and grant nothing.
    assert restored_ids(storybook(client, child)) == set()
    assert rewards(client, child) == {"ownedItemIds": [], "grantedRuleIds": []}

    hidden = post(client, rooms, {"roomId": "secret-chamber"})
    assert hidden.status_code == 404
    # Finding the nook is the discovery's own reward and the hidden bonus page, which never
    # counts towards the book.
    discoveries.record_discovery(child, NOOK)
    after_nook = rewards(client, child)
    assert after_nook == {
        "ownedItemIds": ["blank-page-storybook"],
        "grantedRuleIds": ["reward-castle-tapestry-stair"],
    }
    assert post(client, rooms, {"roomId": "secret-chamber"}).status_code == 201
    listed = client.get(rooms).json()
    found = [r["roomId"] if isinstance(r, dict) else r for r in listed["rooms"]]
    assert found[-1] == "secret-chamber"
    book = storybook(client, child)
    assert restored_ids(book) == {"page-tapestry"}
    assert book["restoredRequired"] == 0 and book["restoredBonus"] == 1 and not book["complete"]
    assert rewards(client, child) == after_nook
    assert client.get(f"{base(fam.a2)}castle/rooms/").json()["rooms"] == []
