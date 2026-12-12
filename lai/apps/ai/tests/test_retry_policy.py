"""The live-turn retry policy (`providers/retry.py`): one fallback on a retryable failure only,
per-target circuit breakers in the router, and the Studio policy kept a superset. Fake providers
only; nothing reaches a network.
"""

import time

import pytest

from apps.ai.models import AIInteractionAudit
from apps.ai.providers.base import (
    RETRYABLE_CATEGORIES,
    InvalidModelResponse,
    ProviderError,
    ProviderTimeout,
)
from apps.ai.providers.fake import GUARDRAIL_BLOCK, FakeModelClient
from apps.ai.providers.retry import LIVE_TURN
from apps.ai.providers.routing import MAX_TARGETS, CircuitOpen
from apps.ai.services import circuit
from apps.ai.tests.test_cost_controls import companion, routed_per_turn  # noqa: F401 - fixture
from apps.ai.tests.test_provider_routing import TURN, request, routed
from apps.jobs.core.tasks import STUDIO_RETRYABLE


@pytest.fixture
def breaker(settings):
    """The real breaker, opening on the first transient failure."""
    settings.LAI_AI_BREAKER_FAILURES = 1
    return circuit


def with_breaker(primary, secondary):
    client = routed(primary, secondary)
    client.breaker = circuit
    return client


# --- the policy itself -------------------------------------------------------------------------


def test_the_live_turn_policy_is_one_call_per_target_and_one_fallback():
    assert LIVE_TURN.app_attempts_per_target == 1
    assert LIVE_TURN.max_targets == MAX_TARGETS == 2
    assert LIVE_TURN.retry_on == RETRYABLE_CATEGORIES == {"THROTTLED", "UNAVAILABLE", "TIMEOUT"}


@pytest.mark.parametrize(
    "category",
    [
        "ACCESS_DENIED",
        "CONFIGURATION",
        "REQUEST_REJECTED",
        "TRUNCATED",
        "INVALID_RESPONSE",
        "UNKNOWN",
        "CIRCUIT_OPEN",
    ],
)
def test_other_failures_never_move_on_to_the_fallback(category):
    assert not LIVE_TURN.moves_on(category)


def test_the_studio_policy_retries_at_least_what_live_turns_fall_back_on():
    assert LIVE_TURN.retry_on <= STUDIO_RETRYABLE
    assert STUDIO_RETRYABLE - LIVE_TURN.retry_on == {"INVALID_RESPONSE", "TRUNCATED"}


# --- the router with per-target breakers -------------------------------------------------------


def test_a_failing_primary_trips_its_own_breaker_even_when_the_fallback_answers(breaker):
    primary = FakeModelClient([ProviderError("THROTTLED")])
    secondary = FakeModelClient([TURN, TURN])
    assert with_breaker(primary, secondary).invoke(request()).output == TURN
    assert circuit.is_open(primary) and not circuit.is_open(secondary)
    # The next turn (a new routed client, as in production) goes straight to the fallback.
    client = with_breaker(primary, secondary)
    assert client.invoke(request()).output == TURN
    assert client.fell_back
    assert len(primary.requests) == 1 and len(secondary.requests) == 2


def test_without_a_breaker_the_router_skips_and_records_nothing(breaker):
    primary = FakeModelClient([ProviderError("THROTTLED")])
    assert routed(primary, FakeModelClient([TURN])).invoke(request()).output == TURN
    assert not circuit.is_open(primary)


def test_every_target_open_makes_no_call(breaker):
    primary, secondary = FakeModelClient([TURN]), FakeModelClient([TURN])
    circuit.record(primary, "TIMEOUT")
    circuit.record(secondary, "TIMEOUT")
    client = with_breaker(primary, secondary)
    assert client.all_open()
    with pytest.raises(CircuitOpen) as raised:
        client.invoke(request())
    assert raised.value.category == "CIRCUIT_OPEN"
    assert primary.requests == secondary.requests == []


