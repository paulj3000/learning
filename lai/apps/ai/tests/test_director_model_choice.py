"""Optional model choice among eligible pacing values (LAI-AI-06, slice D3).

Plan: docs/engineering/ai-06-07-design-test-plan.md section 2.2 (D3) and tests T6-2 to T6-5.

D2 (`pacing.py`) decides the pace deterministically. D3 lets a model pick among the values the
server marks eligible for that evidence: D2's own value and, when the evidence shows some
difficulty, the one step gentler. Never faster. The pick goes through `run_turn`, so every global
control applies, and any failure gives D2's value. Off unless the engine, the realm, the pacing
flag and `LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE` are all on. Fake model only: no AWS, no network.
"""

import json

import pytest
from django.db import DatabaseError

from apps.ai.adventure import components, contracts_v2, pacing
from apps.ai.adventure.pacing import GENTLER, STEADY, SUPPORT_IN_PLACE, Attempt, PacingInputs
from apps.ai.models import AIInteractionAudit, AIServiceControl, SafetyEvent
from apps.ai.providers.base import InvalidModelResponse, ProviderError, ProviderTimeout
from apps.ai.providers.fake import GUARDRAIL_BLOCK
from apps.ai.providers.routing import CircuitOpen
from apps.ai.services import director_pacing, usage
from apps.education.models import LearningPreferences, SkillEvidence, SkillProgress

from .test_director_pacing import HELP_SIGNAL, REALM, SKILL, progress, record

SESSION = "0b7d5a8e-3c1f-4d2a-9e6b-1a2b3c4d5e6f"
SIGNAL = {**HELP_SIGNAL, "sessionRef": SESSION}


def ok(n=1, support=0):
    return (Attempt("CORRECT", support),) * n


def miss(n=1):
    return (Attempt("INCORRECT", 0),) * n


def inputs(*recent, adaptive=True, status="DEVELOPING", pattern="NONE"):
    flat = tuple(a for group in recent for a in group)
    return PacingInputs(adaptive, status, pattern, flat)


def pick(value, disposition="ALLOW"):
    return {"pacing": value, "safetyDisposition": disposition}


def eligible_hints():
    return components.eligible(components.catalog(), HELP_SIGNAL, "PATHFINDER")


def choose(child, signal=SIGNAL, *, model_call_spent=False):
    return director_pacing.choose(
        child,
        signal,
        skill_id=SKILL,
        eligible_components=eligible_hints(),
        model_call_spent=model_call_spent,
    )


def audit(child):
    return AIInteractionAudit.objects.for_child(child).get()


# --- which values a model may pick (pure) -------------------------------------------------------


class TestEligiblePacing:
    def test_the_first_option_is_always_d2s_value(self):
        for case in (inputs(), inputs(miss(1)), inputs(miss(2)), inputs(miss(3))):
            assert pacing.eligible_pacing(case)[0] == pacing.decide_pacing(case)

    @pytest.mark.parametrize(
        ("case", "expected"),
        [
            (inputs(), (STEADY,)),  # nothing known: no choice to make
            (inputs(ok(5), status="MASTERED"), (STEADY,)),  # fluent: nothing gentler offered
            (inputs(miss(1), ok(4), status="PROFICIENT"), (STEADY, GENTLER)),  # one slip
            (inputs(ok(1, support=1), ok(4)), (STEADY, GENTLER)),  # one hinted success
            (inputs(miss(2), ok(3)), (GENTLER, SUPPORT_IN_PLACE)),
            (inputs(ok(5), pattern="NEEDS_SUPPORT"), (GENTLER, SUPPORT_IN_PLACE)),
            (inputs(miss(3)), (SUPPORT_IN_PLACE,)),  # already the gentlest
            (inputs(miss(5), adaptive=False, pattern="STALLED"), (STEADY,)),  # parent switch
        ],
    )
    def test_the_options_table(self, case, expected):
        assert pacing.eligible_pacing(case) == expected

    def test_an_option_is_never_faster_than_d2s_value(self):
        order = contracts_v2.PACING
        for case in (inputs(miss(1), ok(4), status="PROFICIENT"), inputs(miss(2)), inputs()):
            first = order.index(pacing.decide_pacing(case))
            assert all(order.index(value) >= first for value in pacing.eligible_pacing(case))

    def test_at_most_one_step_gentler(self):
        assert all(
            len(pacing.eligible_pacing(case)) <= 2
            for case in (inputs(miss(1), status="PROFICIENT"), inputs(miss(2)), inputs(miss(3)))
        )


