"""DAD's bounded model choice (`apps.quests.dad.ai`; LAI-AI-06 and AI-07, N9).

Acceptance (#532 section 12.2 rows 4 and 10): with AI unavailable the source is DETERMINISTIC,
and a slug outside the eligible set is never used. Uses the director tests' catalog, where the
first three startable adventures with mastery on are add-shells, measure-masts, count-crates (and
the-tale ranks fourth, so it is never an option).
"""

import json

import pytest

from apps.ai.models import AIInteractionAudit, AIServiceControl, SafetyEvent
from apps.ai.prompts import ADVENTURE_SELECTION_PERSONA, PERSONAS
from apps.ai.providers.base import InvalidModelResponse, ProviderError, ProviderTimeout
from apps.ai.providers.fake import GUARDRAIL_BLOCK
from apps.ai.services import usage
from apps.ai.tests import conftest as ai_conftest
from apps.education.models import LearningPreferences
from apps.education.tests import test_director
from apps.quests.dad import ai, select_next

_fresh_rate_limit_counters = ai_conftest._fresh_rate_limit_counters
fake_model = ai_conftest.fake_model
NOW, progress = test_director.NOW, test_director.progress
catalog = test_director.catalog  # fixtures and helpers shared with their home modules

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

TOP3 = ["add-shells", "measure-masts", "count-crates"]


class World:
    def __init__(self, startable=None):
        self.startable = startable

    def adventure_state(self, child, adventure):
        return {"mayStartNew": self.startable is None or adventure.slug in self.startable}


def pick(slug, disposition="ALLOW"):
    return {"adventureSlug": slug, "safetyDisposition": disposition}


@pytest.fixture
def ai_on(settings, catalog, families):
    settings.LAI_DAD_ENABLED = True
    settings.LAI_DAD_AI_SELECTION_ENABLED = True
    settings.LAI_ALE_ENABLED = True  # W-3: adaptive play is read from ALE's answer
    progress(families.a1, "counting-sets", exposure=3, independent=3, streak=3)


def select(child, startable=None):
    return select_next(child, registry=None, world=World(startable), now=NOW)


def assert_deterministic(selection, slug="add-shells"):
    assert selection.source == "DETERMINISTIC"
    assert selection.adventure_slug == slug
    assert "AI_CHOICE" not in selection.reasons


def audit(child):
    return AIInteractionAudit.objects.for_child(child).get()


# --- the contract, without a model ---------------------------------------------------------------


class TestValidateSelection:
    ELIGIBLE = ("a", "b")

    def check(self, raw):
        return ai.validate_selection(raw, eligible=self.ELIGIBLE, default="a")

    def test_an_eligible_slug_is_valid(self):
        assert self.check(pick("b")).turn == ai.selection_turn("b")

    @pytest.mark.parametrize(
        "raw",
        [
            pick("c"),
            pick(""),
            pick(None),
            pick(["a"]),
            {"adventureSlug": "a"},
            {**pick("a"), "spokenText": "Hi"},
            {"adventureSlug": "a", "safetyDisposition": "MAYBE"},
            "a",
            None,
        ],
    )
    def test_anything_else_is_invalid(self, raw):
        assert not hasattr(self.check(raw), "turn")

    @pytest.mark.parametrize("disposition", ["REDIRECT", "STOP"])
    def test_a_redirect_or_stop_keeps_the_default(self, disposition):
        assert self.check(pick("b", disposition)).turn == ai.selection_turn("a", disposition)

    def test_the_turn_has_no_words_for_a_child(self):
        assert ai.selection_turn("a")["spokenText"] == ""

    def test_the_schema_is_closed_to_the_options(self):
        schema = ai.output_schema([ai.Option("a", ()), ai.Option("b", ("x",))])
        assert schema["additionalProperties"] is False
        assert schema["properties"]["adventureSlug"]["enum"] == ["a", "b"]

    def test_the_persona_is_registered_and_keeps_the_safety_boundaries(self):
        assert PERSONAS["adventure-director-selection"] is ADVENTURE_SELECTION_PERSONA
        text = ADVENTURE_SELECTION_PERSONA.system_prompt
        assert "time limits or pressure" in text and "rewards, unlocks, progress" in text


# --- through the shared pipeline ------------------------------------------------------------------


class TestTheModelChoice:
    def test_an_eligible_pick_is_used(self, families, ai_on, fake_model):
        fake = fake_model(pick("count-crates"))
        selection = select(families.a1)
        assert (selection.source, selection.adventure_slug) == ("AI", "count-crates")
        assert "AI_CHOICE" in selection.reasons
        row = audit(families.a1)
        assert (row.validation_status, row.route_name, row.input_category) == (
            "VALID",
            "generateAdventureDirector",
            "ADVENTURE_DIRECTOR_SELECTION",
        )
        assert len(fake.requests) == 1

    def test_the_model_sees_only_closed_values(self, families, ai_on, fake_model):
        fake = fake_model(pick("measure-masts"))
        select(families.a1)
        sent = json.dumps([part.text for part in fake.requests[0].content])
        for slug in TOP3:
            assert slug in sent
        assert "the-tale" not in sent  # the fourth is never an option
        for private in (str(families.a1.pk), families.a1.nickname):
            assert private not in sent

    def test_the_default_fake_model_works(self, families, ai_on, fake_model):
        fake_model()
        selection = select(families.a1)
        assert (selection.source, selection.adventure_slug) == ("AI", "add-shells")

    @pytest.mark.parametrize("slug", ["the-tale", "unknown-place", "", "ADD-SHELLS"])
    def test_a_slug_outside_the_eligible_set_is_never_used(
        self,
        families,
        ai_on,
        fake_model,
        slug,
    ):
        fake_model(pick(slug))
        assert_deterministic(select(families.a1))
        assert audit(families.a1).validation_status == "INVALID_CONTENT"

    def test_an_adventure_the_child_may_not_start_is_never_an_option(
        self,
        families,
        ai_on,
        fake_model,
    ):
        fake_model(pick("measure-masts"))
        selection = select(families.a1, startable={"add-shells", "count-crates"})
        assert_deterministic(selection)
        assert audit(families.a1).validation_status == "INVALID_CONTENT"

    def test_one_option_makes_no_call(self, families, ai_on, fake_model):
        fake = fake_model()
        assert_deterministic(select(families.a1, startable={"count-crates"}), "count-crates")
        assert fake.requests == []


