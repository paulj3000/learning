"""TR17: the managed Pip offers Pirate's Leap after Pip's Missing Treasure, end to end.

Every call is the one the game client makes: the quest and chest APIs, the cove's talk call and
the NPC Manager's conversation API, against the published NPC release. Rewards, quest state and
world changes stay the server's; Pip's lines only offer, and replaying grants nothing twice.
"""

import json

import pytest
from django.core.management import call_command

from apps.core.content_status import ContentStatus
from apps.education.models import ChallengeSpec
from apps.game_sessions.tests.test_pips_treasure import (
    PIP,
    Play,
    items,
    play_to_the_finale,
    quest,
)
from apps.inventory.models import GrantedRule, InventoryItem
from apps.npcs import pip_content as pip
from apps.progression.models import NpcRelationship, WorldChange
from apps.quests.models import QuestProgress, QuestStatus
from apps.regions import pirates_leap_seed as leap
from apps.users.models import AgeBand

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

LEAP = leap.LEAP_QUEST_ID


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


@pytest.fixture
def play(treasure, api, request):
    band = getattr(request, "param", AgeBand.PATHFINDER)
    child = treasure.families.a1
    child.age_band = band
    child.save(update_fields=["age_band"])
    ChallengeSpec.objects.filter(slug__startswith="pirates-leap-").update(
        status=ContentStatus.PUBLISHED
    )
    call_command("seed_npc_pip", "--publish", stdout=open("/dev/null", "w"))
    return Play(api(treasure.families.a), child)


class Pip:
    """The managed Pip's conversation API, as the client calls it."""

    def __init__(self, play):
        self.play = play
        self.talk_url = f"{play.base}regions/{pip.AREA_ID}/npcs/{pip.NPC_ID}/interactions/"

    def say(self) -> dict:
        return post(self.play.client, self.talk_url, {"trigger": "on_interact"}).json()

    def step(self, turn, action, body=None) -> dict:
        url = f"{self.talk_url}{turn['conversationId']}/{action}/"
        return post(self.play.client, url, body).json()


def rewards(child) -> dict:
    """Everything a replay must not change."""
    return {
        "items": items(child),
        "inventory": InventoryItem.objects.filter(child=child).count(),
        "granted": GrantedRule.objects.filter(child=child).count(),
        "changes": WorldChange.objects.filter(child=child).count(),
        "quests": sorted(
            QuestProgress.objects.filter(child=child).values_list("quest__slug", "status")
        ),
    }


@pytest.mark.parametrize(
    "play", [AgeBand.SPROUT, AgeBand.PATHFINDER, AgeBand.EXPLORER], indirect=True
)
def test_tr17_offer_accept_play_complete_and_replay_without_a_second_reward(play):
    child = play.child
    pip_api = Pip(play)

    # The treasure hunt keeps its place: Pip still asks for help first, and offers nothing else.
    first = pip_api.say()
    assert first["dialogueKey"] == "mission-offer"

    play_to_the_finale(play)
    assert play.talk().json()["questUpdates"][0]["justCompleted"]
    assert quest(child).status == QuestStatus.COMPLETED
    play.leave()
    play.come_back()

    # TR17: back in the cove, Pip thanks the child and then offers Pirate's Leap.
    turn = pip_api.say()
    assert turn["dialogueKey"] == "leap-offer"
    assert turn["node"]["text"] == "You found the treasure! Thank you, friend."
    ask = pip_api.step(turn, "advance")
    assert [c["choiceKey"] for c in ask["choices"]] == ["yes", "later"]
    # "Maybe later" ends the talk and starts nothing.
    declined = pip_api.step(turn, "choose", {"choiceKey": "later"})
    assert declined["node"] is None and not declined.get("questOffer")
    assert not QuestProgress.objects.filter(child=child, quest__slug=LEAP).exists()

    again = pip_api.say()
    pip_api.step(again, "advance")
    offered = pip_api.step(again, "choose", {"choiceKey": "yes"})
    assert offered["questOffer"] == {"questId": LEAP}
    # Offering is not accepting: the child's own tap on the quests API starts it.
    assert not QuestProgress.objects.filter(child=child, quest__slug=LEAP).exists()
    assert (
        play.region()["quests"]
        and {q["questId"]: q["status"] for q in play.region()["quests"]}[LEAP] == "AVAILABLE"
    )
    assert post(play.client, f"{play.base}quests/{LEAP}/accept/").json()["status"] == "ACTIVE"

    # Resume: leave and come back, Pip knows the course is under way.
    play.leave()
    play.come_back()
    active = pip_api.say()
    assert active["dialogueKey"] == "leap-active"
    assert [c["choiceKey"] for c in active["choices"]] == ["keep-going", "again"]
    assert pip_api.step(active, "choose", {"choiceKey": "again"})["questOffer"] == {"questId": LEAP}
    assert quest_of(child, LEAP).status == QuestStatus.ACTIVE  # nothing reset

    # Complete: the secret treasure opens once, with its reward.
    body = play.solve(leap.LEAP_CHEST_ID, wrong_first=True)
    assert body["correct"] is True
    assert quest_of(child, LEAP).status == QuestStatus.COMPLETED
    assert "pirates-leap-medal" in items(child)
    done = pip_api.say()
    assert done["dialogueKey"] == "leap-complete"
    assert [c["choiceKey"] for c in done["choices"]] == ["again", "later"]

    # Replay: offered again, accepted again, played again. Nothing is granted twice.
    before = rewards(child)
    relationship = list(NpcRelationship.objects.filter(child=child).values())
    replay = pip_api.step(done, "choose", {"choiceKey": "again"})
    assert replay["questOffer"] == {"questId": LEAP}
    reaccept = post(play.client, f"{play.base}quests/{LEAP}/accept/")
    assert reaccept.json()["status"] == "COMPLETED"
    assert play.challenge(leap.LEAP_CHEST_ID).status_code >= 400
    play.leave()
    play.come_back()
    assert pip_api.say()["dialogueKey"] == "leap-complete"
    assert rewards(child) == before
    # Pip's lines write no progress: the relationship the hunt's finale made is untouched.
    assert list(NpcRelationship.objects.filter(child=child).values()) == relationship
    assert items(child).count("pirates-leap-medal") == 1


def quest_of(child, slug) -> QuestProgress:
    return QuestProgress.objects.get(child=child, quest__slug=slug)


def test_the_legacy_talk_call_still_completes_the_hunt_and_never_offers_the_leap(play):
    """The cove's server `talk` (the legacy Pip's call) is unchanged: it finishes the hunt once and
    does not start, complete or reward Pirate's Leap by itself."""
    play_to_the_finale(play)
    body = play.talk().json()
    assert [u["questId"] for u in body["questUpdates"]] == [pip.PIPS_QUEST_ID]
    assert not QuestProgress.objects.filter(child=play.child, quest__slug=LEAP).exists()
    assert "pirates-leap-medal" not in items(play.child)
    assert PIP == "cove-pip"