def test_an_open_primary_with_no_time_left_for_the_fallback_makes_no_call(breaker):
    primary, secondary = FakeModelClient([TURN]), FakeModelClient([TURN])
    circuit.record(primary, "TIMEOUT")
    client = with_breaker(primary, secondary)
    with pytest.raises(CircuitOpen):
        client.invoke(request(deadline=time.monotonic() - 1))
    assert secondary.requests == []
    assert client.served_by.client is primary


def test_an_open_primary_and_a_failing_fallback_report_the_fallbacks_failure(breaker):
    primary = FakeModelClient([TURN])
    circuit.record(primary, "TIMEOUT")
    secondary = FakeModelClient([ProviderError("UNAVAILABLE")])
    client = with_breaker(primary, secondary)
    with pytest.raises(ProviderError) as raised:
        client.invoke(request())
    assert raised.value.category == "UNAVAILABLE"
    assert client.served_by.client is secondary
    assert circuit.is_open(secondary)


def test_a_failing_primary_and_an_open_fallback_report_the_primarys_failure(breaker):
    secondary = FakeModelClient([TURN])
    circuit.record(secondary, "TIMEOUT")
    primary = FakeModelClient([ProviderTimeout()])
    client = with_breaker(primary, secondary)
    with pytest.raises(ProviderTimeout):
        client.invoke(request())
    assert client.served_by.client is primary and secondary.requests == []


@pytest.mark.parametrize("answer", [InvalidModelResponse(), GUARDRAIL_BLOCK])
def test_any_answer_counts_as_an_answer_and_is_never_shopped(settings, answer):
    settings.LAI_AI_BREAKER_FAILURES = 2
    primary, secondary = FakeModelClient([answer]), FakeModelClient([TURN])
    circuit.record(primary, "TIMEOUT")  # one earlier failure
    client = with_breaker(primary, secondary)
    if isinstance(answer, Exception):
        with pytest.raises(InvalidModelResponse):
            client.invoke(request())
    else:
        assert client.invoke(request()).guardrail_intervened
    assert secondary.requests == []
    # The answer cleared the failure count: one more timeout does not open the breaker.
    circuit.record(primary, "TIMEOUT")
    assert not circuit.is_open(primary)


def test_a_non_retryable_failure_is_recorded_but_does_not_trip_or_fall_back(breaker):
    primary = FakeModelClient([ProviderError("ACCESS_DENIED")])
    secondary = FakeModelClient([TURN])
    with pytest.raises(ProviderError):
        with_breaker(primary, secondary).invoke(request())
    assert not circuit.is_open(primary) and secondary.requests == []


# --- the pipeline ------------------------------------------------------------------------------


@pytest.mark.django_db
def test_turns_go_straight_to_the_fallback_while_the_primarys_breaker_is_open(
    families,
    api,
    settings,
    routed_per_turn,  # noqa: F811
):
    settings.LAI_AI_BREAKER_FAILURES = 2
    primary = FakeModelClient([ProviderError("THROTTLED")] * 5)
    secondary = FakeModelClient()
    routed_per_turn(primary, secondary)
    sources = [companion(api, families.a, families.a1).json()["source"] for _ in range(4)]
    assert sources == ["AI"] * 4
    assert len(primary.requests) == 2  # then its breaker is open and it is skipped
    assert len(secondary.requests) == 4
    rows = AIInteractionAudit.objects.order_by("created_at", "id")
    assert all(row.failure_category == "" and not row.fallback_used for row in rows)


@pytest.mark.django_db
def test_a_turn_is_circuit_open_only_when_every_target_is_open(
    families,
    api,
    settings,
    routed_per_turn,  # noqa: F811
):
    settings.LAI_AI_BREAKER_FAILURES = 1
    primary = FakeModelClient([ProviderTimeout()] * 3)
    secondary = FakeModelClient([ProviderTimeout()] * 3)
    routed_per_turn(primary, secondary)
    first = companion(api, families.a, families.a1).json()
    second = companion(api, families.a, families.a1).json()
    assert first["source"] == second["source"] == "FALLBACK"
    assert len(primary.requests) == len(secondary.requests) == 1
    rows = AIInteractionAudit.objects.order_by("created_at", "id")
    assert [row.failure_category for row in rows] == ["TIMEOUT", "CIRCUIT_OPEN"]