class TestEveryFailureIsDeterministic:
    @pytest.mark.parametrize(
        "failure",
        [ProviderTimeout(), ProviderError(), InvalidModelResponse(), RuntimeError()],
        ids=["timeout", "provider", "malformed", "unexpected"],
    )
    def test_provider_failures(self, families, ai_on, fake_model, failure):
        fake_model(failure)
        assert_deterministic(select(families.a1))
        assert audit(families.a1).fallback_used is True

    def test_the_guardrail(self, families, ai_on, fake_model):
        fake_model(GUARDRAIL_BLOCK)
        assert_deterministic(select(families.a1))
        assert SafetyEvent.objects.exists()

    @pytest.mark.parametrize("disposition", ["REDIRECT", "STOP"])
    def test_a_redirect_or_stop(self, families, ai_on, fake_model, disposition):
        fake_model(pick("count-crates", disposition))
        assert_deterministic(select(families.a1))
        assert SafetyEvent.objects.get().category == "adventure-director-selection"

    @pytest.mark.parametrize("disposition", ["REDIRECT", "STOP"])
    def test_a_redirect_or_stop_is_never_labelled_ai(self, families, disposition):
        """Even if the pipeline reported AI for a REDIRECT or STOP turn, the default is not."""
        from apps.ai.services.pipeline import TurnResult

        options = [ai.Option("a", ()), ai.Option("b", ())]
        turn = ai.selection_turn("a", disposition)
        with pytest.MonkeyPatch.context() as mp:
            mp.setattr(ai, "ai_selection_enabled", lambda: True)
            mp.setattr(ai, "run_turn", lambda child, spec: TurnResult(turn, "AI"))
            assert ai.choose(families.a1, options, adaptive=lambda child: True) == ai.Choice(
                "DETERMINISTIC", "a"
            )

    def test_the_parents_ai_switch_off(self, families, ai_on, fake_model):
        fake = fake_model()
        families.a1.ai_enabled = False
        families.a1.save()
        assert_deterministic(select(families.a1))
        assert fake.requests == [] and not AIInteractionAudit.objects.exists()

    def test_adaptive_play_off_makes_no_call(self, families, ai_on, fake_model):
        fake = fake_model()
        LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
        assert_deterministic(select(families.a1))
        assert fake.requests == [] and not AIInteractionAudit.objects.exists()

    def test_the_disabled_provider(self, families, ai_on, fake_model, settings):
        fake = fake_model()
        settings.LAI_AI_PROVIDER = "disabled"
        assert_deterministic(select(families.a1))
        assert fake.requests == []

    def test_the_kill_switch(self, families, ai_on, fake_model):
        AIServiceControl.objects.create(pk=1, model_calls_enabled=False)
        usage.clear_control_cache()
        fake = fake_model()
        assert_deterministic(select(families.a1))
        assert fake.requests == []

    def test_ale_off_means_adaptive_unknown_and_no_call(
        self, families, ai_on, fake_model, settings
    ):
        fake = fake_model()
        settings.LAI_ALE_ENABLED = False
        assert_deterministic(select(families.a1))
        assert fake.requests == [] and not AIInteractionAudit.objects.exists()

    @pytest.mark.parametrize("flag", ["LAI_DAD_AI_SELECTION_ENABLED", "LAI_DAD_ENABLED"])
    def test_either_flag_off_makes_no_call(self, families, ai_on, fake_model, settings, flag):
        fake = fake_model()
        setattr(settings, flag, False)
        selection = select(families.a1)
        assert selection.source in ("DETERMINISTIC", "FALLBACK")
        assert fake.requests == [] and not AIInteractionAudit.objects.exists()

    def test_flags_default_off(self, settings):
        del settings.LAI_DAD_AI_SELECTION_ENABLED
        settings.LAI_DAD_ENABLED = True
        assert ai.ai_selection_enabled() is False


class _Gate:
    """An ale.v0 double whose full load must never be used for the switch."""

    def __init__(self, answer):
        self.answer = answer

    def adaptive_enabled(self, child):
        return self.answer

    def learner_state(self, child):
        raise AssertionError("the full learner state is not read for the switch")


@pytest.mark.parametrize("answer, on", [(True, True), (False, False), (None, False), (1, False)])
def test_the_adaptive_switch_reads_only_ales_gate(families, answer, on):
    assert ai.adaptive_from(_Gate(answer))(families.a1) is on
    assert ai.adaptive_from(None)(families.a1) is False
