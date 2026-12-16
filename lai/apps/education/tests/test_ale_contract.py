"""`tests/contracts/ale-v0.json` against both the real ALE port and `FakeAle` (NGE contract §5.5).

The same vector file drives both, so the fake cannot drift from the engine. The real side writes
answers through the real path (`SkillEvidence` then `mastery.apply_evidence`).
"""

import json
from datetime import datetime, timedelta
from pathlib import Path
from types import SimpleNamespace

import pytest

from apps.catalog.models import (
    Adventure,
    AdventureStep,
    ContentRelease,
    LearningObjective,
    World,
)
from apps.education import ale, mastery
from apps.education.ale_testing import FakeAle
from apps.education.models import LearningPreferences, SkillEvidence
from apps.game_sessions.models import AdventureSession, SessionKind, SessionStatus
from apps.users import services
from apps.users.models import ParentAccount

VECTORS = json.loads(
    (Path(__file__).resolve().parents[4] / "tests" / "contracts" / "ale-v0.json").read_text()
)
NOW = datetime.fromisoformat(VECTORS["now"])
CASES = VECTORS["cases"]
IDS = [case["name"] for case in CASES]


def _times(answers):
    start = NOW - timedelta(hours=2) - timedelta(minutes=len(answers))
    return [start + timedelta(minutes=i) for i in range(len(answers))]


def _unpack(row):
    code, result, support, *rest = row
    return code, result, support, (rest[0] if rest else "fake-realm")


def check(case, result):
    expect = case["expect"]
    for key in (
        "contract",
        "source",
        "reason",
        "adaptiveEnabled",
        "gaps",
        "realms",
        "recommendation",
    ):
        if key in expect:
            assert result[key] == expect[key], key
    skills = {s["objective"]: s for s in result["skills"]}
    if "skillCodes" in expect:
        assert list(skills) == expect["skillCodes"]
    if expect.get("skills") == {}:
        assert result["skills"] == []
    for code, fields in (expect.get("skills") or {}).items():
        for key, value in fields.items():
            assert skills[code][key] == value, (code, key)


def check_state(case, state):
    """`learner_state` has no request: an objective that is only offered is not in it, but every
    practised catalog objective is."""
    assert "recommendation" not in state
    present = {s["objective"] for s in state["skills"]}
    expect = {k: v for k, v in case["expect"].items() if k != "recommendation"}
    if "skills" in expect and expect["skills"]:
        kept = {c: f for c, f in expect["skills"].items() if c in present}
        if kept:
            expect["skills"] = kept
        else:
            del expect["skills"]
    check({"expect": expect}, state)
    known = set(case.get("subjects") or {}) | ale.CURRICULUM
    if state["source"] == "ENGINE":
        assert {_unpack(row)[0] for row in case["answers"]} & known <= present


def test_the_vectors_cover_every_reason_and_both_sources():
    reasons = set()
    sources = set()
    for case in CASES:
        rec = case["expect"].get("recommendation", {})
        reasons.update(rec.get("reasons", []))
        sources.add(case["expect"].get("source", "ENGINE"))
        fallback = case["expect"].get("reason")
        if fallback:
            reasons.add(fallback)
    assert set(ale.RECOMMEND_REASONS) <= reasons
    assert {"DISABLED", "ADAPTIVE_OFF"} <= reasons  # UNAVAILABLE is a DB fault: test_ale.py
    assert sources == {"ENGINE", "FALLBACK"}


@pytest.mark.parametrize("case", CASES, ids=IDS)
def test_the_fake_answers_every_vector(case):
    fake = FakeAle(
        enabled=case.get("flag", True),
        subjects=case.get("subjects"),
        mechanics=case.get("mechanics"),
        adventures=case.get("adventures", ()),
    )
    child = SimpleNamespace(pk="vector-child", age_band=case["ageBand"])
    fake.set_adaptive(child, case.get("adaptiveEnabled", True))
    for row, at in zip(case["answers"], _times(case["answers"]), strict=True):
        code, result, support, realm = _unpack(row)
        fake.answer(child, code, result, support, realm=realm, at=at)
    check(case, fake.recommend(child, case["request"], now=NOW))
    state = fake.learner_state(child, now=NOW)
    check_state(case, state)


def _author_adventures(adventures, release):
    """The case's authored adventures as catalog rows: one step practising its objectives."""
    for index, authored in enumerate(adventures):
        world = None
        if authored.get("world"):
            world, _ = World.objects.get_or_create(
                slug=authored["world"],
                defaults=dict(
                    title=authored["world"],
                    supported_age_bands=["SPROUT", "PATHFINDER", "EXPLORER"],
                    pack_version=1,
                    source={},
                    last_seen_release=release,
                ),
            )
        adventure = Adventure.objects.create(
            slug=f"vector-adventure-{index}",
            title=f"Vector adventure {index}",
            version=1,
            world=world,
            location_slug="vector-place",
            age_bands=list(authored.get("ageBands", ())),
            entry_step_id="s1",
            active=authored.get("active", True),
            source={},
            last_seen_release=release,
        )
        AdventureStep.objects.create(
            adventure=adventure,
            step_id="s1",
            position=0,
            step_type="choice",
            objective_ids=list(authored.get("objectives", ())),
            source={},
            last_seen_release=release,
        )


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize("case", CASES, ids=IDS)
def test_the_real_port_answers_every_vector(case, settings):
    settings.LAI_ALE_ENABLED = case.get("flag", True)
    release = ContentRelease.objects.create(
        content_digest="0" * 64, schema_version=1, export_tool="test", files=[], report={}
    )
    for code, subject in (case.get("subjects") or {}).items():
        LearningObjective.objects.create(
            code=code, domain=subject, title=code, source={}, last_seen_release=release
        )
    _author_adventures(case.get("adventures", ()), release)
    parent = ParentAccount.objects.get_or_create_for_cognito("sub-ale-vectors")
    child = services.create_child_profile(
        parent,
        nickname="Vector-Child",
        age_band=case["ageBand"],
        avatar_key="FOX",
        reading_mode="READ_ALONG",
        interests=[],
    )
    if not case.get("adaptiveEnabled", True):
        LearningPreferences.objects.create(child=child, adaptive_enabled=False)
    sessions = {}
    for row, at in zip(case["answers"], _times(case["answers"]), strict=True):
        code, result, support, realm = _unpack(row)
        if realm not in sessions:
            sessions[realm] = AdventureSession.objects.create(
                child=child,
                kind=SessionKind.REGION,
                region_id=realm,
                content_release=release,
                status=SessionStatus.PAUSED,
                started_at=at,
                last_activity_at=at,
                completed_at=None,
            )
        mastery.apply_evidence(
            SkillEvidence.objects.create(
                child=child,
                adventure_session=sessions[realm],
                learning_objective_code=code,
                evidence_type="STEP",
                result=result,
                support_level=support,
                observed_at=at,
            )
        )
    mechanics = case.get("mechanics") or {}

    def resolver(ids):
        return {mid: mechanics.get(mid, []) for mid in ids}

    check(case, ale.recommend(child, case["request"], now=NOW, mechanic_resolver=resolver))
    state = ale.learner_state(child, now=NOW)
    check_state(case, state)