# --- the model's reply (pure) -------------------------------------------------------------------


class TestValidatePacingChoice:
    ELIGIBLE = (GENTLER, SUPPORT_IN_PLACE)

    def check(self, raw):
        return contracts_v2.validate_pacing_choice(raw, eligible=self.ELIGIBLE, default=GENTLER)

    def test_an_eligible_value_is_valid(self):
        result = self.check(pick(SUPPORT_IN_PLACE))
        assert result.valid and result.turn["pacing"] == SUPPORT_IN_PLACE
        assert result.turn["safetyDisposition"] == "ALLOW"

    @pytest.mark.parametrize(
        "raw",
        [
            pick(STEADY),  # a known value, but faster than the evidence allows
            pick("FASTER"),
            pick("gentler"),
            pick(None),
            {"pacing": GENTLER},
            {**pick(GENTLER), "spokenText": "Hurry up!"},
            {**pick(GENTLER), "componentId": "x"},
            pick(GENTLER, "MAYBE"),
            [GENTLER],
            "GENTLER",
            None,
        ],
    )
    def test_anything_else_is_invalid(self, raw):
        assert not self.check(raw).valid

    @pytest.mark.parametrize("disposition", ["REDIRECT", "STOP"])
    def test_a_redirect_or_stop_keeps_the_default(self, disposition):
        result = self.check(pick("anything", disposition))
        assert result.valid
        assert (result.turn["pacing"], result.turn["safetyDisposition"]) == (GENTLER, disposition)

    def test_the_turn_has_no_words_for_a_child(self):
        assert self.check(pick(GENTLER)).turn["spokenText"] == ""

    def test_the_output_schema_is_closed(self):
        schema = contracts_v2.PACING_CHOICE_OUTPUT_SCHEMA
        assert schema["additionalProperties"] is False
        assert set(schema["required"]) == {"pacing", "safetyDisposition"}
        assert schema["properties"]["pacing"]["enum"] == list(contracts_v2.PACING)


# --- the service, through the shared pipeline ----------------------------------------------------


@pytest.fixture
def choice_on(settings):
    settings.LAI_AI_ADVENTURE_ENGINE_ENABLED = True
    settings.LAI_AI_ADVENTURE_ENGINE_REALMS = [REALM]
    settings.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = True
    settings.LAI_AI_ADVENTURE_PACING_ENABLED = True


def two_options(child):
    """Evidence for which D2 says GENTLER and SUPPORT_IN_PLACE is also eligible."""
    progress(child, "DEVELOPING")
    record(child, "CORRECT", "INCORRECT", "INCORRECT")


def hint():
    return {"componentId": eligible_hints()[0]["id"]}


def assert_d2(result, value=GENTLER):
    assert result.source == "FALLBACK"
    assert result.pacing == value
    assert result.hint_offer == (None if value == STEADY else hint())


