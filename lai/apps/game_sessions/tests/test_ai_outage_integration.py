"""Bedrock unavailable: every live AI route still answers, and play goes on (LAI-AI-24).

Integration level, through the child-scoped HTTP routes with locally signed tokens. Each route's
own failure tests (in `apps/ai/tests`, `apps/npcs/tests` and `test_adventure_director_api.py`)
pin its audit rows and failure categories for one call. This suite asks a different question:
with the provider down for a whole visit, does every AI route keep serving authored words, and
does the gameplay that never depends on AI (sessions, quests, chest challenges, server grading,
rewards) carry on unchanged?

Fake model only: no AWS, no network, no spending. Children from `families` are Pathfinders.
"""

import json

import pytest

from apps.ai.providers import override_model_client
from apps.ai.providers.base import InvalidModelResponse, ProviderError, ProviderTimeout
from apps.ai.providers.fake import FakeModelClient
from apps.game_sessions.models import ChallengeAttempt

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"
CHEST = "cove-chest"
QUEST = "pips-missing-treasure"

COMPANION = {
    "intent": "HINT",
    "templateId": "repair-the-moonlight-bridge",
    "stepSummary": "counting missing bridge planks",
    "authoredBaseText": "Count the gaps in the bridge.",
    "learningObjectiveCode": "counting-sets",
    "hintLevel": 2,
    "sessionId": "amplify-session-1",
    "stepId": "count-planks",
}
TUTOR = {
    "skillId": "counting-sets",
    "templateId": "repair-the-moonlight-bridge",
    "hintLevel": 3,
    "authoredBaseText": "Try touching each gap and counting out loud.",
    "sessionId": "amplify-session-1",
    "stepId": "count-planks",
}
CASTLE_ROOM = "story-hall"
#: The Story Hall's authored events for a Pathfinder. The deterministic default rotates with what
#: this child has already been shown, so a later visit may get another one; all are authored.
CASTLE_AUTHORED = {"lanterns-glow-brighter", "quill-hums-in-hall", "quiet-story-hall"}
ADVENTURE_DEFAULT = "tr-creek-arrival-splash"

#: Ways the provider can be unavailable. Each value builds what a fresh client answers forever.
OUTAGES = {
    "raises": lambda: ProviderError("UNAVAILABLE"),
    "times-out": lambda: ProviderTimeout(),
    "malformed": lambda: InvalidModelResponse(),
    "not-an-object": lambda: "not an object",
}


@pytest.fixture(autouse=True)
def _fresh_ai_state(settings):
    """Clean limiter counters and breaker state, and a per-minute limit that never trips here,
    so a fallback below is the outage's doing and not the rate limiter's."""
    from django.core.cache import cache

    from apps.ai.services import circuit, response_cache

    settings.LAI_AI_CHILD_TURNS_PER_MINUTE = 1_000
    cache.clear()
    response_cache.clear()
    circuit.reset()
    yield
    cache.clear()
    response_cache.clear()
    circuit.reset()


@pytest.fixture
def engine_on(settings):
    """The AI Adventure Engine on for Treasure Rush, with model choice (off by default)."""
    settings.LAI_AI_ADVENTURE_ENGINE_ENABLED = True
    settings.LAI_AI_ADVENTURE_ENGINE_REALMS = ["treasure-rush"]
    settings.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = True
    return settings


@pytest.fixture
def outage():
    """outage(kind) installs a client that fails the same way on every call, and returns it."""
    installed = []

    def install(kind):
        client = FakeModelClient(respond=lambda _request: OUTAGES[kind]())
        context = override_model_client(client)
        context.__enter__()
        installed.append(context)
        return client

    yield install
    for context in reversed(installed):
        context.__exit__(None, None, None)


@pytest.fixture
def provider_disabled(settings):
    """`LAI_AI_PROVIDER=disabled` with no override: the production default."""
    settings.LAI_AI_PROVIDER = "disabled"
    with override_model_client(None):
        yield


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


# --- the AI routes, each with how to read its fallback -------------------------------------------


def companion(client, child):
    response = post(client, f"{base(child)}ai/companion-turns/", COMPANION)
    return response, response.json().get("source")


def tutor(client, child):
    response = post(client, f"{base(child)}ai/tutor-turns/", TUTOR)
    return response, response.json().get("source")


def castle(client, child, visit):
    response = post(
        client, f"{base(child)}castle/director/", {"roomId": CASTLE_ROOM, "visitId": visit}
    )
    body = response.json()
    assert body.get("eventId") in CASTLE_AUTHORED and body.get("lines"), body
    return response, body.get("source")


def adventure(client, child, n):
    signal = {
        "schema": "lai.adventure-signal",
        "version": 1,
        "signalId": f"outage-signal-{n:04d}",
        "realmId": "treasure-rush",
        "adventureId": None,
        "sessionRef": None,
        "type": "area.entered",
        "payload": {"areaId": "creek-landing"},
    }
    response = post(client, f"{base(child)}adventure/director/", signal)
    body = response.json()
    assert (body.get("component") or {}).get("componentId") == ADVENTURE_DEFAULT, body
    return response, body.get("source")


