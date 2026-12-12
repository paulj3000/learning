"""LAI-10's #379 review follow-ups (docs/engineering/ai-engine-completion-evidence.md section 3):
one probe at a time for a recovering target, and a privacy refusal on the fallback never masking
the primary's real failure. Fake providers only; nothing reaches a network.
"""

import time
from unittest import mock

import pytest

from apps.ai.providers.base import ProviderError
from apps.ai.providers.fake import FakeModelClient
from apps.ai.providers.mock import MockChatModelClient
from apps.ai.providers.privacy import PrivacyReviewError
from apps.ai.providers.routing import CircuitOpen
from apps.ai.services import circuit
from apps.ai.tests.test_provider_routing import TURN, local_spec, mock_spec, request, routed


@pytest.fixture
def breaker(settings):
    settings.LAI_AI_BREAKER_FAILURES = 1
    settings.LAI_AI_BREAKER_OPEN_SECONDS = 30
    return circuit


def recovering(client):
    """A breaker that opened long enough ago that its pause is over: the next call is a probe."""
    circuit.record(client, "TIMEOUT", now=time.monotonic() - 100)
    assert not circuit.is_open(client)


# --- one probe at a time -----------------------------------------------------------------------


def test_only_one_turn_probes_a_recovering_target(breaker):
    client = FakeModelClient()
    recovering(client)
    assert circuit.acquire(client)  # this turn probes
    assert not circuit.acquire(client)  # concurrent turns do not
    assert not circuit.is_open(client)  # looking does not take the probe


def test_the_probes_outcome_ends_the_gate(breaker):
    client = FakeModelClient()
    recovering(client)
    assert circuit.acquire(client)
    circuit.record(client, None)  # the probe succeeded: closed again
    assert circuit.acquire(client) and circuit.acquire(client)


def test_a_failed_probe_reopens_at_once(breaker):
    client = FakeModelClient()
    recovering(client)
    assert circuit.acquire(client)
    circuit.record(client, "THROTTLED")
    assert circuit.is_open(client) and not circuit.acquire(client)


def test_a_non_transient_outcome_ends_the_probe_without_closing(breaker):
    client = FakeModelClient()
    recovering(client)
    assert circuit.acquire(client)
    circuit.record(client, "ACCESS_DENIED")
    assert circuit.acquire(client)  # a new probe may go


def test_an_unrecorded_probe_holds_the_gate_only_for_the_lease(breaker):
    client = FakeModelClient()
    recovering(client)
    now = time.monotonic()
    assert circuit.acquire(client, now=now)
    assert not circuit.acquire(client, now=now + 29)
    assert circuit.acquire(client, now=now + 31)


def test_a_closed_or_disabled_breaker_always_acquires(settings):
    client = FakeModelClient()
    assert circuit.acquire(client) and circuit.acquire(client)
    settings.LAI_AI_BREAKER_FAILURES = 0
    circuit.record(client, "TIMEOUT")
    assert circuit.acquire(client)


def test_the_router_sends_concurrent_turns_to_the_fallback_while_a_probe_is_in_flight(breaker):
    primary, secondary = FakeModelClient([TURN]), FakeModelClient([TURN])
    recovering(primary)
    assert circuit.acquire(primary)  # another turn's probe, still in flight
    client = routed(primary, secondary)
    client.breaker = circuit
    assert not client.all_open()  # the pipeline's look does not refuse the turn
    assert client.invoke(request()).output == TURN
    assert client.fell_back and primary.requests == []


def test_with_no_fallback_a_turn_behind_a_probe_is_circuit_open(breaker):
    primary = FakeModelClient([TURN])
    recovering(primary)
    assert circuit.acquire(primary)
    client = routed(primary, FakeModelClient())
    client.targets = client.targets[:1]
    client.breaker = circuit
    with pytest.raises(CircuitOpen):
        client.invoke(request())
    assert primary.requests == []


# --- a privacy refusal on the fallback ---------------------------------------------------------


def test_a_privacy_refusal_on_the_fallback_keeps_the_primarys_failure():
    primary = FakeModelClient([ProviderError("THROTTLED")])
    external = MockChatModelClient()
    client = routed(primary, external, local_spec("primary"), mock_spec(external))
    with (
        mock.patch("apps.ai.providers.privacy.review", side_effect=PrivacyReviewError()),
        pytest.raises(ProviderError) as raised,
    ):
        client.invoke(request())
    assert raised.value.category == "THROTTLED"
    assert not isinstance(raised.value, PrivacyReviewError)
    assert client.served_by.client is primary
    assert external.payloads == []


def test_a_privacy_refusal_with_no_earlier_call_is_still_reported(breaker):
    primary = FakeModelClient([TURN])
    circuit.record(primary, "TIMEOUT")  # open: skipped without a call
    external = MockChatModelClient()
    client = routed(primary, external, local_spec("primary"), mock_spec(external))
    client.breaker = circuit
    with (
        mock.patch("apps.ai.providers.privacy.review", side_effect=PrivacyReviewError()),
        pytest.raises(PrivacyReviewError),
    ):
        client.invoke(request())
    assert primary.requests == [] and external.payloads == []


# --- LAI-10 #394 note: a probe taken without a call is released at once ----------------------


def test_release_gives_back_an_unused_probe(breaker):
    client = FakeModelClient()
    recovering(client)
    assert circuit.acquire(client)
    circuit.release(client)
    assert circuit.acquire(client)  # the next turn may probe now, not after the lease


def test_a_privacy_refusal_releases_the_probe(breaker):
    external = MockChatModelClient()
    recovering(external)
    client = routed(FakeModelClient([TURN]), external, mock_spec(external), local_spec("second"))
    client.breaker = circuit
    with (
        mock.patch("apps.ai.providers.privacy.review", side_effect=PrivacyReviewError()),
        pytest.raises(PrivacyReviewError),
    ):
        client.invoke(request())
    assert external.payloads == []
    assert circuit.acquire(external)


def test_a_spent_budget_releases_the_probe(breaker):
    from apps.ai.providers.base import TurnBudgetExceeded

    primary = FakeModelClient([TURN])
    recovering(primary)
    client = routed(primary, FakeModelClient([TURN]))
    client.breaker = circuit
    with (
        mock.patch.object(primary, "invoke", side_effect=TurnBudgetExceeded()),
        pytest.raises(TurnBudgetExceeded),
    ):
        client.invoke(request())
    assert circuit.acquire(primary)
