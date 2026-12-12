"""Deterministic director pacing (LAI-AI-27, slice D2 of docs/engineering/ai-director-readiness.md).

The rule is pure and server-only: divergent profiles give divergent pacing, the same inputs always
give the same output, adaptive play off gives the band default, the engine flags off give nothing,
no model is called, nothing is written, and the output composes into a valid v2 decision.
"""

import itertools
import json
from datetime import timedelta
from pathlib import Path

import pytest
from django.db import DatabaseError
from django.utils import timezone

from apps.ai.adventure import components, contracts_v2, flags, pacing
from apps.ai.adventure.pacing import GENTLER, STEADY, SUPPORT_IN_PLACE, Attempt, PacingInputs
from apps.ai.models import AIInteractionAudit
from apps.education.models import LearningPreferences, SkillEvidence, SkillProgress

SKILL = "counting-sets"
REALM = "treasure-rush"
HELP_SIGNAL = {
    "schema": "lai.adventure-signal",
    "version": 1,
    "signalId": "signal-0004",
    "realmId": REALM,
    "adventureId": None,
    "sessionRef": None,
    "type": "help.requested",
    "payload": {"challengeId": "chest:counting-1"},
}


def ok(n=1, support=0):
    return (Attempt("CORRECT", support),) * n


def miss(n=1):
    return (Attempt("INCORRECT", 0),) * n


def decide(*recent, adaptive=True, status="DEVELOPING", pattern="NONE"):
    flat = tuple(itertools.chain.from_iterable(recent))
    return pacing.decide_pacing(PacingInputs(adaptive, status, pattern, flat))


def eligible_hints():
    return components.eligible(components.catalog(), HELP_SIGNAL, "PATHFINDER")


# --- the pure rule ------------------------------------------------------------------------------


class TestDecidePacing:
    def test_divergent_profiles_give_divergent_pacing(self):
        confident = decide(ok(5), status="MASTERED")
        leaning_on_hints = decide(ok(3, support=1))
        struggling = decide(miss(3), ok(2))
        assert (confident, leaning_on_hints, struggling) == (STEADY, GENTLER, SUPPORT_IN_PLACE)

    def test_the_same_inputs_always_give_the_same_output(self):
        inputs = PacingInputs(True, "DEVELOPING", "NONE", miss(2) + ok(3))
        assert len({pacing.decide_pacing(inputs) for _ in range(50)}) == 1

    def test_adaptive_off_is_the_band_default_whatever_the_evidence(self):
        assert decide(miss(5), adaptive=False, pattern="STALLED") == STEADY

    @pytest.mark.parametrize(
        ("recent", "status", "pattern", "expected"),
        [
            ((), None, None, STEADY),  # nothing known yet
            ((ok(5),), "MASTERED", "NONE", STEADY),  # never faster than steady
            ((miss(1), ok(4)), "PROFICIENT", "NONE", STEADY),  # one slip on a known skill
            ((miss(1),), "INTRODUCED", "NONE", GENTLER),  # one slip on a new skill
            ((miss(1),), None, None, GENTLER),
            ((miss(2), ok(3)), "PROFICIENT", "NONE", GENTLER),
            ((ok(2), miss(3)), "DEVELOPING", "NONE", STEADY),  # the misses are not the newest
            ((ok(5),), "DEVELOPING", "NEEDS_SUPPORT", GENTLER),
            ((ok(1),), "DEVELOPING", "STALLED", GENTLER),
            ((miss(2),), "DEVELOPING", "STALLED", SUPPORT_IN_PLACE),
            ((miss(3),), "MASTERED", "NONE", SUPPORT_IN_PLACE),
            ((ok(2, support=1),), "DEVELOPING", "NONE", STEADY),
            ((ok(3, support=2),), "DEVELOPING", "NONE", GENTLER),
        ],
    )
    def test_the_rule_table(self, recent, status, pattern, expected):
        assert decide(*recent, status=status, pattern=pattern) == expected

    def test_only_the_newest_five_attempts_count(self):
        assert decide(ok(5), miss(10)) == STEADY

    def test_partial_counts_as_a_miss_and_not_applicable_is_ignored(self):
        assert decide((Attempt("PARTIAL", 0),) * 3) == SUPPORT_IN_PLACE
        recent = (Attempt("NOT_APPLICABLE", 0),) * 3 + miss(2)
        assert decide(recent, status="PROFICIENT") == GENTLER

    def test_there_is_no_faster_value(self):
        assert contracts_v2.PACING == (STEADY, GENTLER, SUPPORT_IN_PLACE)
        seen = {
            decide(r, status=s, pattern=p)
            for r in (ok(5), miss(5), ok(3, support=1), ())
            for s in (None, "INTRODUCED", "DEVELOPING", "PROFICIENT", "MASTERED")
            for p in (None, "NONE", "INCONSISTENT", "NEEDS_SUPPORT", "STALLED")
        }
        assert seen <= set(contracts_v2.PACING)


