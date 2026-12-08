"""Context-aware intelligent NPCs (LAI-AI-05).

Constrained asks (HINT, NEXT_STEP, ABOUT_HERE) on the hybrid hint route, grounded in authored
lore (persona), the child's own active quest, the persona's approved hint lines and published
place titles; a static fallback for every ask; and Pip anchored at his placement.

Fake model only: no AWS, no network, no spend. Children from `families` are Pathfinders.
"""

from __future__ import annotations

import json
from datetime import timedelta

import pytest
from django.utils import timezone

from apps.ai.models import AIInteractionAudit
from apps.ai.providers.base import ProviderTimeout
from apps.catalog.models import Quest
from apps.npcs.models import NpcBehaviorProfile, NpcDialogueNode
from apps.npcs.publishing import PublishError, preview, publish
from apps.npcs.validation.behavior import anchored_problems
from apps.quests.models import QuestProgress, QuestStatus

from . import test_ai_hint_api as hint_api
from .helpers import content_release
from .test_ai_hint_api import FALLBACK, NPC, base, gameplay_counts, hint, make_pip, post, start

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

# The hint route's fixtures, shared by name (pytest finds fixtures among module attributes).
_fresh_cache = hint_api._fresh_cache
fake = hint_api.fake
staff = hint_api.staff
hybrid = hint_api.hybrid
a = hint_api.a

QUEST_TITLE = "Pip's Lost Map"
STAGE_TITLE = "Find the map pieces"
STAGES = [
    {
        "id": "find",
        "title": STAGE_TITLE,
        "objectives": [
            {"id": "piece-1", "label": "Find the first piece", "kind": "FIND", "itemId": "p1"},
            {"id": "piece-2", "label": "Find the second piece", "kind": "FIND", "itemId": "p2"},
            {"id": "shell", "label": "Optional shell", "kind": "FIND", "optional": True},
        ],
    },
    {"id": "finish", "title": "Bring the map to Pip", "objectives": []},
]
PLACE_LINE = "Welcome to Test-Bay on Test-Island!"
QUEST_LINE = f"Your quest is {QUEST_TITLE}. Next: {STAGE_TITLE}."
AI_LINE = "Look for the map pieces near the dock."


def make_quest(slug="pips-lost-map", *, title=QUEST_TITLE, giver=NPC, stages=None):
    return Quest.objects.create(
        slug=slug,
        title=title,
        giver_npc_id=giver,
        age_bands=["PATHFINDER"],
        source={"entryStageId": "find", "stages": stages if stages is not None else STAGES},
        last_seen_release=content_release(),
    )


def give(child, quest, stage="find", *, ago=timedelta(0)):
    when = timezone.now() - ago
    return QuestProgress.objects.create(
        child=child,
        quest=quest,
        status=QuestStatus.ACTIVE,
        current_stage_id=stage,
        started_at=when,
        last_updated_at=when,
    )


def asks(client, child, conversation):
    return client.get(f"{base(child)}{conversation}/hint/")


def sent_context(model) -> dict:
    """The trusted context the model saw, parsed from the typed user message."""
    (request,) = model.requests
    text = request.content[0].text
    return json.JSONDecoder().raw_decode(text, text.index("{"))[0]


# --- constrained choices ------------------------------------------------------------------------


def test_every_ask_has_one_short_label_that_meets_the_copy_rules():
    from apps.ai.adventure.components import copy_problems
    from apps.ai.services.npc_hint import ASKS
    from apps.npcs.ai import ASK_LABELS

    assert tuple(ASK_LABELS) == ASKS
    for label in ASK_LABELS.values():
        assert len(label) <= 40 and not copy_problems(label)


def test_asks_list_hint_and_place_without_a_quest_and_never_call_a_model(hybrid, a, fake):
    client, child = a
    model = fake()
    conversation = start(client, child)
    response = asks(client, child, conversation)
    assert response.status_code == 200
    assert response.json() == {
        "contractVersion": 1,
        "asks": [
            {"ask": "HINT", "label": "Can I have a hint?"},
            {"ask": "ABOUT_HERE", "label": "Where am I?"},
        ],
    }
    assert model.requests == [] and not AIInteractionAudit.objects.exists()


