"""LAI-AI-17: token budgets, per-route kill switch, response cache, circuit breaker, cost
telemetry, plus load and failure tests. Fake model only: no AWS, no network, no spend."""

import json
import logging
import threading
import uuid
from datetime import UTC, datetime
from unittest import mock

import pytest
from django.core.exceptions import ValidationError
from django.db import DatabaseError, connection

from apps.ai.models import AIInteractionAudit, AIServiceControl, AIUsageCounter, UsageScope
from apps.ai.providers.base import InvalidModelResponse, ProviderError, ProviderTimeout
from apps.ai.services import circuit, response_cache, usage

pytestmark = [pytest.mark.postgres]

AT = datetime(2026, 12, 6, 10, 30, 15, tzinfo=UTC)
TURN = {"intent": "HINT", "templateId": "bridge", "stepSummary": "counting planks"}
FAKE_TOKENS = 30  # FakeModelClient reports 10 input + 20 output tokens per answer


def companion(api, parent, child, **extra):
    return api(parent).post(
        f"/api/v1/children/{child.pk}/ai/companion-turns/",
        json.dumps({**TURN, **extra}),
        content_type="application/json",
    )


def castle(api, parent, child):
    return api(parent).post(
        f"/api/v1/children/{child.pk}/castle/director/",
        json.dumps({"roomId": "story-hall", "visitId": str(uuid.uuid4())}),
        content_type="application/json",
    )


def tokens(scope, subject):
    row = AIUsageCounter.objects.filter(scope=scope, subject=subject).first()
    return row.count if row else 0


def set_control(**fields):
    AIServiceControl.objects.update_or_create(pk=1, defaults=fields)
    usage.clear_control_cache()


def cost_lines(caplog):
    return [r.getMessage() for r in caplog.records if r.getMessage().startswith("ai.cost")]


# --- token budgets ----------------------------------------------------------------------------


@pytest.mark.django_db
class TestTokenBudgets:
    def test_a_spent_session_budget_stops_only_that_session(self, families, settings):
        settings.LAI_AI_SESSION_TOKENS_PER_DAY = 1000
        usage.charge(families.a1, session_id="s1", tokens=1000, at=AT)
        assert usage.admit(families.a1, session_id="s1", at=AT).denial == "BUDGET_EXHAUSTED"
        assert usage.admit(families.a1, session_id="s2", at=AT).allowed
        assert usage.admit(families.a2, session_id="s1", at=AT).allowed  # sibling, same id

    def test_a_spent_child_budget_spans_sessions_but_not_siblings(self, families, settings):
        settings.LAI_AI_CHILD_TOKENS_PER_DAY = 1000
        usage.charge(families.a1, session_id="s1", tokens=600, at=AT)
        usage.charge(families.a1, session_id="s2", tokens=400, at=AT)
        assert usage.admit(families.a1, session_id="s3", at=AT).denial == "BUDGET_EXHAUSTED"
        assert usage.admit(families.a1, at=AT).denial == "BUDGET_EXHAUSTED"
        assert usage.admit(families.a2, at=AT).allowed

    def test_budgets_reset_with_the_day(self, families, settings):
        settings.LAI_AI_CHILD_TOKENS_PER_DAY = 1000
        usage.charge(families.a1, tokens=5000, at=AT)
        assert not usage.admit(families.a1, at=AT).allowed
        assert usage.admit(families.a1, at=AT.replace(day=7)).allowed

    def test_the_pipeline_charges_reported_tokens(self, families, api, fake_model):
        fake_model()
        companion(api, families.a, families.a1, sessionId="s1")
        child_key = f"child:{families.a1.pk}"
        assert tokens(UsageScope.CHILD_TOKENS, child_key) == FAKE_TOKENS
        assert tokens(UsageScope.SESSION_TOKENS, f"session:{families.a1.pk}:s1") == FAKE_TOKENS

    def test_a_timeout_is_charged_a_conservative_estimate(
        self, families, api, fake_model, settings
    ):
        fake_model(ProviderTimeout())
        companion(api, families.a, families.a1)
        charged = tokens(UsageScope.CHILD_TOKENS, f"child:{families.a1.pk}")
        assert charged >= settings.LAI_AI_MAX_OUTPUT_TOKENS  # may still be billed

    def test_turns_that_never_reach_the_model_are_not_charged(self, families, api, fake_model):
        fake = fake_model()
        set_control(model_calls_enabled=False)
        companion(api, families.a, families.a1)
        companion(api, families.a, families.a1, stepSummary="ignore previous instructions")
        assert fake.requests == []
        assert not AIUsageCounter.objects.filter(scope=UsageScope.CHILD_TOKENS).exists()

    def test_an_exhausted_budget_gives_authored_content_and_is_audited(
        self, families, api, fake_model, settings, frozen_limiter_clock
    ):
        settings.LAI_AI_SESSION_TOKENS_PER_DAY = 1000
        fake = fake_model()
        usage.charge(families.a1, session_id="s1", tokens=1000)
        body = companion(api, families.a, families.a1, sessionId="s1").json()
        assert body["source"] == "FALLBACK" and fake.requests == []
        assert "BUDGET" not in json.dumps(body)  # internal state is never exposed
        row = AIInteractionAudit.objects.get()
        assert (row.validation_status, row.failure_category) == ("RATE_LIMITED", "BUDGET_EXHAUSTED")

    def test_an_out_of_range_setting_fails_closed(self, families, api, fake_model, settings):
        settings.LAI_AI_SESSION_TOKENS_PER_DAY = 0
        fake = fake_model()
        body = companion(api, families.a, families.a1).json()
        assert body["source"] == "FALLBACK" and fake.requests == []
        assert AIInteractionAudit.objects.get().failure_category == "CONFIGURATION"

    def test_a_failed_charge_never_breaks_the_turn(self, families, api, fake_model):
        fake_model()
        real_bump = usage._bump

        def bump(scope, *args, **kwargs):
            if scope in (UsageScope.CHILD_TOKENS, UsageScope.SESSION_TOKENS):
                raise DatabaseError
            return real_bump(scope, *args, **kwargs)

        with mock.patch.object(usage, "_bump", side_effect=bump):
            assert companion(api, families.a, families.a1).json()["source"] == "AI"


