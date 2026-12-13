"""LAI-AI-17: a short local load test of the AI turn path, fake provider only.

Concurrent child-scoped HTTP turns (companion and castle director) from several threads, each
with its own database connection, as gunicorn workers would. It checks that under load every
turn is answered, audited once and charged exactly, and that the limits and the circuit breaker
still hold. Each test prints one summary line (run with `-s` to see it). The fake model answers
at once, so the timings measure Django's own overhead, not a provider's: they are a local
baseline, never a capacity figure, and nothing asserts on them. No AWS, no network, no spend.
"""

import json
import statistics
import threading
import time
import uuid

import pytest
from django.db import connection

from apps.ai.models import AIInteractionAudit, AIUsageCounter, UsageScope
from apps.ai.providers.base import ProviderTimeout

pytestmark = [pytest.mark.postgres]

FAKE_TOKENS = 30  # FakeModelClient reports 10 input + 20 output tokens per answer
WORKERS_PER_CHILD = 2
TURNS_PER_WORKER = 25


def _turn(client, child, n):
    """Alternate the companion and the castle director, the two busiest AI routes."""
    if n % 2:
        return client.post(
            f"/api/v1/children/{child.pk}/castle/director/",
            json.dumps({"roomId": "story-hall", "visitId": str(uuid.uuid4())}),
            content_type="application/json",
        )
    return client.post(
        f"/api/v1/children/{child.pk}/ai/companion-turns/",
        json.dumps({"intent": "HINT", "templateId": "bridge", "stepSummary": "counting planks"}),
        content_type="application/json",
    )


def _run(api, pairs):
    """Every (parent, child) pair gets WORKERS_PER_CHILD threads, released together."""
    jobs = [(parent, child) for parent, child in pairs for _ in range(WORKERS_PER_CHILD)]
    barrier = threading.Barrier(len(jobs))
    results, errors, lock = [], [], threading.Lock()

    def work(parent, child):
        client = api(parent)
        try:
            barrier.wait()
            for n in range(TURNS_PER_WORKER):
                started = time.perf_counter()
                response = _turn(client, child, n)
                elapsed = time.perf_counter() - started
                with lock:
                    results.append((child.pk, response.status_code, response.content, elapsed))
        except Exception as error:  # noqa: BLE001
            with lock:
                errors.append(error)
        finally:
            connection.close()

    threads = [threading.Thread(target=work, args=job) for job in jobs]
    started = time.perf_counter()
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=120)
    wall = time.perf_counter() - started
    assert errors == [] and not any(thread.is_alive() for thread in threads)
    return results, wall


def _summary(name, results, wall):
    times = sorted(r[3] * 1000 for r in results)
    p95 = times[max(0, round(len(times) * 0.95) - 1)]
    print(
        f"\n[load] {name}: {len(results)} turns, {len(results) / wall:.0f} turns/s, "
        f"p50 {statistics.median(times):.0f} ms, p95 {p95:.0f} ms, max {times[-1]:.0f} ms"
    )


def _pairs(families):
    return [
        (families.a, families.a1),
        (families.a, families.a2),
        (families.b, families.b1),
        (families.b, families.b2),
    ]


def _child_tokens(child):
    row = AIUsageCounter.objects.filter(
        scope=UsageScope.CHILD_TOKENS, subject=f"child:{child.pk}"
    ).first()
    return row.count if row else 0


@pytest.mark.django_db(transaction=True)
def test_concurrent_turns_are_answered_audited_and_charged_exactly(
    families, api, fake_model, settings, frozen_limiter_clock
):
    """200 turns from 8 threads, 50 per child, against a 30-a-minute child limit (one window:
    the limiter clock is frozen). Every turn is a 200 with a closed source, audited once; no
    child is ever given more than its limit of model calls; every call is charged exactly."""
    limit = 30
    settings.LAI_AI_CHILD_TURNS_PER_MINUTE = limit
    settings.LAI_AI_CHILD_TURNS_PER_DAY = 1000
    settings.LAI_AI_FAMILY_TURNS_PER_DAY = 1000
    settings.LAI_AI_SESSION_TURNS_PER_DAY = 1000
    settings.LAI_AI_GLOBAL_TURNS_PER_DAY = 10000
    fake = fake_model()
    pairs = _pairs(families)

    results, wall = _run(api, pairs)
    _summary("fake provider, limits on", results, wall)

    total = len(pairs) * WORKERS_PER_CHILD * TURNS_PER_WORKER
    assert len(results) == total
    assert {status for _, status, _, _ in results} == {200}
    for _, _, content, _ in results:
        body = json.loads(content)
        assert body["source"] in {"AI", "FALLBACK"}
        for child in (families.a1, families.a2, families.b1, families.b2):
            assert child.nickname.encode() not in content
    assert AIInteractionAudit.objects.count() == total

    for _, child in pairs:
        audits = AIInteractionAudit.objects.filter(child_id=child.pk)
        calls = audits.filter(provider="fake").count()
        assert audits.count() == WORKERS_PER_CHILD * TURNS_PER_WORKER
        assert 0 < calls <= limit
        # Every turn that did not reach the model was refused by a limit, never an error.
        refused = audits.exclude(provider="fake")
        assert set(refused.values_list("validation_status", flat=True)) <= {"RATE_LIMITED"}
        assert _child_tokens(child) == FAKE_TOKENS * calls
    assert len(fake.requests) == AIInteractionAudit.objects.filter(provider="fake").count()


@pytest.mark.django_db(transaction=True)
def test_an_outage_under_load_is_held_by_the_breaker(families, api, fake_model, settings):
    """The provider times out on every call while 8 threads play. Every turn still gets
    authored content, and once the breaker opens no more calls are made: the calls are bounded
    by the trip count plus the threads already past the check when it opened."""
    failures = 5
    settings.LAI_AI_BREAKER_FAILURES = failures
    settings.LAI_AI_BREAKER_WINDOW_SECONDS = 600
    settings.LAI_AI_BREAKER_OPEN_SECONDS = 600
    settings.LAI_AI_CHILD_TURNS_PER_MINUTE = 1000
    settings.LAI_AI_CHILD_TURNS_PER_DAY = 1000
    settings.LAI_AI_FAMILY_TURNS_PER_DAY = 1000
    settings.LAI_AI_SESSION_TURNS_PER_DAY = 1000
    settings.LAI_AI_CHILD_CONCURRENT_TURNS = 10
    fake = fake_model(respond=lambda request: ProviderTimeout())
    pairs = _pairs(families)

    results, wall = _run(api, pairs)
    _summary("fake provider timing out, breaker on", results, wall)

    total = len(pairs) * WORKERS_PER_CHILD * TURNS_PER_WORKER
    workers = len(pairs) * WORKERS_PER_CHILD
    assert {status for _, status, _, _ in results} == {200}
    assert {json.loads(content)["source"] for _, _, content, _ in results} == {"FALLBACK"}
    assert len(fake.requests) <= failures + workers
    assert AIInteractionAudit.objects.count() == total
    assert AIInteractionAudit.objects.filter(failure_category="CIRCUIT_OPEN").count() == (
        total - len(fake.requests)
    )
    assert AIInteractionAudit.objects.filter(failure_category="TIMEOUT").count() == len(
        fake.requests
    )
    # A call that was sent is charged its estimate even when it failed (docs/AI_COST_CONTROLS.md);
    # a turn the breaker refused reached no provider and charges nothing.
    for _, child in pairs:
        sent = AIInteractionAudit.objects.filter(child_id=child.pk, failure_category="TIMEOUT")
        assert (_child_tokens(child) > 0) == sent.exists()