def test_struggling_never_produces_stopping_or_leaving():
    """ADR-053: the strongest response to struggle is support where the child is, never a stop."""
    worst = decide(miss(5), status="INTRODUCED", pattern="STALLED")
    assert worst == SUPPORT_IN_PLACE
    for word in ("STOP", "END", "BREAK", "PAUSE", "LEAVE", "EXIT", "QUIT", "REST", "TIME"):
        assert word not in worst


def test_support_in_place_comes_with_a_hint_offer_in_place():
    offer = pacing.choose_hint_offer(SUPPORT_IN_PLACE, eligible_hints())
    assert offer is not None and offer["componentId"].startswith("tr-help-")


class TestChooseHintOffer:
    def test_steady_offers_no_hint(self):
        assert pacing.choose_hint_offer(STEADY, eligible_hints()) is None

    def test_a_gentler_pace_offers_the_servers_default_hint(self):
        hints = eligible_hints()
        offer = pacing.choose_hint_offer(GENTLER, hints)
        assert offer == {"componentId": hints[0]["id"]}
        assert hints[0]["kind"] == "HINT_OFFER"

    def test_only_an_eligible_hint_offer_can_be_offered(self):
        narration = [c for c in components.catalog() if c["kind"] == "NARRATION"]
        assert pacing.choose_hint_offer(SUPPORT_IN_PLACE, narration) is None
        assert pacing.choose_hint_offer(SUPPORT_IN_PLACE, []) is None


# --- the server read ----------------------------------------------------------------------------


def _session(child):
    from apps.catalog.importer import import_content
    from apps.catalog.models import Adventure
    from apps.game_sessions import services
    from apps.game_sessions.models import AdventureSession

    found = AdventureSession.objects.filter(child=child).first()
    if found:
        return found
    if not Adventure.objects.filter(slug="ai-bridge").exists():
        import_content()
    return services.start_or_resume_session(child, Adventure.objects.first())[0]


def record(child, *results, support=0):
    """Evidence rows, oldest first, as the server writes them after grading."""
    session = _session(child)
    start = timezone.now() - timedelta(minutes=len(results))
    SkillEvidence.objects.bulk_create(
        SkillEvidence(
            child=child,
            adventure_session=session,
            learning_objective_code=SKILL,
            evidence_type="NUMBER_INPUT",
            result=result,
            support_level=support,
            observed_at=start + timedelta(minutes=i),
        )
        for i, result in enumerate(results)
    )


def progress(child, level, pattern="NONE"):
    SkillProgress.objects.create(
        child=child,
        learning_objective_code=SKILL,
        exposure_count=6,
        independent_success_count=5,
        recent_level=level,
        error_pattern=pattern,
        last_practiced_at=timezone.now() - timedelta(days=1),
    )


@pytest.fixture
def engine_on(settings):
    settings.LAI_AI_ADVENTURE_ENGINE_ENABLED = True
    settings.LAI_AI_ADVENTURE_ENGINE_REALMS = [REALM]
    settings.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = False
    settings.LAI_AI_ADVENTURE_PACING_ENABLED = True  # OD-11: off unless a test turns it on


def fields(child, **kwargs):
    return pacing.pacing_fields(
        child, realm_id=REALM, skill_id=SKILL, eligible_components=eligible_hints(), **kwargs
    )