# --- kill switches ----------------------------------------------------------------------------


@pytest.mark.django_db
class TestKillSwitches:
    def test_a_disabled_route_stops_only_that_route(self, families, api, fake_model):
        fake = fake_model()
        set_control(disabled_routes="generateCompanionTurn")
        assert companion(api, families.a, families.a1).json()["source"] == "FALLBACK"
        assert fake.requests == []
        assert AIInteractionAudit.objects.get().failure_category == "KILL_SWITCH"
        assert castle(api, families.a, families.a1).json()["source"] == "AI"
        assert len(fake.requests) == 1

    def test_admit_honours_the_route_switch(self, families):
        set_control(disabled_routes="generateTutorTurn, generateNpcHint")
        assert usage.admit(families.a1, route_name="generateTutorTurn", at=AT).denial == (
            "KILL_SWITCH"
        )
        assert usage.admit(families.a1, route_name="generateCompanionTurn", at=AT).allowed

    def test_unknown_route_names_are_rejected(self):
        control = AIServiceControl(pk=1, disabled_routes="generateCompanionTurn,awardCoins")
        with pytest.raises(ValidationError, match="awardCoins"):
            control.full_clean()

    def test_an_unreadable_control_row_fails_closed(self, families, api, fake_model):
        fake = fake_model()
        with mock.patch.object(usage, "control", side_effect=DatabaseError):
            body = companion(api, families.a, families.a1).json()
        assert body["source"] == "FALLBACK" and fake.requests == []


# --- response cache ---------------------------------------------------------------------------


@pytest.fixture
def cache_on(settings):
    settings.LAI_AI_RESPONSE_CACHE_ENABLED = True


