"""NPC hints and asks through a sustained provider outage (LAI-AI-24).

`test_ai_hint_api.py` and `test_ai_context_npcs.py` pin, for one call, that each failure gives the
persona's or the ask's static fallback and the right audit row. This is the visit-long view:
with the provider down for many turns, every ask keeps answering with the same authored words,
the circuit breaker stops the provider being tried at all, the conversation cursor never moves,
and no progress, quest, inventory or session row changes. Fake or disabled provider only.
"""

from __future__ import annotations

import pytest

from apps.ai.providers import override_model_client
from apps.ai.providers.base import ProviderError

from . import test_ai_hint_api as hint_api
from .test_ai_context_npcs import PLACE_LINE, QUEST_LINE, give, make_quest
from .test_ai_hint_api import FALLBACK, cursor, gameplay_counts, hint, start

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

# The hint route's fixtures, shared by name.
fake = hint_api.fake
staff = hint_api.staff
hybrid = hint_api.hybrid
a = hint_api.a

EXPECTED = {"HINT": FALLBACK, "NEXT_STEP": QUEST_LINE, "ABOUT_HERE": PLACE_LINE}


@pytest.fixture(autouse=True)
def _fresh_ai_state(settings):
    from django.core.cache import cache

    from apps.ai.services import circuit, response_cache

    settings.LAI_AI_CHILD_TURNS_PER_MINUTE = 1_000  # so a fallback here is the outage's doing
    cache.clear()
    response_cache.clear()
    circuit.reset()
    yield
    cache.clear()
    response_cache.clear()
    circuit.reset()


def test_a_sustained_outage_keeps_every_ask_answering_and_stops_calling_the_provider(
    hybrid, a, fake
):
    client, child = a
    model = fake(respond=lambda _request: ProviderError("UNAVAILABLE"))
    give(child, make_quest())
    conversation = start(client, child)
    before_counts, before_cursor = gameplay_counts(), cursor(child)

    calls_per_round = []
    for _ in range(4):
        for ask, expected in EXPECTED.items():
            response = hint(client, child, conversation, {"ask": ask})
            assert response.status_code == 200, (ask, response.status_code)
            assert response.json()["hint"] == {
                "text": expected,
                "source": "FALLBACK",
                "speech": None,
            }
        # The original v1 hint request (no ask) answers the same way.
        legacy = hint(client, child, conversation)
        assert legacy.status_code == 200 and legacy.json()["hint"]["text"] == FALLBACK
        calls_per_round.append(len(model.requests))

    assert calls_per_round[0] > 0  # the provider was tried at first
    assert calls_per_round[-1] == calls_per_round[-2], calls_per_round  # then the breaker held
    assert gameplay_counts() == before_counts
    assert cursor(child) == before_cursor


def test_with_the_provider_disabled_every_ask_answers_without_a_call(hybrid, a, settings):
    client, child = a
    settings.LAI_AI_PROVIDER = "disabled"
    give(child, make_quest())
    with override_model_client(None):
        conversation = start(client, child)
        for ask, expected in EXPECTED.items():
            response = hint(client, child, conversation, {"ask": ask})
            assert response.status_code == 200
            assert response.json()["hint"] == {
                "text": expected,
                "source": "FALLBACK",
                "speech": None,
            }
