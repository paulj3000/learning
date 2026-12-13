"""Back-off between Question Studio chunk attempts (LAI-09, `core/tasks.call_chunk`).

Before this change a throttled, timed-out or unavailable chunk was retried at once. Now, when the
runner supplies `sleep` (the Lambda worker does), the next attempt waits an exponential, capped,
half-jittered time; a bad reply is still retried at once, and a runner without `sleep` (Django's
in-process runners, the inline jobs backend) never waits. Pure functions: no database, no AWS.
"""

from types import SimpleNamespace

import pytest

from apps.jobs.core import tasks
from apps.jobs.core.tasks import (
    BACKOFF_CAP_SECONDS,
    STUDIO_BACKOFF_ON,
    STUDIO_RETRYABLE,
    backoff_seconds,
    call_chunk,
)


class Failure(Exception):
    def __init__(self, category):
        super().__init__()
        self.category = category


def good(n=1):
    return SimpleNamespace(
        output={"questions": [{"stem": str(i)} for i in range(n)]},
        input_tokens=1,
        output_tokens=1,
        guardrail_intervened=False,
        model_id="m",
    )


def scripted(*items):
    queue = list(items)

    def invoke():
        item = queue.pop(0)
        if isinstance(item, BaseException):
            raise item
        return item

    return invoke


def test_backoff_doubles_from_one_second_and_is_capped():
    assert [backoff_seconds(n, lambda: 1.0) for n in (1, 2, 3, 4, 5, 9)] == [
        1.0,
        2.0,
        4.0,
        8.0,
        8.0,
        8.0,
    ]


def test_half_of_each_wait_is_jitter():
    assert [backoff_seconds(n, lambda: 0.0) for n in (1, 2, 4)] == [0.5, 1.0, 4.0]
    assert backoff_seconds(30, lambda: 0.999) < BACKOFF_CAP_SECONDS


def test_only_transient_failures_wait_and_all_of_them_are_retried():
    assert STUDIO_BACKOFF_ON == {"TIMEOUT", "THROTTLED", "UNAVAILABLE"}
    assert STUDIO_BACKOFF_ON <= STUDIO_RETRYABLE


@pytest.mark.parametrize("category", sorted(STUDIO_BACKOFF_ON))
def test_a_transient_failure_waits_before_the_next_attempt(category):
    slept = []
    chunk = call_chunk(
        scripted(Failure(category), Failure(category), good(2)),
        3,
        sleep=slept.append,
        rand=lambda: 1.0,
    )
    assert (chunk["attempts"], chunk["failure"], len(chunk["items"])) == (3, "", 2)
    assert slept == [1.0, 2.0]


@pytest.mark.parametrize("category", ["INVALID_RESPONSE", "TRUNCATED"])
def test_a_bad_reply_is_retried_at_once(category):
    slept = []
    chunk = call_chunk(scripted(Failure(category), good()), 2, sleep=slept.append)
    assert (chunk["attempts"], chunk["failure"]) == (2, "")
    assert slept == []


def test_a_non_retryable_failure_neither_waits_nor_retries():
    slept = []
    chunk = call_chunk(scripted(Failure("REQUEST_REJECTED")), 3, sleep=slept.append)
    assert (chunk["attempts"], chunk["failure"], slept) == (1, "REQUEST_REJECTED", [])


def test_no_wait_after_the_last_attempt():
    slept = []
    chunk = call_chunk(scripted(Failure("THROTTLED"), Failure("THROTTLED")), 2, sleep=slept.append)
    assert (chunk["attempts"], chunk["failure"], len(slept)) == (2, "THROTTLED", 1)


def test_without_sleep_nothing_waits():
    asked = []
    chunk = call_chunk(
        scripted(Failure("THROTTLED"), good()),
        2,
        may_retry=lambda wait_ms: asked.append(wait_ms) or True,
    )
    assert (chunk["attempts"], chunk["failure"], asked) == (2, "", [0])


def test_the_wait_is_offered_to_may_retry_and_a_refusal_stops_without_sleeping():
    slept, asked = [], []
    chunk = call_chunk(
        scripted(Failure("UNAVAILABLE"), good()),
        2,
        may_retry=lambda wait_ms: asked.append(wait_ms) and False,
        sleep=slept.append,
        rand=lambda: 1.0,
    )
    assert asked == [1000]
    assert (chunk["attempts"], chunk["failure"], slept) == (1, "UNAVAILABLE", [])


def payload():
    return {
        "batch_id": "b",
        "chunk_index": 0,
        "want": 1,
        "offset": 0,
        "requested_before": 0,
        "max_attempts": 2,
        "model_id": "m",
        "request": {
            "route": "studio",
            "system_prompt": "s",
            "content": [{"text": "t", "untrusted": False, "guarded": True}],
            "output_schema": {},
            "schema_name": "question_batch",
            "max_output_tokens": 10,
            "temperature": 0.1,
        },
    }


class Ports:
    studio_model_id = "m"
    approved_model_ids = ("m",)
    attempt_budget_ms = 10_000

    def __init__(self, *items, left_ms=None, with_sleep=True):
        self.invoke_model = lambda request: scripted_invoke()
        scripted_invoke = scripted(*items)
        self.slept = []
        if with_sleep:
            self.sleep = self.slept.append
        if left_ms is not None:
            self.time_left_ms = lambda: left_ms


def test_the_task_waits_through_its_ports(monkeypatch):
    monkeypatch.setattr(tasks.random, "random", lambda: 0.0)
    ports = Ports(Failure("THROTTLED"), good(), left_ms=60_000)
    chunk = tasks.studio_generate_chunk(payload(), ports)
    assert (chunk["attempts"], chunk["failure"], ports.slept) == (2, "", [0.5])


def test_the_wait_counts_against_the_remaining_time(monkeypatch):
    monkeypatch.setattr(tasks.random, "random", lambda: 1.0)  # a 1 s wait
    # 10.5 s left: a whole attempt (10 s) fits, the wait and an attempt (11 s) do not.
    ports = Ports(Failure("TIMEOUT"), good(), left_ms=10_500)
    chunk = tasks.studio_generate_chunk(payload(), ports)
    assert (chunk["attempts"], chunk["failure"], ports.slept) == (1, "TIMEOUT", [])


def test_inline_ports_without_sleep_retry_at_once():
    ports = Ports(Failure("THROTTLED"), good(), with_sleep=False)
    chunk = tasks.studio_generate_chunk(payload(), ports)
    assert (chunk["attempts"], chunk["failure"]) == (2, "")