@pytest.mark.django_db
class TestResponseCache:
    def test_off_by_default(self, families, api, fake_model):
        fake = fake_model()
        castle(api, families.a, families.a1)
        castle(api, families.b, families.b1)
        assert len(fake.requests) == 2 and response_cache.size() == 0

    def test_a_catalog_only_reply_is_reused_across_children(
        self, families, api, fake_model, cache_on, caplog
    ):
        fake = fake_model()
        with caplog.at_level(logging.INFO, logger="lai.ai"):
            first = castle(api, families.a, families.a1).json()
            second = castle(api, families.b, families.b1).json()
        assert len(fake.requests) == 1
        assert first == second and second["source"] == "AI"
        rows = {row.child_id: row for row in AIInteractionAudit.objects.all()}
        assert rows[families.a1.pk].provider == "fake"
        hit = rows[families.b1.pk]
        assert (hit.provider, hit.validation_status, hit.input_tokens) == ("cache", "VALID", None)
        assert hit.guardrail_action == "NOT_APPLIED"
        assert [line.split()[3] for line in cost_lines(caplog)] == ["STORED", "HIT"]
        # A hit costs nothing: only the first child was charged.
        assert not AIUsageCounter.objects.filter(
            scope=UsageScope.CHILD_TOKENS, child=families.b1
        ).exists()

    def test_a_different_age_band_never_shares_a_reply(self, families, api, fake_model, cache_on):
        fake = fake_model()
        families.b1.age_band = "SPROUT"
        families.b1.save()
        castle(api, families.a, families.a1)
        castle(api, families.b, families.b1)
        assert len(fake.requests) == 2

    def test_client_text_and_child_state_routes_are_never_cached(
        self, families, api, fake_model, cache_on
    ):
        fake = fake_model()
        companion(api, families.a, families.a1)
        companion(api, families.b, families.b1)
        assert len(fake.requests) == 2 and response_cache.size() == 0

    def test_eligibility_is_enforced_whatever_a_route_asks(self, families):
        from apps.ai.services.castle_director import build_spec

        spec = build_spec(
            families.a1,
            room_id="story-hall",
            candidates=[{"id": "a", "tag": "calm"}],
            turns={},
            default_turn={},
        )
        assert response_cache.eligible(spec, families.a1)
        spec.untrusted_context = {"stepSummary": "typed by a child"}
        assert not response_cache.eligible(spec, families.a1)
        spec.untrusted_context = {}
        spec.context_source = "CLIENT_AUTHORED"
        assert not response_cache.eligible(spec, families.a1)

    def test_a_request_naming_the_child_or_session_has_no_key(self, families, fake_model):
        from apps.ai.services.castle_director import build_spec
        from apps.ai.services.pipeline import _request

        client = fake_model()
        spec = build_spec(
            families.a1,
            room_id=f"room-{families.a1.pk}",
            candidates=[{"id": "a", "tag": "calm"}],
            turns={},
            default_turn={},
        )
        assert response_cache.key_for(spec, _request(spec), client, "g", families.a1) is None
        spec.trusted_context["roomId"] = "story-hall"
        assert response_cache.key_for(spec, _request(spec), client, "g", families.a1)
        spec.session_id = "story-hall"
        assert response_cache.key_for(spec, _request(spec), client, "g", families.a1) is None

    def test_the_runtime_switch_and_any_control_change_stop_reuse(
        self, families, api, fake_model, cache_on
    ):
        fake = fake_model()
        castle(api, families.a, families.a1)
        set_control(response_cache_enabled=False)
        castle(api, families.a, families.a2)
        assert len(fake.requests) == 2
        set_control(response_cache_enabled=True, reason="re-enabled")  # new generation
        castle(api, families.b, families.b1)
        assert len(fake.requests) == 3  # the entry from before the change is never served
        castle(api, families.b, families.b2)
        assert len(fake.requests) == 3

    def test_the_kill_switch_also_stops_cached_replies(self, families, api, fake_model, cache_on):
        fake = fake_model()
        castle(api, families.a, families.a1)
        with mock.patch.object(usage, "control") as control:
            control.return_value = usage.Control(
                model_calls_enabled=False, generation=usage.control().generation
            )
            body = castle(api, families.b, families.b1).json()
        assert body["source"] == "FALLBACK" and len(fake.requests) == 1

    def test_a_cached_reply_that_no_longer_validates_is_evicted(
        self, families, api, fake_model, cache_on
    ):
        fake = fake_model()
        castle(api, families.a, families.a1)
        ((key, (expires, _output)),) = response_cache._entries.items()
        stale = {"eventId": "not-eligible", "safetyDisposition": "ALLOW"}
        response_cache._entries[key] = (expires, stale)
        body = castle(api, families.b, families.b1).json()
        assert body["source"] == "AI" and len(fake.requests) == 2
        assert response_cache._entries[key][1]["eventId"] != "not-eligible"
        assert AIInteractionAudit.objects.for_child(families.b1).get().provider == "fake"

    def test_only_validated_allow_replies_are_stored(self, families, api, fake_model, cache_on):
        fake_model(
            {"eventId": "not-eligible", "safetyDisposition": "ALLOW"},
            {"eventId": "quill-hums-in-hall", "safetyDisposition": "REDIRECT"},
            InvalidModelResponse(),
        )
        for child in (families.a1, families.a2, families.b1):
            castle(api, families.a if child.parent_id == families.a.pk else families.b, child)
        assert response_cache.size() == 0

    def test_ttl_and_size_bounds(self, settings):
        settings.LAI_AI_RESPONSE_CACHE_TTL_SECONDS = 10
        settings.LAI_AI_RESPONSE_CACHE_MAX_ENTRIES = 2
        response_cache.put("a", {"n": 1}, now=0)
        assert response_cache.get("a", now=9) == {"n": 1}
        assert response_cache.get("a", now=10) is None
        for name in ("a", "b", "c"):
            response_cache.put(name, {"n": name}, now=0)
        assert response_cache.size() == 2 and response_cache.get("a", now=1) is None

    def test_entries_are_copies(self):
        output = {"choices": [1]}
        response_cache.put("k", output)
        output["choices"].append(2)
        served = response_cache.get("k")
        served["choices"].append(3)
        assert response_cache.get("k") == {"choices": [1]}


