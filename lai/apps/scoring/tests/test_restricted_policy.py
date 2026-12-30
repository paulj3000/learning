"""The restricted economy policy (ADR-099, GE-102): stars, Learning Points and mastery milestones
only. XP, levels and coins can never award under it, and it is never approved for a deployed
environment."""

import pytest
from django.utils.timezone import now

from apps.catalog.models import Quest
from apps.quests.models import QuestProgress, QuestStatus
from apps.scoring import policies, reconcile, restricted_policy, rules
from apps.scoring.contracts import Currency, ScoringFact, SourceKind, Trust
from apps.scoring.models import AwardLedgerEntry, ProgressionProjection
from apps.scoring.restricted_policy import ALLOWED_CURRENCIES, ALLOWED_SOURCE_KINDS

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

TRUSTS = [Trust.SERVER_BOUNDED, Trust.SERVER_GRADED]


@pytest.fixture
def restricted(db):
    return restricted_policy.create_restricted_policy()


def fact(kind, ref="x/1", trust=Trust.SERVER_GRADED, **attributes):
    return ScoringFact(kind, ref, trust, now(), scope_key="s", attributes=attributes)


# --- The data ---------------------------------------------------------------------------------


def test_the_policy_is_a_draft_that_is_not_approved_and_not_a_fixture(restricted):
    assert restricted.status == "DRAFT"
    assert restricted.economy_approved_at is None and restricted.economy_approved_by is None
    assert restricted.is_development_fixture is False
    assert restricted_policy.restriction_problems(restricted) == []


def test_it_has_exactly_the_four_rules_and_one_level(restricted):
    got = {(r.rule_key, r.source_kind, r.currency, r.amount) for r in restricted.rules.all()}
    assert got == {
        ("correct-answer", SourceKind.ANSWER_CORRECT, Currency.LEARNING_POINTS, 100),
        ("learning-challenge", SourceKind.LEARNING_CHALLENGE, Currency.LEARNING_POINTS, 250),
        ("mastery-milestone", SourceKind.MASTERY_MILESTONE, Currency.LEARNING_POINTS, 500),
        ("adventure-star", SourceKind.ADVENTURE_STAR, Currency.STAR, 1),
    }
    assert restricted.level_thresholds == [0]
    restricted.full_clean()


def test_it_can_be_activated_but_activation_is_not_approval(restricted):
    active = policies.activate(restricted)
    assert active.status == "ACTIVE" and active.economy_approved_at is None


def test_rule_keys_match_the_fixture_so_award_keys_never_change():
    from apps.scoring import fixtures

    fixture_groups = {key for key, *_ in fixtures.DEV_RULES}
    assert {key for key, *_ in restricted_policy.RESTRICTED_RULES} <= fixture_groups


# --- Nothing outside the restriction can award -------------------------------------------------


@pytest.mark.parametrize("kind", list(SourceKind))
@pytest.mark.parametrize("trust", TRUSTS)
def test_no_source_kind_can_award_xp_or_coins_and_only_four_earn_anything(restricted, kind, trust):
    decisions = rules.decide(
        restricted.rule_specs(), fact(kind, trust=trust, itemCategory="COLLECTIBLE")
    )
    assert {d.currency for d in decisions} <= ALLOWED_CURRENCIES
    assert not {d.currency for d in decisions} & {Currency.XP, Currency.COINS}
    if kind in ALLOWED_SOURCE_KINDS:
        assert decisions, f"{kind} should earn under the restricted policy"
    else:
        assert decisions == [], f"{kind} must earn nothing under the restricted policy"


@pytest.mark.parametrize("kind", [SourceKind.JUMP_CHALLENGE, SourceKind.PLATFORM_COURSE])
def test_jumps_earn_nothing_even_when_claimed_with_server_trust(restricted, kind):
    assert rules.decide(restricted.rule_specs(), fact(kind)) == []


def test_a_client_reported_fact_never_awards(restricted):
    for kind in ALLOWED_SOURCE_KINDS:
        assert rules.decide(restricted.rule_specs(), fact(kind, trust=Trust.CLIENT_REPORTED)) == []


def test_there_is_no_level_to_reach_whatever_the_xp(restricted):
    for xp in (0, 1, 500, 10**6):
        progress = rules.level_for(xp, restricted.level_thresholds)
        assert progress.level == 1
        assert progress.next_level_xp is None


def test_adding_an_xp_coin_or_level_change_is_reported_as_outside_the_restriction(restricted):
    from apps.scoring.models import AwardRule

    AwardRule.objects.create(
        policy=restricted,
        rule_key="new-location",
        source_kind=SourceKind.LOCATION_FIRST_VISIT,
        currency=Currency.XP,
        amount=50,
        stacking_group="new-location",
    )
    AwardRule.objects.create(
        policy=restricted,
        rule_key="treasure-coin",
        source_kind=SourceKind.PICKUP_COLLECTED,
        currency=Currency.COINS,
        amount=10,
        stacking_group="treasure-coin",
    )
    restricted.level_thresholds = [0, 500]
    restricted.save()
    problems = restricted_policy.restriction_problems(restricted)
    assert any("XP" in p for p in problems)
    assert any("COINS" in p for p in problems)
    assert any("one level" in p for p in problems)