@pytest.mark.postgres
@pytest.mark.django_db
class TestPacingFields:
    def test_the_engine_flags_are_off_by_default_and_give_nothing(self, families):
        record(families.a1, "INCORRECT", "INCORRECT", "INCORRECT")
        assert fields(families.a1) is None

    def test_a_realm_not_allowlisted_gives_nothing(self, families, engine_on, settings):
        settings.LAI_AI_ADVENTURE_ENGINE_REALMS = ["firepeak"]
        assert fields(families.a1) is None

    def test_divergent_children_get_divergent_fields(self, families, engine_on):
        progress(families.a1, "MASTERED")
        record(families.a1, *["CORRECT"] * 5)
        progress(families.a2, "DEVELOPING")
        record(families.a2, "CORRECT", "INCORRECT", "INCORRECT", "INCORRECT")
        hint = {"componentId": eligible_hints()[0]["id"]}
        assert fields(families.a1) == {"pacing": STEADY, "hintOffer": None}
        assert fields(families.a2) == {"pacing": SUPPORT_IN_PLACE, "hintOffer": hint}

    def test_hints_used_on_successes_make_the_pace_gentler(self, families, engine_on):
        progress(families.a1, "DEVELOPING")
        record(families.a1, "CORRECT", "CORRECT", "CORRECT", support=1)
        assert fields(families.a1)["pacing"] == GENTLER

    def test_the_servers_error_pattern_counts(self, families, engine_on):
        progress(families.a1, "DEVELOPING", pattern="NEEDS_SUPPORT")
        assert fields(families.a1)["pacing"] == GENTLER

    def test_another_childs_evidence_never_counts(self, families, engine_on):
        record(families.a2, "INCORRECT", "INCORRECT", "INCORRECT")
        record(families.b1, "INCORRECT", "INCORRECT", "INCORRECT")
        assert fields(families.a1) == pacing.band_default()

    def test_adaptive_off_gives_the_band_default_without_reading_evidence(
        self, families, engine_on, django_assert_max_num_queries
    ):
        record(families.a1, "INCORRECT", "INCORRECT", "INCORRECT")
        LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
        with django_assert_max_num_queries(1):  # the preferences row only
            assert fields(families.a1) == pacing.band_default()

    def test_a_read_failure_gives_the_band_default(self, families, engine_on, monkeypatch):
        def broken(*args, **kwargs):
            raise DatabaseError("x")

        monkeypatch.setattr(pacing, "_inputs", broken)
        assert fields(families.a1) == pacing.band_default()

    def test_the_same_records_always_give_the_same_fields(self, families, engine_on):
        progress(families.a1, "DEVELOPING")
        record(families.a1, "INCORRECT", "INCORRECT")
        assert len({repr(fields(families.a1)) for _ in range(5)}) == 1

    def test_no_model_call_and_no_writes(self, families, engine_on, fake_model):
        fake = fake_model()
        record(families.a1, "INCORRECT", "INCORRECT", "INCORRECT")
        before = (SkillEvidence.objects.count(), SkillProgress.objects.count())
        fields(families.a1)
        assert fake.requests == []
        assert not AIInteractionAudit.objects.exists()
        assert (SkillEvidence.objects.count(), SkillProgress.objects.count()) == before

    @pytest.mark.parametrize("results", [(), ("INCORRECT",) * 3, ("CORRECT",) * 5])
    def test_the_fields_compose_into_a_valid_v2_decision(self, families, engine_on, results):
        if results:
            record(families.a1, *results)
        decision = {
            "schema": "lai.adventure-decision",
            "version": 2,
            "signalId": "signal-0004",
            "source": "FALLBACK",
            "component": None,
            **fields(families.a1),
        }
        assert contracts_v2.validate_decision_v2(decision) == []

    def test_engine_off_composes_as_a_valid_disabled_decision(self, families):
        assert fields(families.a1) is None
        decision = {
            "schema": "lai.adventure-decision",
            "version": 2,
            "signalId": "signal-0004",
            "source": "DISABLED",
            "component": None,
            "pacing": None,
            "hintOffer": None,
        }
        assert contracts_v2.validate_decision_v2(decision) == []


@pytest.mark.postgres
@pytest.mark.django_db
class TestPacingFlagOD11:
    """Owner decision OD-11 (2026-12-12): pacing ships behind a flag that stays off until it is
    validated and separately approved, and the off state changes nothing."""

    def test_the_flag_is_off_by_default(self, settings):
        if hasattr(settings, "LAI_AI_ADVENTURE_PACING_ENABLED"):
            del settings.LAI_AI_ADVENTURE_PACING_ENABLED
        assert flags.pacing_enabled() is False

    def test_off_gives_nothing_and_reads_nothing_even_with_the_engine_on(
        self, families, engine_on, settings, django_assert_num_queries
    ):
        record(families.a1, "INCORRECT", "INCORRECT", "INCORRECT")
        settings.LAI_AI_ADVENTURE_PACING_ENABLED = False
        eligible = eligible_hints()
        with django_assert_num_queries(0):
            assert (
                pacing.pacing_fields(
                    families.a1, realm_id=REALM, skill_id=SKILL, eligible_components=eligible
                )
                is None
            )

    def test_on_with_the_same_records_does_give_fields(self, families, engine_on):
        record(families.a1, "INCORRECT", "INCORRECT", "INCORRECT")
        hint = {"componentId": eligible_hints()[0]["id"]}
        assert fields(families.a1) == {"pacing": SUPPORT_IN_PLACE, "hintOffer": hint}

    def test_the_director_response_is_the_same_with_pacing_off_or_on(
        self, families, api, engine_on, settings
    ):
        record(families.a1, "INCORRECT", "INCORRECT", "INCORRECT")
        client = api(families.a)
        responses = []
        for enabled in (False, True):
            settings.LAI_AI_ADVENTURE_PACING_ENABLED = enabled
            response = client.post(
                f"/api/v1/children/{families.a1.pk}/adventure/director/",
                json.dumps(HELP_SIGNAL),
                content_type="application/json",
            )
            assert response.status_code == 200
            responses.append(response.json())
        assert responses[0] == responses[1]
        assert "pacing" not in responses[0] and "hintOffer" not in responses[0]

    def test_nothing_outside_the_pacing_module_calls_it(self):
        root = Path(__file__).resolve().parents[2]  # lai/apps
        callers = [
            path.relative_to(root).as_posix()
            for path in root.rglob("*.py")
            if "pacing_fields(" in path.read_text(encoding="utf-8") and "tests" not in path.parts
        ]
        assert callers == ["ai/adventure/pacing.py"]