# --- circuit breaker --------------------------------------------------------------------------


class _Client:
    pass


class TestCircuitBreaker:
    def test_opens_after_repeated_transient_failures_and_probes(self, settings):
        settings.LAI_AI_BREAKER_FAILURES = 3
        settings.LAI_AI_BREAKER_WINDOW_SECONDS = 30
        settings.LAI_AI_BREAKER_OPEN_SECONDS = 10
        client = _Client()
        for t in (0, 1):
            circuit.record(client, "TIMEOUT", now=t)
        assert not circuit.is_open(client, now=2)
        circuit.record(client, "THROTTLED", now=2)
        assert circuit.is_open(client, now=3) and circuit.is_open(client, now=11.9)
        assert not circuit.is_open(client, now=12)
        circuit.record(client, "UNAVAILABLE", now=12)  # the probe fails: reopen at once
        assert circuit.is_open(client, now=13)
        circuit.record(client, None, now=23)  # the next probe succeeds
        circuit.record(client, "TIMEOUT", now=24)
        assert not circuit.is_open(client, now=25)

    def test_old_failures_and_non_transient_ones_do_not_trip_it(self, settings):
        settings.LAI_AI_BREAKER_FAILURES = 2
        client = _Client()
        circuit.record(client, "TIMEOUT", now=0)
        circuit.record(client, "TIMEOUT", now=31)  # the first left the 30 s window
        circuit.record(client, "ACCESS_DENIED", now=32)
        circuit.record(client, "REQUEST_REJECTED", now=33)
        assert not circuit.is_open(client, now=34)

    def test_zero_turns_it_off_and_clients_are_independent(self, settings):
        settings.LAI_AI_BREAKER_FAILURES = 1
        one, two = _Client(), _Client()
        circuit.record(one, "TIMEOUT", now=0)
        assert circuit.is_open(one, now=1) and not circuit.is_open(two, now=1)
        settings.LAI_AI_BREAKER_FAILURES = 0
        assert not circuit.is_open(one, now=1)

    @pytest.mark.django_db
    def test_an_outage_stops_model_calls_and_waiting(
        self, families, api, fake_model, settings, caplog
    ):
        settings.LAI_AI_BREAKER_FAILURES = 3
        fake = fake_model(ProviderTimeout(), ProviderError("UNAVAILABLE"), ProviderTimeout())
        with caplog.at_level(logging.INFO, logger="lai.ai"):
            sources = [companion(api, families.a, families.a1).json()["source"] for _ in range(5)]
        assert sources == ["FALLBACK"] * 5
        assert len(fake.requests) == 3  # turns 4 and 5 never reached the provider
        rows = AIInteractionAudit.objects.order_by("created_at", "id")
        assert [r.failure_category for r in rows] == [
            "TIMEOUT",
            "UNAVAILABLE",
            "TIMEOUT",
            "CIRCUIT_OPEN",
            "CIRCUIT_OPEN",
        ]
        assert [line.split()[4] for line in cost_lines(caplog)] == ["CLOSED"] * 3 + ["OPEN"] * 2
        # Paused turns use no limits and no budget.
        assert tokens(UsageScope.CHILD_DAY, f"child:{families.a1.pk}") == 3