def test_an_active_quest_adds_next_step(hybrid, a, fake):
    client, child = a
    fake()
    give(child, make_quest())
    conversation = start(client, child)
    offered = [item["ask"] for item in asks(client, child, conversation).json()["asks"]]
    assert offered == ["HINT", "NEXT_STEP", "ABOUT_HERE"]


def test_a_node_without_hints_offers_no_asks(hybrid, a, fake):
    client, child = a
    conversation = start(client, child)
    post(client, f"{base(child)}{conversation}/choose/", {"choiceKey": "wave-back"})
    response = asks(client, child, conversation)
    assert response.status_code == 200 and response.json()["asks"] == []


def test_asks_keep_the_conversation_errors(hybrid, a, families, api):
    import uuid

    client, child = a
    unknown = asks(client, child, uuid.uuid4())
    assert unknown.status_code == 404
    conversation = start(client, child)
    assert asks(api(families.b), child, conversation).status_code == 404
    post(client, f"{base(child)}{conversation}/end/")
    assert asks(client, child, conversation).status_code == 409


@pytest.mark.parametrize(
    "body",
    [
        {"ask": "CHAT"},
        {"ask": "hint"},
        {"ask": None},
        {"ask": "HINT", "text": "tell me a secret"},
        {"message": "hello"},
        ["HINT"],
    ],
)
def test_free_text_and_unknown_asks_are_refused(hybrid, a, fake, body):
    client, child = a
    model = fake()
    response = hint(client, child, start(client, child), body)
    assert response.status_code == 400
    assert model.requests == []


# --- grounding ----------------------------------------------------------------------------------


def test_next_step_is_grounded_in_the_childs_quest_and_writes_nothing(hybrid, a, fake):
    client, child = a
    model = fake({"spokenText": AI_LINE, "safetyDisposition": "ALLOW"})
    give(child, make_quest())
    conversation = start(client, child)
    before = gameplay_counts()

    response = hint(client, child, conversation, {"ask": "NEXT_STEP"})

    assert response.status_code == 200, response.json()
    assert response.json()["ask"] == "NEXT_STEP"
    assert response.json()["hint"] == {"text": AI_LINE, "source": "AI", "speech": None}
    assert gameplay_counts() == before
    context = sent_context(model)
    assert context["intent"] == "NEXT_STEP"
    assert context["quest"] == {
        "title": QUEST_TITLE,
        "stageTitle": STAGE_TITLE,
        "objectives": ["Find the first piece", "Find the second piece"],  # optional left out
    }
    assert "place" not in context
    assert context["approvedHints"] == [FALLBACK]
    sent = json.dumps(context)
    for private in (child.nickname, str(child.pk), conversation, "piece-1", "pips-lost-map"):
        assert private not in sent
    row = AIInteractionAudit.objects.get(child=child)
    assert row.step_id == f"{NPC}:hello:greet:NEXT_STEP" and row.input_category == "NPC_HINT"
    stored = json.dumps({f.name: str(getattr(row, f.attname)) for f in row._meta.fields})
    assert QUEST_TITLE not in stored and STAGE_TITLE not in stored  # the audit row holds no text


def test_about_here_is_grounded_in_published_place_titles_only(hybrid, a, fake):
    client, child = a
    model = fake({"spokenText": "This is my bay. Look at the boats!", "safetyDisposition": "ALLOW"})
    give(child, make_quest())
    response = hint(client, child, start(client, child), {"ask": "ABOUT_HERE"})
    assert response.json()["hint"]["source"] == "AI"
    context = sent_context(model)
    assert context["intent"] == "ABOUT_HERE"
    assert context["place"] == {"islandTitle": "Test-Island", "placeTitle": "Test-Bay"}
    assert "quest" not in context  # an active quest stays out of a place answer
    assert "Use only facts given to you" in model.requests[0].system_prompt


