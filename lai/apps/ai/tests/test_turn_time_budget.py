"""The total time budget per AI turn (`providers/deadline.py`): the Bedrock client's attempt plan,
the router's fallback check and the pipeline's handling, with stubbed AWS and fake providers only.

Nothing here reaches a network or sleeps: deadlines are set relative to `time.monotonic()`, and
the Bedrock runtime is a stub.
"""

import json
import time

import pytest
from django.test import override_settings

from apps.ai.models import AIInteractionAudit
from apps.ai.providers import deadline, override_model_client
from apps.ai.providers.base import ProviderError, ProviderTimeout
from apps.ai.providers.bedrock import BedrockModelClient, worst_case_seconds
from apps.ai.providers.deadline import TurnBudgetExceeded
from apps.ai.providers.fake import FakeModelClient
from apps.ai.services import pipeline
from apps.ai.tests.test_provider_routing import TURN, post, routed
from apps.ai.tests.test_providers import Runtime, bedrock, converse_response, request


def in_seconds(seconds: float) -> float:
    return time.monotonic() + seconds


def ok():
    return converse_response(json.dumps(TURN))


# --- the budget setting ------------------------------------------------------------------------


def test_the_default_budget_keeps_the_default_bedrock_call_whole():
    assert deadline.budget_seconds() == 40
    # LAI_AI_TIMEOUT_SECONDS=10 and LAI_AI_MAX_ATTEMPTS=2 are the defaults.
    assert worst_case_seconds(10, 2) <= deadline.budget_seconds()


@pytest.mark.parametrize("value", [4, 121, 0, -1, True, "40", None])
def test_an_out_of_range_budget_fails_closed(value):
    from django.core.exceptions import ImproperlyConfigured

    with override_settings(LAI_AI_TURN_BUDGET_SECONDS=value), pytest.raises(ImproperlyConfigured):
        deadline.budget_seconds()


def test_remaining_is_never_negative_and_none_without_a_deadline():
    assert deadline.remaining(None) is None
    assert deadline.remaining(100.0, now=150.0) == 0.0
    assert deadline.remaining(100.0, now=97.5) == 2.5


# --- Bedrock: attempts are planned within what is left -----------------------------------------


def test_worst_case_counts_connect_read_and_the_largest_backoff():
    # Per attempt: connect (read timeout capped at 5 s) plus read. Back-off before retry n is at
    # most min(2 ** (n - 1), 20) s plus 5 s for x-amz-retry-after.
    assert worst_case_seconds(10, 1) == 15
    assert worst_case_seconds(10, 2) == 2 * 15 + (1 + 5)
    assert worst_case_seconds(10, 3) == 3 * 15 + (1 + 5) + (2 + 5)
    assert worst_case_seconds(3, 1) == 6
    assert bedrock().minimum_call_seconds == 15


def test_without_a_deadline_the_configured_attempts_are_unchanged():
    client = bedrock(max_attempts=3)
    assert client.plan(request(), cold=False) == (False, 3)


@pytest.mark.parametrize(
    ("left", "attempts"),
    [(100, 3), (58.5, 3), (57, 2), (36.5, 2), (35, 1), (15.5, 1)],
)
def test_attempts_are_lowered_until_their_worst_case_fits(left, attempts):
    client = bedrock(max_attempts=3)
    assert client.plan(request(deadline=in_seconds(left)), cold=False) == (False, attempts)


def test_no_call_is_made_when_one_attempt_does_not_fit():
    runtime = Runtime(ok())
    client = bedrock(runtime)
    with pytest.raises(TurnBudgetExceeded) as raised:
        client.invoke(request(deadline=in_seconds(14)))
    assert raised.value.category == "TIMEOUT"
    assert runtime.calls == []
    assert not client.is_warm("companion_turn")


def test_an_expired_deadline_makes_no_call():
    runtime = Runtime(ok())
    with pytest.raises(TurnBudgetExceeded):
        bedrock(runtime).invoke(request(deadline=time.monotonic() - 1))
    assert runtime.calls == []


def test_a_first_call_that_does_not_fit_is_made_as_a_normal_call():
    client = bedrock(first_call_timeout_seconds=30)
    assert worst_case_seconds(30, 1) == 35
    assert client.plan(request(deadline=in_seconds(40)), cold=True) == (True, 1)
    assert client.plan(request(deadline=in_seconds(20)), cold=True) == (False, 1)
    with pytest.raises(TurnBudgetExceeded):
        client.plan(request(deadline=in_seconds(10)), cold=True)


def test_fewer_attempts_use_their_own_sdk_client_built_once(monkeypatch):
    built = []

    def build(self, read_timeout, attempts):
        built.append((read_timeout, attempts))
        return Runtime(ok())

    monkeypatch.setattr(BedrockModelClient, "_build_runtime", build)
    client = bedrock(client=None, max_attempts=2)
    client._client = None  # the factory default: no injected runtime
    client._injected = False
    for _ in range(2):
        assert client.invoke(request(deadline=in_seconds(20))).output == TURN
    assert built == [(10, 1)]
    client.invoke(request(deadline=in_seconds(100)))
    assert built == [(10, 1), (10, 2)]


def test_an_injected_runtime_serves_a_lowered_attempt_count():
    runtime = Runtime(ok())
    assert bedrock(runtime).invoke(request(deadline=in_seconds(20))).output == TURN
    assert len(runtime.calls) == 1


