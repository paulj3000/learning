"""The one restricted scoring policy the owner approved for development (ADR-099, GE-102).

Owner decision 2026-12-30 (D9): author and test ONE restricted policy that can award stars,
Learning Points and mastery milestones only. XP, levels and coins stay disabled. This module is
that policy as data, plus the check that proves a policy is inside the restriction.

What it is not:

* It is **not approved**. `economy_approved_at` is never set here, so `policies.awarding_policy`
  still refuses it wherever `LAI_SCORING_ALLOW_UNAPPROVED` is off (every deployed environment;
  production settings refuse the flag). Stamping it for an environment is the owner's separate
  approval after Owner QA (`policies.record_economy_approval`).
* It is **not active**. Creating it makes a DRAFT. Nothing here turns the engine on.
* The Learning Point amounts are the provisional development values, not pedagogically
  validated, and Learning Points are a record of questions answered and skills practised, not a
  measure of mastery.

Inside the restriction the policy has: one level (`[0]`, so a child is always level 1 and no
level can be reached), no rule in XP or COINS, and exactly the four rules below. Everything else
a child does (quests, puzzles, pickups, discoveries, adventures, realms, jumps) earns nothing.
"""

from .contracts import Currency, SourceKind
from .models import AwardRule, ScoringPolicy

RESTRICTED_POLICY_TITLE = "Restricted economy: stars, Learning Points and mastery milestones"

# One level only: nothing to reach, no progress bar, no "next level".
RESTRICTED_LEVEL_THRESHOLDS = [0]

# (rule key = stacking group, source kind, currency, amount). Keys match the development fixture
# so an award's idempotency key never changes between the two (a group rename would let earned
# awards repeat).
RESTRICTED_RULES = [
    ("correct-answer", SourceKind.ANSWER_CORRECT, Currency.LEARNING_POINTS, 100),
    ("learning-challenge", SourceKind.LEARNING_CHALLENGE, Currency.LEARNING_POINTS, 250),
    ("mastery-milestone", SourceKind.MASTERY_MILESTONE, Currency.LEARNING_POINTS, 500),
    ("adventure-star", SourceKind.ADVENTURE_STAR, Currency.STAR, 1),
]

ALLOWED_CURRENCIES = frozenset({Currency.STAR, Currency.LEARNING_POINTS})
ALLOWED_SOURCE_KINDS = frozenset(kind for _, kind, _, _ in RESTRICTED_RULES)


def restriction_problems(policy: ScoringPolicy) -> list[str]:
    """Every way `policy` is outside the restriction. Empty means it can award only stars and
    Learning Points, from the four allowed sources, with no level to reach."""
    problems = []
    if list(policy.level_thresholds or []) != RESTRICTED_LEVEL_THRESHOLDS:
        problems.append("levels: the restricted policy has exactly one level")
    if policy.is_development_fixture:
        problems.append("this is the development fixture, not the restricted policy")
    for rule in policy.rules.all():
        if rule.currency not in ALLOWED_CURRENCIES:
            problems.append(f"{rule.rule_key}: {rule.currency} can never award here")
        if rule.suppress:
            problems.append(f"{rule.rule_key}: the restricted policy has no suppress rules")
        elif rule.source_kind not in ALLOWED_SOURCE_KINDS:
            problems.append(f"{rule.rule_key}: {rule.source_kind} earns nothing here")
    return problems


def create_restricted_policy(key: str = "default") -> ScoringPolicy:
    """A new DRAFT version holding the restricted rules. Not approved, not active."""
    from django.db import transaction

    with transaction.atomic():
        latest = (
            ScoringPolicy.objects.select_for_update().filter(key=key).order_by("-version").first()
        )
        policy = ScoringPolicy.objects.create(
            key=key,
            version=(latest.version + 1) if latest else 1,
            title=RESTRICTED_POLICY_TITLE,
            notes=(
                "ADR-099 restricted policy: stars, Learning Points and mastery milestones only. "
                "Provisional Learning Point amounts. Not approved for any deployed environment."
            ),
            level_thresholds=list(RESTRICTED_LEVEL_THRESHOLDS),
            is_development_fixture=False,
        )
        for rule_key, kind, currency, amount in RESTRICTED_RULES:
            AwardRule.objects.create(
                policy=policy,
                rule_key=rule_key,
                source_kind=kind,
                currency=currency,
                amount=amount,
                stacking_group=rule_key,
            )
    return policy
