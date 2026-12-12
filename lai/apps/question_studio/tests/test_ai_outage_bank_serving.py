"""Question Studio runtime serving with the model provider down (LAI-AI-24).

`test_adaptive.py` proves, at the service level, that choosing a bank question and its hint never
touches a model. This is the same promise end to end over HTTP, during an outage: a chest that
draws from an enabled pool still serves a reviewed bank question with its safe hint, the server
still grades the answer, a wrong answer still eases the retry, and the chest opens, with not one
model call. Fake or disabled provider only: no AWS, no network, no spending.
"""

import json

import pytest

from apps.ai.providers import override_model_client
from apps.ai.providers.base import ProviderError, ProviderTimeout
from apps.ai.providers.fake import FakeModelClient
from apps.game_sessions.models import ChallengeAttempt

from .test_adaptive import CHEST, REGION, explorer, ladder

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def failing_client(error):
    return FakeModelClient(respond=lambda _request: error())


@pytest.fixture(params=["raises", "times-out", "disabled"])
def provider_down(request, settings):
    """The provider unavailable in each way it can be; yields the client (None when disabled)."""
    if request.param == "disabled":
        settings.LAI_AI_PROVIDER = "disabled"
        with override_model_client(None):
            yield None
        return
    error = {"raises": lambda: ProviderError("UNAVAILABLE"), "times-out": ProviderTimeout}
    client = failing_client(error[request.param])
    with override_model_client(client):
        yield client


@pytest.mark.usefixtures("objective")
def test_a_bank_chest_is_served_graded_and_opened_while_the_provider_is_down(
    treasure, reviewer, publisher, api, provider_down
):
    ladder(reviewer, publisher, easy=3, medium=0, hard=0)
    child = explorer(treasure)
    client = api(treasure.families.a)
    root = f"/api/v1/children/{child.pk}/"

    session_id = post(client, f"{root}regions/{REGION}/session/").json()["sessionId"]
    chest_url = f"{root}sessions/{session_id}/chests/{CHEST}/challenge/"

    first = post(client, chest_url)
    assert first.status_code in (200, 201)
    issued = first.json()
    attempt = ChallengeAttempt.objects.get(pk=issued["attemptId"])
    assert attempt.source == "BANK"
    # The reviewed hint is served, never the answer.
    assert issued["hints"] == ["Count in sixes."]
    assert "answer" not in issued["challenge"]

    wrong = next(c for c in issued["challenge"]["choices"] if c != attempt.answer)
    missed = post(client, f"{root}attempts/{issued['attemptId']}/answer/", {"answer": wrong})
    assert missed.status_code == 200 and missed.json()["correct"] is False

    retry = post(client, chest_url).json()
    retried = ChallengeAttempt.objects.get(pk=retry["attemptId"])
    assert retried.source == "BANK"
    opened = post(
        client,
        f"{root}attempts/{retry['attemptId']}/answer/",
        {"answer": retried.answer, "hintLevel": 1},
    )
    assert opened.status_code == 200
    assert opened.json()["correct"] is True and opened.json()["chestOpened"] is True

    if provider_down is not None:
        assert provider_down.requests == []  # serving and grading never asked the model