def test_the_deadline_never_reaches_the_converse_arguments():
    client = bedrock()
    arguments = json.dumps(client.converse_arguments(request(deadline=in_seconds(20))))
    assert "deadline" not in arguments.lower()


# --- routing: the fallback target only when it still fits --------------------------------------


def test_with_time_left_a_retryable_failure_still_falls_back():
    primary, secondary = FakeModelClient([ProviderError("THROTTLED")]), FakeModelClient([TURN])
    client = routed(primary, secondary)
    assert client.invoke(request(deadline=in_seconds(30))).output == TURN
    assert client.fell_back


def test_a_spent_budget_skips_the_fallback_and_keeps_the_first_error():
    secondary = FakeModelClient([TURN])
    client = routed(FakeModelClient([ProviderTimeout()]), secondary)
    with pytest.raises(ProviderTimeout):
        client.invoke(request(deadline=time.monotonic() - 1))
    assert secondary.requests == []
    assert not client.fell_back


def test_the_fallback_is_skipped_when_its_shortest_call_does_not_fit():
    secondary = FakeModelClient([TURN])
    secondary.minimum_call_seconds = 15  # as a Bedrock client with a 10 s timeout reports
    client = routed(FakeModelClient([ProviderError("UNAVAILABLE")]), secondary)
    with pytest.raises(ProviderError) as raised:
        client.invoke(request(deadline=in_seconds(10)))
    assert raised.value.category == "UNAVAILABLE"
    assert secondary.requests == []


def test_a_fallback_that_runs_out_of_time_reports_the_first_targets_failure():
    primary = FakeModelClient([ProviderError("THROTTLED")])
    client = routed(primary, FakeModelClient([TurnBudgetExceeded()]))
    with pytest.raises(ProviderError) as raised:
        client.invoke(request(deadline=in_seconds(30)))
    assert raised.value.category == "THROTTLED"
    assert not isinstance(raised.value, TurnBudgetExceeded)
    assert client.served_by.client is primary


def test_without_a_deadline_routing_is_unchanged():
    client = routed(FakeModelClient([ProviderTimeout()]), FakeModelClient([TURN]))
    assert client.invoke(request()).output == TURN


# --- the pipeline ------------------------------------------------------------------------------


@pytest.mark.postgres
@pytest.mark.django_db
def test_every_turn_request_carries_the_deadline_from_the_start_of_the_turn(
    families, api, fake_model
):
    client = fake_model(TURN)
    before = time.monotonic()
    response = post(api(families.a), families.a1)
    after = time.monotonic()
    assert response.json()["source"] == "AI"
    sent = client.requests[0].deadline
    assert before + 40 <= sent <= after + 40


@pytest.mark.postgres
@pytest.mark.django_db
def test_an_out_of_range_budget_is_a_configuration_fallback_with_no_call(families, api, fake_model):
    client = fake_model(TURN)
    with override_settings(LAI_AI_TURN_BUDGET_SECONDS=1):
        response = post(api(families.a), families.a1)
    assert response.json()["source"] == "FALLBACK"
    assert client.requests == []
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert row.failure_category == "CONFIGURATION"


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_turn_with_no_time_for_one_bedrock_attempt_makes_no_call_and_charges_nothing(
    families, api, monkeypatch
):
    charged, recorded = [], []
    monkeypatch.setattr(pipeline.usage, "charge", lambda *a, **k: charged.append(k))
    monkeypatch.setattr(pipeline.circuit, "record", lambda *a, **k: recorded.append(a))
    runtime = Runtime(ok())
    # A 5 s budget cannot hold one 10 s attempt (15 s with its connect timeout).
    with (
        override_settings(LAI_AI_TURN_BUDGET_SECONDS=5),
        override_model_client(bedrock(runtime)),
    ):
        response = post(api(families.a), families.a1)
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert runtime.calls == []
    assert charged == [] and recorded == []
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert row.failure_category == "TIMEOUT" and row.fallback_used
    assert row.provider == "bedrock"


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_bedrock_turn_within_the_budget_is_served_and_charged(families, api, monkeypatch):
    charged = []
    monkeypatch.setattr(pipeline.usage, "charge", lambda *a, **k: charged.append(k["tokens"]))
    runtime = Runtime(ok())
    with override_model_client(bedrock(runtime)):
        response = post(api(families.a), families.a1)
    assert response.json()["source"] == "AI"
    assert len(runtime.calls) == 1
    assert charged == [160]


# --- the Lambda worker vendors base.py, bedrock.py and structured.py only ----------------------


def test_the_vendored_provider_modules_import_nothing_outside_the_vendored_set():
    """`lambda/build.py` copies these three files into the Studio worker, which has no Django:
    a relative import of any other module (deadline.py imports Django) breaks the package."""
    import ast
    from pathlib import Path

    providers = Path(deadline.__file__).parent
    vendored = {"base", "bedrock", "structured"}
    for name in vendored:
        tree = ast.parse((providers / f"{name}.py").read_text())
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.level:
                assert node.module in vendored, f"{name}.py imports .{node.module}"
            if isinstance(node, ast.ImportFrom | ast.Import) and not getattr(node, "level", 0):
                modules = [node.module] if isinstance(node, ast.ImportFrom) else []
                modules += [alias.name for alias in getattr(node, "names", [])]
                assert not any(str(m).startswith(("django", "apps")) for m in modules if m)