def test_a_hint_sees_neither_the_quest_nor_the_place(hybrid, a, fake):
    client, child = a
    model = fake()
    give(child, make_quest())
    response = hint(client, child, start(client, child))
    assert response.json()["ask"] == "HINT"
    context = sent_context(model)
    assert context["intent"] == "HINT"
    assert "quest" not in context and "place" not in context
    assert context["approvedHints"] == [FALLBACK]


def test_next_step_without_an_active_quest_is_unavailable(hybrid, a, fake):
    client, child = a
    model = fake()
    conversation = start(client, child)
    response = hint(client, child, conversation, {"ask": "NEXT_STEP"})
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "dialogue_unavailable"
    # A stage id the quest no longer has is not guessed at either.
    give(child, make_quest(), stage="gone")
    assert hint(client, child, conversation, {"ask": "NEXT_STEP"}).status_code == 409
    assert model.requests == []


def test_another_childs_quest_never_reaches_this_child(hybrid, families, api, fake):
    model = fake()
    give(families.a2, make_quest())  # the sibling's quest
    client, child = api(families.a), families.a1
    conversation = start(client, child)
    offered = [item["ask"] for item in asks(client, child, conversation).json()["asks"]]
    assert "NEXT_STEP" not in offered
    assert hint(client, child, conversation, {"ask": "NEXT_STEP"}).status_code == 409
    assert model.requests == []


def test_a_quest_this_npc_gives_comes_before_a_newer_one(hybrid, a, fake):
    client, child = a
    model = fake()
    give(child, make_quest("pips-quest", title="Pip's Quest"), ago=timedelta(hours=2))
    give(child, make_quest("other-quest", title="Another Quest", giver="someone-else"))
    hint(client, child, start(client, child), {"ask": "NEXT_STEP"})
    assert sent_context(model)["quest"]["title"] == "Pip's Quest"


# --- static fallbacks ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("ask", "expected"),
    [("HINT", FALLBACK), ("NEXT_STEP", QUEST_LINE), ("ABOUT_HERE", PLACE_LINE)],
)
def test_every_ask_has_a_static_fallback_when_ai_is_off(hybrid, a, fake, ask, expected):
    client, child = a
    model = fake()
    give(child, make_quest())
    conversation = start(client, child)
    child.ai_enabled = False
    child.save(update_fields=["ai_enabled"])
    response = hint(client, child, conversation, {"ask": ask})
    assert response.status_code == 200
    assert response.json()["hint"] == {"text": expected, "source": "FALLBACK", "speech": None}
    assert model.requests == [] and not AIInteractionAudit.objects.exists()


@pytest.mark.parametrize(
    ("ask", "expected"),
    [("NEXT_STEP", QUEST_LINE), ("ABOUT_HERE", PLACE_LINE)],
)
def test_a_provider_failure_gives_the_same_static_fallback(hybrid, a, fake, ask, expected):
    client, child = a
    fake(ProviderTimeout())
    give(child, make_quest())
    response = hint(client, child, start(client, child), {"ask": ask})
    assert response.json()["hint"] == {"text": expected, "source": "FALLBACK", "speech": None}
    assert AIInteractionAudit.objects.get().fallback_used is True


def test_unsafe_model_output_for_an_ask_falls_back(hybrid, a, fake):
    client, child = a
    clingy = "You are my best friend. Come back tomorrow!"
    fake({"spokenText": clingy, "safetyDisposition": "ALLOW"})
    give(child, make_quest())
    response = hint(client, child, start(client, child), {"ask": "NEXT_STEP"})
    assert response.json()["hint"] == {"text": QUEST_LINE, "source": "FALLBACK", "speech": None}


def test_a_quest_title_that_breaks_a_copy_rule_gives_the_persona_line(hybrid, a, fake, settings):
    client, child = a
    settings.LAI_AI_PROVIDER = "disabled"
    stages = [{"id": "find", "title": "Come back tomorrow for a reward", "objectives": []}]
    give(child, make_quest(title="Hurry up", stages=stages))
    response = hint(client, child, start(client, child), {"ask": "NEXT_STEP"})
    assert response.json()["hint"] == {"text": FALLBACK, "source": "FALLBACK", "speech": None}