def every_ai_route(client, child, n):
    """One call on every live AI route this app can reach, in a visit-like order."""
    return {
        "companion": companion(client, child),
        "tutor": tutor(client, child),
        "castle-director": castle(client, child, f"00000000-0000-4000-8000-{n:012d}"),
        "adventure-director": adventure(client, child, n),
    }


def assert_all_fallback(results):
    for route, (response, source) in results.items():
        assert response.status_code == 200, (route, response.status_code)
        assert source == "FALLBACK", (route, source)
        text = response.content.decode()
        assert "Traceback" not in text and "UNAVAILABLE" not in text, route


# --- every route, every way the provider can be down ---------------------------------------------


@pytest.mark.parametrize("kind", sorted(OUTAGES))
def test_each_outage_gives_every_ai_route_its_authored_fallback(
    families, api, engine_on, outage, kind
):
    outage(kind)
    assert_all_fallback(every_ai_route(api(families.a), families.a1, 1))


def test_the_disabled_provider_gives_every_ai_route_its_authored_fallback_without_a_call(
    families, api, engine_on, provider_disabled
):
    # No client exists to call: `get_routed_client` returns None for a disabled provider.
    assert_all_fallback(every_ai_route(api(families.a), families.a1, 1))


# --- a whole visit with the provider down ---------------------------------------------------------


def test_a_sustained_outage_opens_the_breaker_and_every_route_keeps_answering(
    families, api, engine_on, outage
):
    """Five transient failures open the breaker (LAI-AI-17 default); after that no route waits on
    the provider at all, and every route still answers with authored words."""
    fake = outage("raises")
    client, child = api(families.a), families.a1
    calls_per_round = []
    for n in range(1, 5):
        assert_all_fallback(every_ai_route(client, child, n))
        calls_per_round.append(len(fake.requests))
    # The provider was tried at first, then the breaker stopped trying.
    assert calls_per_round[0] > 0
    assert calls_per_round[-1] == calls_per_round[-2], calls_per_round


def test_one_familys_outage_fallbacks_never_show_another_child_anything(
    families, api, engine_on, outage
):
    outage("times-out")
    a_results = every_ai_route(api(families.a), families.a1, 1)
    b_results = every_ai_route(api(families.b), families.b1, 2)
    assert_all_fallback(a_results)
    assert_all_fallback(b_results)
    # Authored words only: the same for both children, with nothing child-specific in them.
    for route in ("companion", "tutor"):
        assert a_results[route][0].json()["turn"] == b_results[route][0].json()["turn"], route
    # Cross-family access is still refused during the outage.
    assert (
        post(api(families.b), f"{base(families.a1)}ai/companion-turns/", COMPANION).status_code
        == 404
    )


# --- gameplay never waits on AI -------------------------------------------------------------------


@pytest.mark.parametrize("kind", ["raises", "times-out", "malformed"])
def test_treasure_rush_is_fully_playable_with_the_provider_down(
    treasure, api, engine_on, outage, kind
):
    """Start, accept Pip's quest, a wrong answer, a retry, the right answer: the server grades,
    the chest opens and the quest advances, exactly as with AI on. The AI routes are called in
    between, as the client would, and fall back. No gameplay request calls the model."""
    fake = outage(kind)
    client, child = api(treasure.families.a), treasure.families.a1

    session = post(client, f"{base(child)}regions/{REGION}/session/")
    assert session.status_code in (200, 201)
    session_id = session.json()["sessionId"]
    assert post(client, f"{base(child)}quests/{QUEST}/accept/").status_code in (200, 201)
    assert_all_fallback({"adventure-director": adventure(client, child, 1)})

    calls_before_play = len(fake.requests)
    chest_url = f"{base(child)}sessions/{session_id}/chests/{CHEST}/challenge/"

    first = post(client, chest_url)
    assert first.status_code in (200, 201)
    issued = first.json()
    right = ChallengeAttempt.objects.get(pk=issued["attemptId"]).answer
    wrong = next(c for c in issued["challenge"]["choices"] if c != right)
    missed = post(client, f"{base(child)}attempts/{issued['attemptId']}/answer/", {"answer": wrong})
    assert missed.status_code == 200
    assert missed.json()["correct"] is False and missed.json()["chestOpened"] is False

    retry = post(client, chest_url)
    assert retry.status_code in (200, 201)
    retried = retry.json()
    right = ChallengeAttempt.objects.get(pk=retried["attemptId"]).answer
    opened = post(
        client,
        f"{base(child)}attempts/{retried['attemptId']}/answer/",
        {"answer": right, "hintLevel": 1},
    )
    body = opened.json()
    assert opened.status_code == 200
    assert body["correct"] is True and body["chestOpened"] is True
    assert [update["questId"] for update in body["questUpdates"]] == [QUEST]

    # Not one model call from the whole play loop.
    assert len(fake.requests) == calls_before_play

    # The AI routes still answer after play, and the region state reflects the server's grading.
    assert_all_fallback({"companion": companion(client, child)})
    region = client.get(f"{base(child)}regions/{REGION}/").json()
    assert region["chests"][0]["isOpen"] is True
