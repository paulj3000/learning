"""Mastery-adaptive Question Studio challenges (LAI-AI-04): difficulty, relief, replay, hints,
fallback, and no dependence on a model."""

from datetime import timedelta
from types import SimpleNamespace

import pytest
from django.utils import timezone

from apps.ai.providers import override_model_client
from apps.education.models import LearningPreferences, SkillProgress, SkillStatus
from apps.game_sessions.play import (
    change_session_status,
    issue_chest_challenge,
    start_or_resume_region_session,
    submit_chest_answer,
)
from apps.game_sessions.serializers import ChallengeResponseSerializer
from apps.question_studio import adaptive, selection, workflow
from apps.question_studio.models import QuestionPool, QuestionRevision

from .conftest import publish_questions

REGION = "treasure-rush-cove"
CHEST = "cove-chest"
SKILL = "multiplication-facts"

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


# --- pure rules ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("status", "difficulty", "relieved"),
    [
        (SkillStatus.LOCKED, "EASY", "EASY"),
        (SkillStatus.INTRODUCED, "EASY", "EASY"),
        (SkillStatus.DEVELOPING, "MEDIUM", "EASY"),
        (SkillStatus.PROFICIENT, "MEDIUM", "EASY"),
        (SkillStatus.MASTERED, "HARD", "MEDIUM"),
        ("SOMETHING_NEW", "EASY", "EASY"),
    ],
)
def test_mastery_sets_the_target_and_relief_steps_down_one_rung(status, difficulty, relieved):
    assert adaptive.target_for(status).difficulty == difficulty
    assert adaptive.target_for(status, relieved=True).difficulty == relieved


def rev(difficulty, skill=SKILL, name=None):
    return (SimpleNamespace(difficulty=difficulty, skill_code=skill, name=name or difficulty), None)


def test_choose_prefers_the_closest_difficulty_then_the_easier():
    pool = [rev("EASY"), rev("HARD")]
    medium = {SKILL: adaptive.target_for(SkillStatus.DEVELOPING)}
    assert adaptive.choose(pool, medium, "s", "c", 1)[0].difficulty == "EASY"  # tie: easier
    hard = {SKILL: adaptive.target_for(SkillStatus.MASTERED)}
    assert adaptive.choose(pool, hard, "s", "c", 1)[0].difficulty == "HARD"
    # A skill with no target is treated as unevidenced: easiest.
    assert adaptive.choose(pool, {}, "s", "c", 1)[0].difficulty == "EASY"
    # Off-ladder difficulties are served only when nothing else is left.
    assert adaptive.choose([rev("WEIRD"), rev("HARD")], {}, "s")[0].difficulty == "HARD"
    assert adaptive.choose([rev("WEIRD")], {}, "s")[0].difficulty == "WEIRD"
    assert adaptive.choose([], {}, "s") is None


def test_choose_is_replay_stable_and_varies_with_the_key():
    tier = [rev("EASY", name=str(i)) for i in range(8)]
    picks = {adaptive.choose(tier, {}, "session", "chest", n)[0].name for n in range(1, 30)}
    assert len(picks) > 1  # different attempts spread over the tier
    for n in range(1, 10):
        first = adaptive.choose(tier, {}, "session", "chest", n)
        assert all(adaptive.choose(tier, {}, "session", "chest", n) is first for _ in range(5))


@pytest.mark.parametrize(
    ("hint", "answer", "shown"),
    [
        ("Count in sixes.", 42, True),
        ("Count in sixes.", 6, True),  # "sixes" is not "six"
        ("The answer is 42.", 42, False),
        ("Think forty-two.", 42, False),
        ("Think Forty Two!", 42, False),
        ("Start at 142 and count back.", 42, True),  # 42 is not a whole number there
        ("Try six groups.", 6, False),
        ("One hundred and five", 105, True),  # "one hundred five" is not contiguous here
        ("one hundred five", 105, False),
        ("", 4, False),
        ("x" * (adaptive.MAX_HINT_LENGTH + 1), 4, False),
    ],
)
def test_a_hint_that_gives_the_answer_away_is_withheld(hint, answer, shown):
    revision = SimpleNamespace(content={"hint": hint})
    assert adaptive.safe_hint(revision, answer) == (hint.strip() if shown else "")


def test_number_words():
    assert adaptive.number_words(0) == "zero"
    assert adaptive.number_words(19) == "nineteen"
    assert adaptive.number_words(40) == "forty"
    assert adaptive.number_words(42) == "forty two"
    assert adaptive.number_words(900) == "nine hundred"
    assert adaptive.number_words(999) == "nine hundred ninety nine"
    assert adaptive.number_words(1000) == "" and adaptive.number_words(-1) == ""


# --- with the database --------------------------------------------------------------------------


def explorer(treasure):
    child = treasure.families.a1
    type(child).objects.filter(pk=child.pk).update(age_band="EXPLORER")
    child.refresh_from_db()
    return child