@pytest.mark.postgres
@pytest.mark.django_db
class TestFlags:
    def test_every_flag_is_off_by_default_and_gives_nothing(self, families, fake_model):
        fake = fake_model()
        two_options(families.a1)
        assert choose(families.a1) is None
        assert fake.requests == []

    @pytest.mark.parametrize(
        "flag",
        [
            "LAI_AI_ADVENTURE_ENGINE_ENABLED",
            "LAI_AI_ADVENTURE_PACING_ENABLED",
        ],
    )
    def test_engine_or_pacing_off_gives_nothing_and_reads_nothing(
        self, families, choice_on, settings, fake_model, flag, django_assert_num_queries
    ):
        fake = fake_model()
        two_options(families.a1)
        setattr(settings, flag, False)
        eligible = eligible_hints()
        with django_assert_num_queries(0):
            assert (
                director_pacing.choose(
                    families.a1,
                    SIGNAL,
                    skill_id=SKILL,
                    eligible_components=eligible,
                    model_call_spent=False,
                )
                is None
            )
        assert fake.requests == []

    def test_a_realm_not_allowlisted_gives_nothing(self, families, choice_on, settings):
        settings.LAI_AI_ADVENTURE_ENGINE_REALMS = ["firepeak"]
        assert choose(families.a1) is None

    def test_model_choice_off_is_d2_exactly_with_no_call_and_no_audit(
        self, families, choice_on, settings, fake_model
    ):
        fake = fake_model()
        settings.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = False
        two_options(families.a1)
        result = choose(families.a1)
        assert_d2(result)
        assert result.fields() == pacing.pacing_fields(
            families.a1, realm_id=REALM, skill_id=SKILL, eligible_components=eligible_hints()
        )
        assert fake.requests == [] and not AIInteractionAudit.objects.exists()


@pytest.mark.postgres
@pytest.mark.django_db
class TestModelChoice:
    def test_one_option_makes_no_call(self, families, choice_on, fake_model):
        fake = fake_model()
        record(families.a1, "INCORRECT", "INCORRECT", "INCORRECT")  # SUPPORT_IN_PLACE only
        assert_d2(choose(families.a1), SUPPORT_IN_PLACE)
        assert fake.requests == [] and not AIInteractionAudit.objects.exists()

    def test_a_fluent_child_has_nothing_to_choose(self, families, choice_on, fake_model):
        fake = fake_model()
        progress(families.a1, "MASTERED")
        record(families.a1, *["CORRECT"] * 5)
        assert_d2(choose(families.a1), STEADY)
        assert fake.requests == []

    def test_an_eligible_pick_is_used_with_the_servers_hint(self, families, choice_on, fake_model):
        fake_model(pick(SUPPORT_IN_PLACE))
        two_options(families.a1)
        result = choose(families.a1)
        assert (result.source, result.pacing, result.hint_offer) == ("AI", SUPPORT_IN_PLACE, hint())
        row = audit(families.a1)
        assert (row.validation_status, row.route_name, row.input_category) == (
            "VALID",
            "generateAdventureDirector",
            "ADVENTURE_DIRECTOR_PACING",
        )

    def test_picking_d2s_own_value_is_also_valid(self, families, choice_on, fake_model):
        fake_model(pick(GENTLER))
        two_options(families.a1)
        result = choose(families.a1)
        assert (result.source, result.pacing) == ("AI", GENTLER)

    def test_the_default_fake_model_works(self, families, choice_on, fake_model):
        fake_model()
        two_options(families.a1)
        assert choose(families.a1).pacing in (GENTLER, SUPPORT_IN_PLACE)

    @pytest.mark.parametrize("value", [STEADY, "FASTER", "BREAK", ""])
    def test_a_value_outside_the_eligible_set_is_rejected_and_audited(
        self, families, choice_on, fake_model, value
    ):
        fake_model(pick(value))
        two_options(families.a1)
        assert_d2(choose(families.a1))
        assert audit(families.a1).validation_status == "INVALID_CONTENT"

    def test_the_result_composes_into_a_valid_v2_decision(self, families, choice_on, fake_model):
        fake_model(pick(SUPPORT_IN_PLACE))
        two_options(families.a1)
        decision = {
            "schema": "lai.adventure-decision",
            "version": 2,
            "signalId": SIGNAL["signalId"],
            "source": "FALLBACK",
            "component": None,
            **choose(families.a1).fields(),
        }
        assert contracts_v2.validate_decision_v2(decision) == []