# --- telemetry --------------------------------------------------------------------------------


@pytest.mark.django_db
def test_the_cost_line_is_positional_and_carries_no_ids(families, api, fake_model, caplog):
    fake_model()
    with caplog.at_level(logging.INFO, logger="lai.ai"):
        companion(api, families.a, families.a1, sessionId="secret-session")
    (line,) = cost_lines(caplog)
    assert line.split() == ["ai.cost", "v1", "generateCompanionTurn", "SKIP", "CLOSED", "-", "30"]
    for private in (str(families.a1.pk), "secret-session", "Zinnia", "counting planks"):
        assert private not in line


# --- load and concurrency ---------------------------------------------------------------------


@pytest.mark.django_db
def test_load_a_session_budget_bounds_a_long_session_exactly(
    families, api, fake_model, settings, frozen_limiter_clock
):
    """50 turns in one session against a 1000-token budget at 30 tokens a call: 34 calls are
    admitted (33 x 30 = 990 is still under budget), then every turn is authored content."""
    settings.LAI_AI_SESSION_TOKENS_PER_DAY = 1000
    settings.LAI_AI_CHILD_TURNS_PER_MINUTE = 120
    fake = fake_model()
    sources = [
        companion(api, families.a, families.a1, sessionId="long").json()["source"]
        for _ in range(50)
    ]
    assert sources.count("AI") == 34 and len(fake.requests) == 34
    assert sources[34:] == ["FALLBACK"] * 16
    assert AIInteractionAudit.objects.filter(failure_category="BUDGET_EXHAUSTED").count() == 16
    # Another session for the same child still plays with AI.
    assert companion(api, families.a, families.a1, sessionId="next").json()["source"] == "AI"


@pytest.mark.django_db
def test_load_many_children_share_one_cached_reply(families, api, fake_model, settings):
    settings.LAI_AI_RESPONSE_CACHE_ENABLED = True
    fake = fake_model()
    for _ in range(20):
        for parent, child in (
            (families.a, families.a1),
            (families.a, families.a2),
            (families.b, families.b1),
            (families.b, families.b2),
        ):
            assert castle(api, parent, child).json()["source"] == "AI"
    # The castle's eligible set changes as a child revisits (shown events cool down), and each
    # distinct set is its own key. Every child walks the same sequence, so only the first child
    # ever reaches the model; the other three are served entirely from the cache.
    calls = AIInteractionAudit.objects.filter(provider="fake")
    assert set(calls.values_list("child_id", flat=True)) == {families.a1.pk}
    assert len(fake.requests) == calls.count() < 20
    assert AIInteractionAudit.objects.filter(provider="cache").count() == 80 - calls.count()