def test_the_development_fixture_is_not_the_restricted_policy(db):
    from apps.scoring import fixtures

    draft = fixtures.create_dev_policy()
    assert restricted_policy.restriction_problems(draft)


# --- Never approved for a deployed environment ------------------------------------------------


def test_an_unapproved_restricted_policy_awards_nothing_where_unapproved_is_refused(
    restricted, settings
):
    settings.LAI_SCORING_ENABLED = True
    settings.LAI_SCORING_ALLOW_UNAPPROVED = False
    policies.activate(restricted)
    assert policies.awarding_policy() is None


def test_the_engine_flag_off_awards_nothing_even_when_unapproved_is_allowed(restricted, settings):
    settings.LAI_SCORING_ENABLED = False
    settings.LAI_SCORING_ALLOW_UNAPPROVED = True
    policies.activate(restricted)
    assert policies.awarding_policy() is None


# --- End to end: real server flows under the restricted policy ---------------------------------


@pytest.fixture
def restricted_live(restricted, settings):
    settings.LAI_SCORING_ENABLED = True
    settings.LAI_SCORING_ALLOW_UNAPPROVED = True  # local and test only; production refuses it
    return policies.activate(restricted)


def test_a_completed_quest_a_first_visit_and_a_pickup_award_nothing_under_it(
    treasure, restricted_live
):
    child = treasure.families.a1
    at = now()
    QuestProgress.objects.create(
        child=child,
        quest=Quest.objects.get(slug=treasure.quest.slug),
        status=QuestStatus.COMPLETED,
        current_stage_id="s",
        started_at=at,
        last_updated_at=at,
        completed_at=at,
    )
    from apps.game_sessions import play

    session, _ = play.start_or_resume_region_session(child, treasure.region)
    reconcile.reconcile_child(child)
    reconcile.reconcile_child(child)
    got = AwardLedgerEntry.objects.filter(child=child)
    assert not got.filter(currency__in=[Currency.XP, Currency.COINS]).exists()
    assert not got.filter(
        source_kind__in=[SourceKind.QUEST_COMPLETED, SourceKind.LOCATION_FIRST_VISIT]
    ).exists()
    projection = ProgressionProjection.objects.filter(child=child).first()
    if projection is not None:
        assert (projection.xp, projection.coins) == (0, 0)
    assert session is not None


def test_a_correct_chest_answer_still_earns_learning_points_only(treasure, restricted_live):
    from apps.game_sessions import play

    child = treasure.families.a1
    session, _ = play.start_or_resume_region_session(child, treasure.region)
    attempt, _ = play.issue_chest_challenge(session, treasure.chest, seed=7)
    play.submit_chest_answer(child, attempt.pk, attempt.answer)
    reconcile.reconcile_child(child)
    got = AwardLedgerEntry.objects.filter(child=child, source_kind=SourceKind.LEARNING_CHALLENGE)
    assert [(e.currency, e.amount) for e in got] == [(Currency.LEARNING_POINTS, 250)]
    assert not AwardLedgerEntry.objects.filter(
        child=child, currency__in=[Currency.XP, Currency.COINS]
    ).exists()
    projection = ProgressionProjection.objects.get(child=child)
    assert (projection.xp, projection.coins, projection.learning_points) == (0, 0, 250)


# --- The setup command (no shell needed for Owner QA) ------------------------------------------


def run_command(*args):
    from io import StringIO

    from django.core.management import call_command

    out = StringIO()
    call_command("scoring_load_restricted_policy", *args, stdout=out)
    return out.getvalue()


def test_the_command_refuses_unless_unapproved_policies_are_allowed(db, settings):
    from django.core.management import CommandError

    settings.LAI_SCORING_ALLOW_UNAPPROVED = False
    with pytest.raises(CommandError, match="Refused"):
        run_command("--activate")
    from apps.scoring.models import ScoringPolicy

    assert not ScoringPolicy.objects.exists()


def test_the_command_creates_and_activates_without_approval_or_turning_the_engine_on(db, settings):
    settings.LAI_SCORING_ALLOW_UNAPPROVED = True
    settings.LAI_SCORING_ENABLED = False
    assert "created and activated" in run_command("--activate")
    active = policies.active_policy()
    assert restricted_policy.restriction_problems(active) == []
    assert active.economy_approved_at is None
    assert policies.engine_enabled() is False


def test_the_command_is_idempotent(db, settings):
    from apps.scoring.models import ScoringPolicy

    settings.LAI_SCORING_ALLOW_UNAPPROVED = True
    run_command("--activate")
    assert "already active" in run_command("--activate")
    assert ScoringPolicy.objects.count() == 1


def test_the_command_replaces_an_active_dev_fixture_with_the_restricted_policy(db, settings):
    from apps.scoring import fixtures

    settings.LAI_SCORING_ALLOW_UNAPPROVED = True
    policies.activate(fixtures.create_dev_policy())
    run_command("--activate")
    assert restricted_policy.restriction_problems(policies.active_policy()) == []