@pytest.mark.postgres
@pytest.mark.django_db
class TestEveryFailureGivesD2:
    """T6-4: each failure gives D2's value, and play continues."""

    @pytest.mark.parametrize(
        "failure",
        [ProviderTimeout(), ProviderError(), InvalidModelResponse(), CircuitOpen(), RuntimeError()],
        ids=["timeout", "provider", "malformed", "breaker-open", "unexpected"],
    )
    def test_provider_failures(self, families, choice_on, fake_model, failure):
        fake_model(failure)
        two_options(families.a1)
        assert_d2(choose(families.a1))
        assert audit(families.a1).fallback_used is True

    def test_a_malformed_reply_is_invalid_schema(self, families, choice_on, fake_model):
        fake_model(InvalidModelResponse())
        two_options(families.a1)
        choose(families.a1)
        assert audit(families.a1).validation_status == "INVALID_SCHEMA"

    def test_the_guardrail_gives_d2_and_a_safety_event(self, families, choice_on, fake_model):
        fake_model(GUARDRAIL_BLOCK)
        two_options(families.a1)
        assert_d2(choose(families.a1))
        assert SafetyEvent.objects.get().category == "adventure-guardrail"

    @pytest.mark.parametrize("disposition", ["REDIRECT", "STOP"])
    def test_a_redirect_or_stop_gives_d2(self, families, choice_on, fake_model, disposition):
        fake_model(pick(SUPPORT_IN_PLACE, disposition))
        two_options(families.a1)
        assert_d2(choose(families.a1))
        assert SafetyEvent.objects.get().category == "adventure-director-pacing"

    def test_the_parents_ai_switch_off(self, families, choice_on, fake_model):
        fake = fake_model()
        families.a1.ai_enabled = False
        families.a1.save()
        two_options(families.a1)
        assert_d2(choose(families.a1))
        assert fake.requests == [] and not AIInteractionAudit.objects.exists()

    def test_the_disabled_provider(self, families, choice_on, fake_model, settings):
        fake = fake_model()
        settings.LAI_AI_PROVIDER = "disabled"
        two_options(families.a1)
        assert_d2(choose(families.a1))
        assert fake.requests == []

    def test_the_kill_switch(self, families, choice_on, fake_model):
        AIServiceControl.objects.create(pk=1, model_calls_enabled=False)
        usage.clear_control_cache()
        fake = fake_model()
        two_options(families.a1)
        assert_d2(choose(families.a1))
        assert fake.requests == []
        row = audit(families.a1)
        assert (row.validation_status, row.failure_category) == ("RATE_LIMITED", "KILL_SWITCH")

    def test_an_exhausted_budget(
        self, families, choice_on, fake_model, settings, frozen_limiter_clock
    ):
        settings.LAI_AI_SESSION_TOKENS_PER_DAY = 1000
        fake = fake_model()
        usage.charge(families.a1, session_id=SESSION, tokens=1000)
        two_options(families.a1)
        assert_d2(choose(families.a1))
        assert fake.requests == []
        row = audit(families.a1)
        assert (row.validation_status, row.failure_category) == ("RATE_LIMITED", "BUDGET_EXHAUSTED")

    def test_adaptive_play_off_is_steady_with_no_call(self, families, choice_on, fake_model):
        fake = fake_model()
        two_options(families.a1)
        LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
        assert_d2(choose(families.a1), STEADY)
        assert fake.requests == []

    def test_a_read_failure_is_steady_with_no_call(
        self, families, choice_on, fake_model, monkeypatch
    ):
        def broken(*args, **kwargs):
            raise DatabaseError("x")

        fake = fake_model()
        monkeypatch.setattr(pacing, "_inputs", broken)
        assert_d2(choose(families.a1), STEADY)
        assert fake.requests == []