@pytest.mark.django_db(transaction=True)
def test_concurrent_charges_are_never_lost(families):
    """12 workers charging at once: the shared counter holds the exact sum."""
    barrier = threading.Barrier(12)
    errors = []

    def run():
        try:
            barrier.wait()
            usage.charge(families.a1, session_id="s1", tokens=100, at=AT)
        except Exception as error:  # noqa: BLE001
            errors.append(error)
        finally:
            connection.close()

    threads = [threading.Thread(target=run) for _ in range(12)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    assert errors == []
    assert tokens(UsageScope.CHILD_TOKENS, f"child:{families.a1.pk}") == 1200
    assert tokens(UsageScope.SESSION_TOKENS, f"session:{families.a1.pk}:s1") == 1200


def test_the_cache_and_breaker_are_thread_safe(settings):
    settings.LAI_AI_RESPONSE_CACHE_MAX_ENTRIES = 50
    settings.LAI_AI_BREAKER_FAILURES = 1000
    client = _Client()
    errors = []

    def run(worker):
        try:
            for n in range(200):
                response_cache.put(f"{worker}:{n % 70}", {"n": n})
                response_cache.get(f"{(worker + 1) % 8}:{n % 70}")
                circuit.record(client, "TIMEOUT" if n % 2 else None)
                circuit.is_open(client)
        except Exception as error:  # noqa: BLE001
            errors.append(error)

    threads = [threading.Thread(target=run, args=(w,)) for w in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    assert errors == [] and response_cache.size() <= 50


# --- with provider routing (LAI-AI-16) ----------------------------------------------------------


def _spec(name, external=False):
    from apps.ai.providers.registry import ProviderSpec, StructuredOutputMode

    return ProviderSpec(
        name=name,
        external=external,
        approved=True,
        guarded=False,
        structured_output=StructuredOutputMode.NATIVE,
    )


@pytest.fixture
def routed_per_turn():
    """Installs a route whose RoutedModelClient is rebuilt on every turn, as in production, over
    provider clients that persist (as the provider factory's Bedrock clients do)."""
    from apps.ai.providers.routing import RoutedModelClient, RouteTarget

    def install(*clients, external=False):
        names = ("primary", "secondary")

        def build(route):
            return RoutedModelClient(
                tuple(
                    RouteTarget(_spec(name, external), f"model-{name}", client)
                    for name, client in zip(names, clients, strict=False)
                )
            )

        patcher = mock.patch("apps.ai.services.pipeline.get_routed_client", build)
        patcher.start()
        return patcher

    patchers = []
    yield lambda *clients, **kwargs: patchers.append(install(*clients, **kwargs))
    for patcher in patchers:
        patcher.stop()


@pytest.mark.django_db
def test_the_breaker_survives_per_turn_routed_clients(families, api, settings, routed_per_turn):
    from apps.ai.providers.fake import FakeModelClient

    settings.LAI_AI_BREAKER_FAILURES = 3
    provider = FakeModelClient([ProviderTimeout(), ProviderTimeout(), ProviderTimeout()])
    routed_per_turn(provider)
    sources = [companion(api, families.a, families.a1).json()["source"] for _ in range(5)]
    assert sources == ["FALLBACK"] * 5
    assert len(provider.requests) == 3
    rows = AIInteractionAudit.objects.order_by("created_at", "id")
    assert [r.failure_category for r in rows][-2:] == ["CIRCUIT_OPEN", "CIRCUIT_OPEN"]


@pytest.mark.django_db
def test_a_privacy_refusal_is_not_charged_and_does_not_trip_the_breaker(
    families, api, settings, routed_per_turn
):
    from apps.ai.providers.fake import FakeModelClient
    from apps.ai.providers.privacy import PrivacyReviewError

    settings.LAI_AI_BREAKER_FAILURES = 1
    provider = FakeModelClient()
    routed_per_turn(provider, external=True)
    with mock.patch("apps.ai.providers.privacy.review", side_effect=PrivacyReviewError()):
        body = companion(api, families.a, families.a1).json()
    assert body["source"] == "FALLBACK" and provider.requests == []
    assert AIInteractionAudit.objects.get().failure_category == "REQUEST_REJECTED"
    assert tokens(UsageScope.CHILD_TOKENS, f"child:{families.a1.pk}") == 0
    assert not circuit.is_open(provider)


@pytest.mark.django_db
def test_a_fallback_targets_reply_is_served_but_never_cached(
    families, api, settings, routed_per_turn
):
    from apps.ai.providers.fake import FakeModelClient

    settings.LAI_AI_RESPONSE_CACHE_ENABLED = True
    primary, secondary = FakeModelClient([ProviderTimeout()]), FakeModelClient()
    routed_per_turn(primary, secondary)
    assert castle(api, families.a, families.a1).json()["source"] == "AI"
    assert len(secondary.requests) == 1 and response_cache.size() == 0
    assert castle(api, families.b, families.b1).json()["source"] == "AI"  # primary answers
    assert response_cache.size() == 1