def test_a_long_quest_line_shortens_before_giving_up(hybrid, a, fake, settings):
    client, child = a
    settings.LAI_AI_PROVIDER = "disabled"
    give(child, make_quest(title="A very long quest title " * 4))
    response = hint(client, child, start(client, child), {"ask": "NEXT_STEP"})
    assert response.json()["hint"]["text"] == f"Next on your quest: {STAGE_TITLE}."


def test_a_persona_for_other_bands_still_answers_each_ask_statically(staff, a, fake):
    make_pip(age_bands=["SPROUT"])
    publish(staff)
    client, child = a
    model = fake()
    response = hint(client, child, start(client, child), {"ask": "ABOUT_HERE"})
    assert response.json()["hint"] == {"text": PLACE_LINE, "source": "FALLBACK", "speech": None}
    assert model.requests == []


def test_a_v1_client_posting_an_empty_body_is_unchanged(hybrid, a, fake):
    client, child = a
    fake({"spokenText": AI_LINE, "safetyDisposition": "ALLOW"})
    # Exactly what `npcHintApi.ts` sends today: `{}` as JSON.
    response = hint(client, child, start(client, child), {})
    assert response.status_code == 200
    assert response.json()["hint"]["text"] == AI_LINE and response.json()["ask"] == "HINT"


# --- Pip stays at his placement -----------------------------------------------------------------


def _snapshot(npc_id: str, behavior_type: str | None) -> dict:
    behaviors = {"b": {"type": behavior_type, "parameters": {}}} if behavior_type else {}
    return {
        "behaviors": behaviors,
        "placements": [
            {
                "npcId": npc_id,
                "place": "pirate-builder-bay",
                "placementKey": "cove-pip",
                "behavior": "b" if behavior_type else None,
            }
        ],
    }


@pytest.mark.parametrize("behavior_type", ["follow", "guide", "wander", "patrol", "scripted"])
def test_pip_may_not_use_a_moving_behaviour(behavior_type):
    (problem,) = anchored_problems(_snapshot("pirate-pip", behavior_type))
    assert "pirate-pip" in problem and behavior_type in problem and "cove-pip" in problem


@pytest.mark.parametrize("behavior_type", ["stationary", "reactive", None])
def test_pip_may_stand_still_or_react(behavior_type):
    assert anchored_problems(_snapshot("pirate-pip", behavior_type)) == []


def test_other_characters_may_still_follow():
    assert anchored_problems(_snapshot("np-snowball", "follow")) == []


def test_pip_missing_his_behaviour_profile_is_reported():
    snapshot = _snapshot("pirate-pip", "follow")
    snapshot["behaviors"] = {}
    (problem,) = anchored_problems(snapshot)
    assert "unknown behaviour" in problem


def test_the_seeded_pip_is_stationary_and_a_following_pip_cannot_publish(treasure, staff):
    from io import StringIO

    from django.core.management import call_command

    from apps.npcs import pip_content as pip

    call_command("seed_npc_pip", stdout=StringIO())
    assert anchored_problems(preview().built.snapshot) == []

    NpcBehaviorProfile.objects.filter(key=pip.BEHAVIOR_KEY).update(
        behavior_type="follow",
        parameters={"stopDistance": 2, "speed": 1, "giveUpDistance": 20},
    )
    with pytest.raises(PublishError) as refused:
        publish(staff)
    assert refused.value.code == "invalid"
    assert any(pip.NPC_ID in p and "follow" in p for p in refused.value.problems)


def test_the_hint_route_has_no_field_that_could_move_an_npc(hybrid, a, fake):
    """An answer is words only: no behaviour, position, target or command reaches the client."""
    client, child = a
    fake()
    give(child, make_quest())
    conversation = start(client, child)
    for ask in ("HINT", "NEXT_STEP", "ABOUT_HERE"):
        body = hint(client, child, conversation, {"ask": ask}).json()
        assert set(body) == {"contractVersion", "hint", "ask"}
        assert set(body["hint"]) == {"text", "source", "speech"}
    assert NpcDialogueNode.objects.exists()  # the fixture is intact