def ladder(reviewer, publisher, *, easy=2, medium=2, hard=2):
    """Published grade 3 questions at each difficulty, with distinct operands."""
    made = {}
    for start, (difficulty, count) in zip(
        (2, 10, 20), (("EASY", easy), ("MEDIUM", medium), ("HARD", hard)), strict=True
    ):
        if count:
            made[difficulty] = publish_questions(
                reviewer, publisher, count, start=start, difficulty=difficulty
            )
    QuestionPool.objects.create(
        name="Cove", enabled=True, region_id=REGION, entity_id=CHEST, grade="3", min_pool_size=1
    )
    return made


def progress(child, **counts):
    defaults = dict(
        exposure_count=0,
        independent_success_count=0,
        supported_success_count=0,
        consecutive_independent_correct=0,
        last_practiced_at=timezone.now(),
    )
    defaults.update(counts)
    return SkillProgress.objects.create(child=child, learning_objective_code=SKILL, **defaults)


MASTERED = dict(exposure_count=6, independent_success_count=6, consecutive_independent_correct=6)
DEVELOPING = dict(exposure_count=4, independent_success_count=1)


def difficulty_of(attempt):
    return QuestionRevision.objects.get(pk=attempt.bank_revision_id).difficulty


def issue(treasure, child):
    session, _ = start_or_resume_region_session(child, treasure.region)
    return session, issue_chest_challenge(session, treasure.chest)[0]


@pytest.mark.parametrize(
    ("counts", "expected"),
    [(None, "EASY"), (DEVELOPING, "MEDIUM"), (MASTERED, "HARD")],
)
@pytest.mark.usefixtures("objective")
def test_difficulty_follows_mastery(treasure, reviewer, publisher, counts, expected):
    ladder(reviewer, publisher)
    child = explorer(treasure)
    if counts:
        progress(child, **counts)
    _, attempt = issue(treasure, child)
    assert attempt.source == "BANK" and difficulty_of(attempt) == expected


@pytest.mark.parametrize("counts", [None, DEVELOPING, MASTERED])
@pytest.mark.usefixtures("objective")
def test_with_adaptive_play_off_every_child_gets_the_fixed_easiest_target(
    treasure, reviewer, publisher, counts
):
    """N3 (owner, 2026-12-16): the parent's switch off reads no evidence; the pick is the one a
    child with no practice gets, whatever the mastery (fixed and deterministic)."""
    ladder(reviewer, publisher)
    child = explorer(treasure)
    if counts:
        progress(child, **counts)
    LearningPreferences.objects.create(child=child, adaptive_enabled=False)
    _, attempt = issue(treasure, child)
    assert attempt.source == "BANK" and difficulty_of(attempt) == "EASY"
    assert adaptive.skill_statuses(child, [SKILL]) == {SKILL: "INTRODUCED"}


@pytest.mark.usefixtures("objective")
def test_switching_adaptive_play_back_on_restores_mastery_targets(treasure, reviewer, publisher):
    ladder(reviewer, publisher)
    child = explorer(treasure)
    progress(child, **MASTERED)
    LearningPreferences.objects.create(child=child, adaptive_enabled=True)
    _, attempt = issue(treasure, child)
    assert difficulty_of(attempt) == "HARD"


@pytest.mark.usefixtures("objective")
def test_a_siblings_adaptive_setting_never_changes_this_childs_pick(treasure, reviewer, publisher):
    ladder(reviewer, publisher)
    child = explorer(treasure)
    progress(child, **MASTERED)
    LearningPreferences.objects.create(child=treasure.families.a2, adaptive_enabled=False)
    _, attempt = issue(treasure, child)
    assert difficulty_of(attempt) == "HARD"


@pytest.mark.usefixtures("objective")
def test_review_decay_lowers_the_target(treasure, reviewer, publisher):
    ladder(reviewer, publisher)
    child = explorer(treasure)
    progress(child, **MASTERED, last_practiced_at=timezone.now() - timedelta(days=30))
    assert adaptive.skill_statuses(child, [SKILL]) == {SKILL: SkillStatus.PROFICIENT}
    assert difficulty_of(issue(treasure, child)[1]) == "MEDIUM"


@pytest.mark.usefixtures("objective")
def test_a_missing_difficulty_falls_back_to_the_closest_easier_one(treasure, reviewer, publisher):
    ladder(reviewer, publisher, medium=0)
    child = explorer(treasure)
    progress(child, **DEVELOPING)  # target MEDIUM: EASY and HARD are equally close
    assert difficulty_of(issue(treasure, child)[1]) == "EASY"


@pytest.mark.usefixtures("objective")
def test_a_wrong_answer_eases_the_retry_without_demoting_the_skill(treasure, reviewer, publisher):
    ladder(reviewer, publisher)
    child = explorer(treasure)
    progress(child, **DEVELOPING)
    session, first = issue(treasure, child)
    assert difficulty_of(first) == "MEDIUM"
    submit_chest_answer(child, first.pk, wrong(first))
    # One wrong answer is evidence, not a demotion: the status the next chest reads is unchanged.
    assert adaptive.skill_statuses(child, [SKILL])[SKILL] == SkillStatus.DEVELOPING
    retry = issue_chest_challenge(session, treasure.chest)[0]
    assert retry.bank_revision_id != first.bank_revision_id
    assert difficulty_of(retry) == "EASY"  # relief, scoped to this chest's retry
    # The relief is not stored: a fresh session aims at the skill's target again.
    change_session_status(child, session.pk, "complete")
    _, later = issue(treasure, child)
    assert difficulty_of(later) == "MEDIUM"