@pytest.mark.postgres
@pytest.mark.django_db
class TestPrivacyAndWrites:
    def test_the_model_sees_closed_values_only(self, families, choice_on, fake_model):
        fake = fake_model()
        two_options(families.a1)
        choose(families.a1)
        (request,) = fake.requests
        sent = json.dumps([part.text for part in request.content])
        for private in (families.a1.nickname, str(families.a1.pk), SESSION, str(families.a.pk)):
            assert private not in sent
        context = json.loads(request.content[0].text.split("\n")[1])
        assert context == {
            "ageBand": "PATHFINDER",
            "realmId": REALM,
            "signal": "help.requested",
            "options": [GENTLER, SUPPORT_IN_PLACE],
            "evidence": {
                "missesInRow": 2,
                "hintedSuccesses": 0,
                "skillStatus": "DEVELOPING",
                "errorPattern": "NONE",
            },
        }

    def test_the_only_writes_are_the_audit_row_and_usage(self, families, choice_on, fake_model):
        from apps.progression.models import WorldChange

        fake_model(pick(SUPPORT_IN_PLACE))
        two_options(families.a1)
        before = (
            SkillEvidence.objects.count(),
            SkillProgress.objects.count(),
            WorldChange.objects.count(),
        )
        choose(families.a1)
        after = (
            SkillEvidence.objects.count(),
            SkillProgress.objects.count(),
            WorldChange.objects.count(),
        )
        assert before == after
        assert AIInteractionAudit.objects.count() == 1

    def test_another_childs_evidence_never_counts(self, families, choice_on, fake_model):
        fake = fake_model()
        two_options(families.a2)
        two_options(families.b1)
        assert_d2(choose(families.a1), STEADY)
        assert fake.requests == []


@pytest.mark.postgres
@pytest.mark.django_db
class TestReplay:
    """T6-2 for D3: the same records and the same reply give the same choice."""

    def test_the_same_records_and_reply_give_the_same_choice(
        self, families, choice_on, fake_model, settings
    ):
        settings.LAI_AI_CHILD_TURNS_PER_MINUTE = 100  # the default 12 would ration the replays
        two_options(families.a1)
        results = set()
        for _ in range(20):
            fake_model(pick(SUPPORT_IN_PLACE))
            results.add(repr(choose(families.a1)))
        assert len(results) == 1

    def test_the_same_records_give_the_same_prompt(self, families, choice_on, fake_model):
        two_options(families.a1)
        fake = fake_model(*[pick(GENTLER)] * 5)
        for _ in range(5):
            choose(families.a1)
        assert len({tuple(part.text for part in r.content) for r in fake.requests}) == 1


# --- at most one model call per signal (manager ruling for AI-08, 2026-12-13) --------------------


@pytest.mark.postgres
@pytest.mark.django_db
class TestOneModelCallPerSignal:
    """With both the component choice and the pacing choice on, a signal costs at most one
    `run_turn`: the pacing choice runs only when no component-choice call ran for that signal,
    and otherwise gives D2's value. Cost per signal stays at the v1 level, so no cap or budget
    changes."""

    def signal_turn(self, child, signal=SIGNAL):
        from apps.ai.services import adventure_director

        decision, called = adventure_director.decide_with_call(child, signal)
        choice = director_pacing.choose(
            child,
            signal,
            skill_id=SKILL,
            eligible_components=eligible_hints(),
            model_call_spent=called,
        )
        return decision, called, choice

    def test_a_component_call_means_no_pacing_call(self, families, choice_on, fake_model):
        from apps.ai.services import adventure_director

        candidates = components.eligible(components.catalog(), SIGNAL, "PATHFINDER")
        assert len(candidates[: adventure_director.MAX_CANDIDATES]) > 1  # the director will ask
        fake = fake_model()
        two_options(families.a1)
        decision, called, choice = self.signal_turn(families.a1)
        assert called is True and decision["source"] == "AI"
        assert len(fake.requests) == 1
        assert_d2(choice)  # D2's value, no second call
        assert AIInteractionAudit.objects.count() == 1

    def test_no_component_call_leaves_the_pacing_call(
        self, families, choice_on, fake_model, monkeypatch
    ):
        from apps.ai.services import adventure_director

        monkeypatch.setattr(adventure_director, "MAX_CANDIDATES", 1)  # one candidate: no call
        fake = fake_model(pick(SUPPORT_IN_PLACE))
        two_options(families.a1)
        _decision, called, choice = self.signal_turn(families.a1)
        assert called is False
        assert (choice.source, choice.pacing) == ("AI", SUPPORT_IN_PLACE)
        assert len(fake.requests) == 1

    def test_a_failed_component_call_still_counts_as_spent(self, families, choice_on, fake_model):
        fake = fake_model(ProviderError())
        two_options(families.a1)
        decision, called, choice = self.signal_turn(families.a1)
        assert called is True and decision["source"] == "FALLBACK"
        assert len(fake.requests) == 1
        assert_d2(choice)

    def test_a_spent_call_never_calls_again(self, families, choice_on, fake_model):
        fake = fake_model()
        two_options(families.a1)
        result = director_pacing.choose(
            families.a1,
            SIGNAL,
            skill_id=SKILL,
            eligible_components=eligible_hints(),
            model_call_spent=True,
        )
        assert_d2(result)
        assert fake.requests == [] and not AIInteractionAudit.objects.exists()

    def test_decide_is_unchanged(self, families, choice_on, fake_model):
        from apps.ai.services import adventure_director

        fake_model()
        assert (
            adventure_director.decide(families.a1, SIGNAL)
            == (adventure_director.decide_with_call(families.a1, SIGNAL)[0])
        )

    @pytest.mark.parametrize("model_choice", [False, True])
    def test_at_most_one_call_whatever_the_flags(
        self, families, choice_on, fake_model, settings, model_choice
    ):
        settings.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = model_choice
        fake = fake_model()
        two_options(families.a1)
        self.signal_turn(families.a1)
        assert len(fake.requests) <= 1