def wrong(attempt):
    return next((c for c in attempt.choices if c != attempt.answer), attempt.answer + 1)


@pytest.mark.usefixtures("objective")
def test_selection_replays_identically(treasure, reviewer, publisher):
    ladder(reviewer, publisher, easy=5, medium=0, hard=0)
    child = explorer(treasure)
    session, _ = start_or_resume_region_session(child, treasure.region)
    picks = {
        selection.pick_bank_challenge("EXPLORER", session, REGION, CHEST).revision.pk
        for _ in range(5)
    }
    assert len(picks) == 1
    attempt, created = issue_chest_challenge(session, treasure.chest)
    again, created_again = issue_chest_challenge(session, treasure.chest)
    assert created and not created_again and again.pk == attempt.pk
    assert attempt.bank_revision_id in picks


@pytest.mark.usefixtures("objective")
def test_an_exhausted_ladder_falls_back_to_the_authored_challenge(treasure, reviewer, publisher):
    ladder(reviewer, publisher, easy=1, medium=1, hard=0)
    child = explorer(treasure)
    session, _ = start_or_resume_region_session(child, treasure.region)
    sources = []
    for _ in range(3):
        attempt = issue_chest_challenge(session, treasure.chest)[0]
        sources.append((attempt.source, attempt.bank_revision_id and difficulty_of(attempt)))
        submit_chest_answer(child, attempt.pk, wrong(attempt))
    assert sources[0] == ("BANK", "EASY") and sources[1] == ("BANK", "MEDIUM")
    assert sources[2] == ("GENERATED", None)


class _NoModel:
    """A model client that fails the test if anything reaches it."""

    def __getattr__(self, name):
        raise AssertionError(f"challenge selection called the model ({name})")


@pytest.mark.usefixtures("objective")
def test_selection_and_hints_never_reach_a_model(treasure, reviewer, publisher, monkeypatch):
    from apps.ai.services import pipeline

    def no_turn(*args, **kwargs):
        raise AssertionError("challenge selection ran an AI turn")

    monkeypatch.setattr(pipeline, "run_turn", no_turn)
    ladder(reviewer, publisher)
    child = explorer(treasure)
    with override_model_client(_NoModel()):
        _, attempt = issue(treasure, child)
        body = ChallengeResponseSerializer().to_representation(attempt)
    assert attempt.source == "BANK" and body["hints"] == ["Count in sixes."]


# --- hints in the challenge response -----------------------------------------------------------


@pytest.mark.usefixtures("objective")
def test_bank_hints_are_served_without_the_answer(treasure, reviewer, publisher):
    ladder(reviewer, publisher, easy=3, medium=0, hard=0)
    child = explorer(treasure)
    _, attempt = issue(treasure, child)
    body = ChallengeResponseSerializer().to_representation(attempt)
    assert body["hints"] == ["Count in sixes."]
    assert "answer" not in body["challenge"] and str(attempt.answer) not in body["hints"][0]


@pytest.mark.usefixtures("objective")
def test_a_leaking_or_retired_hint_is_not_served(treasure, reviewer, publisher):
    # 2 x 3 = 6: "six" in the hint gives it away.
    publish_questions(reviewer, publisher, 1, start=2, hint="It is six.")
    QuestionPool.objects.create(
        name="Cove", enabled=True, region_id=REGION, entity_id=CHEST, grade="3", min_pool_size=1
    )
    child = explorer(treasure)
    _, attempt = issue(treasure, child)
    assert attempt.answer == 6
    assert ChallengeResponseSerializer().to_representation(attempt)["hints"] == []

    revision = QuestionRevision.objects.get(pk=attempt.bank_revision_id)
    assert adaptive.safe_hint(revision, attempt.answer) == ""
    workflow.retire(revision, publisher)
    assert selection.bank_hints(attempt) == []


@pytest.mark.usefixtures("objective")
def test_a_retired_revision_hint_is_withdrawn_from_an_outstanding_attempt(
    treasure, reviewer, publisher
):
    ladder(reviewer, publisher, easy=3, medium=0, hard=0)
    child = explorer(treasure)
    _, attempt = issue(treasure, child)
    assert selection.bank_hints(attempt) == ["Count in sixes."]
    workflow.retire(QuestionRevision.objects.get(pk=attempt.bank_revision_id), publisher)
    assert selection.bank_hints(attempt) == []


def test_generated_challenges_have_no_bank_hints():
    attempt = SimpleNamespace(source="GENERATED", bank_revision_id=None, answer=4)
    assert selection.bank_hints(attempt) == []