# --- model_call_spent is required, and run_turn runs at most once per signal ------------------
# (manager ruling for AI-08, 2026-12-13, after LAI-09's note on #456: a composer that forgot the
# flag silently made two calls.)


class TestModelCallSpentIsRequired:
    def test_a_caller_that_omits_it_fails_loudly(self, families, choice_on):
        with pytest.raises(TypeError, match="model_call_spent"):
            director_pacing.choose(  # type: ignore[call-arg]
                families.a1, SIGNAL, skill_id=SKILL, eligible_components=eligible_hints()
            )

    def test_it_has_no_default(self):
        import inspect

        parameter = inspect.signature(director_pacing.choose).parameters["model_call_spent"]
        assert parameter.kind is inspect.Parameter.KEYWORD_ONLY
        assert parameter.default is inspect.Parameter.empty


@pytest.mark.postgres
@pytest.mark.django_db
class TestAtMostOneRunTurnPerSignal:
    """Counts `run_turn` itself in both modules, whatever the flags, the number of component
    candidates, the evidence and the outcome of the first call."""

    @pytest.fixture
    def counted(self, monkeypatch):
        from apps.ai.services import adventure_director, pipeline

        calls = []

        def counting(child, spec):
            calls.append(spec.input_category)
            return pipeline.run_turn(child, spec)

        monkeypatch.setattr(adventure_director, "run_turn", counting)
        monkeypatch.setattr(director_pacing, "run_turn", counting)
        return calls

    @pytest.mark.parametrize("model_choice", [False, True])
    @pytest.mark.parametrize("pacing_on", [False, True])
    @pytest.mark.parametrize("candidates", [1, 4])
    @pytest.mark.parametrize("evidence", ["two_options", "steady"])
    @pytest.mark.parametrize("first", ["answers", "fails"])
    def test_one_signal_never_runs_two_turns(
        self,
        families,
        choice_on,
        fake_model,
        settings,
        monkeypatch,
        counted,
        model_choice,
        pacing_on,
        candidates,
        evidence,
        first,
    ):
        from apps.ai.services import adventure_director

        settings.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = model_choice
        settings.LAI_AI_ADVENTURE_PACING_ENABLED = pacing_on
        monkeypatch.setattr(adventure_director, "MAX_CANDIDATES", candidates)
        fake_model(ProviderError()) if first == "fails" else fake_model()
        if evidence == "two_options":
            two_options(families.a1)
        _decision, called = adventure_director.decide_with_call(families.a1, SIGNAL)
        director_pacing.choose(
            families.a1,
            SIGNAL,
            skill_id=SKILL,
            eligible_components=eligible_hints(),
            model_call_spent=called,
        )
        assert len(counted) <= 1, counted
        assert called == (len(counted) == 1 and counted[0] != "ADVENTURE_DIRECTOR_PACING")
