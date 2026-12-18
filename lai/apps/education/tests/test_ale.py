"""The real `ale.v0` port: reads, isolation, fallback faults and boundaries (NGE ALE).

The recommendation rules themselves are pinned by the shared vectors (`test_ale_contract.py`),
which the real port and `FakeAle` both answer. Evidence here goes through the real path
(`SkillEvidence` then `mastery.apply_evidence`).
"""

import ast
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from django.db import DatabaseError, connection
from django.test.utils import CaptureQueriesContext

from apps.catalog.models import ContentRelease
from apps.education import ale, ale_levels, ale_testing, mastery
from apps.education.models import LearningPreferences, SkillEvidence, SkillProgress
from apps.game_sessions.models import AdventureSession, SessionKind, SessionStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

NOW = datetime(2026, 12, 16, 12, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def ale_on(settings):
    settings.LAI_ALE_ENABLED = True


@pytest.fixture
def release(db):
    return ContentRelease.objects.create(
        content_digest="0" * 64, schema_version=1, export_tool="test", files=[], report={}
    )


@pytest.fixture
def answer(release):
    """answer(child, code, result, support=0): one server-graded answer, folded into mastery."""
    sessions = {}
    clock = {"t": NOW - timedelta(hours=2)}

    def give(child, code, result, support=0):
        if child.pk not in sessions:
            sessions[child.pk] = AdventureSession.objects.create(
                child=child,
                kind=SessionKind.REGION,
                region_id="test-region",
                content_release=release,
                status=SessionStatus.PAUSED,
                started_at=clock["t"],
                last_activity_at=clock["t"],
                completed_at=None,
            )
        clock["t"] += timedelta(minutes=1)
        row = SkillEvidence.objects.create(
            child=child,
            adventure_session=sessions[child.pk],
            learning_objective_code=code,
            evidence_type="STEP",
            result=result,
            support_level=support,
            observed_at=clock["t"],
        )
        mastery.apply_evidence(row)

    return give


def by_skill(state):
    return {s["objective"]: s for s in state["skills"]}


# --- fallback and gates -----------------------------------------------------------------------


def test_with_the_flag_off_nothing_about_the_child_is_read(families, settings):
    settings.LAI_ALE_ENABLED = False
    with CaptureQueriesContext(connection) as queries:
        result = ale.recommend(families.a1, {"objectives": ["counting-sets"]}, now=NOW)
        ale.learner_state(families.a1, now=NOW)
    assert len(queries) == 0
    assert result["source"] == "FALLBACK" and result["reason"] == "DISABLED"


def test_the_flag_defaults_off(settings):
    del settings.LAI_ALE_ENABLED
    assert ale.enabled() is False


def test_the_parents_adaptive_switch_off_reads_no_evidence(families, answer):
    answer(families.a1, "counting-sets", "INCORRECT")
    LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
    with CaptureQueriesContext(connection) as queries:
        state = ale.learner_state(families.a1, now=NOW)
    assert state["reason"] == "ADAPTIVE_OFF" and state["adaptiveEnabled"] is False
    sql = " ".join(q["sql"] for q in queries)
    assert "education_skillprogress" not in sql and "education_skillevidence" not in sql


def test_a_database_error_is_the_fallback_never_an_exception(families, monkeypatch):
    def broken(*_args):
        raise DatabaseError("boom")

    monkeypatch.setattr(ale, "_load", broken)
    assert ale.learner_state(families.a1, now=NOW)["reason"] == "UNAVAILABLE"
    result = ale.recommend(families.a1, {"objectives": ["patterns"]}, now=NOW)
    assert result["source"] == "FALLBACK" and result["reason"] == "UNAVAILABLE"
    assert result["recommendation"]["objective"] == "patterns"


def test_the_parents_adaptive_switch_off_makes_recommend_the_authored_fallback(families, answer):
    """N3 on the port DAD consumes: the same answer a child with no practice gets, read from no
    evidence, and never `source: ENGINE` (DAD then keeps its authored objective)."""
    request = {"objectives": ["observation", "counting-sets"]}
    for _ in range(3):
        answer(families.a1, "counting-sets", "INCORRECT")
    LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
    with CaptureQueriesContext(connection) as queries:
        result = ale.recommend(families.a1, request, now=NOW)
    sql = " ".join(q["sql"] for q in queries)
    assert "education_skillprogress" not in sql and "education_skillevidence" not in sql
    assert result == ale.fallback("ADAPTIVE_OFF", request["objectives"], adaptive=False)
    assert result["recommendation"]["startingHintLevel"] == 0
    assert ale.recommend(families.a1, request, now=NOW) == result  # deterministic


@pytest.mark.parametrize("reason", ["DISABLED", "ADAPTIVE_OFF", "UNAVAILABLE"])
def test_every_fallback_is_independent_of_the_childs_evidence(
    families, answer, settings, monkeypatch, reason
):
    """Each fallback is the authored answer, whatever the child did, and never ENGINE."""
    request = {"objectives": ["patterns", "counting-sets"]}

    def gate(child):
        if reason == "DISABLED":
            settings.LAI_ALE_ENABLED = False
        elif reason == "ADAPTIVE_OFF":
            LearningPreferences.objects.update_or_create(
                child=child, defaults={"adaptive_enabled": False}
            )
        else:
            monkeypatch.setattr(
                ale, "_load", lambda *a, **k: (_ for _ in ()).throw(DatabaseError())
            )

    gate(families.a1)
    fresh = ale.recommend(families.a1, request, now=NOW)
    settings.LAI_ALE_ENABLED = True
    for _ in range(3):
        answer(families.a1, "patterns", "INCORRECT")
    for _ in range(5):
        answer(families.a1, "counting-sets", "CORRECT")
    gate(families.a1)
    practised = ale.recommend(families.a1, request, now=NOW)
    assert practised == fresh
    assert practised["source"] == "FALLBACK" and practised["reason"] == reason
    rec = practised["recommendation"]
    assert rec["objective"] == "patterns" and rec["startingHintLevel"] == 0
    assert rec["difficulty"] == ale.FALLBACK_DIFFICULTY


def test_an_unavailable_ai_provider_changes_nothing_m3(families, answer, settings):
    """§12.2 row 3, mode M3: ALE calls no model, so with the AI unavailable the answer is the same
    ENGINE answer (an objective, a difficulty and a starting hint level of 0 or 1)."""
    request = {"objectives": ["observation", "counting-sets"]}
    for _ in range(3):
        answer(families.a1, "counting-sets", "INCORRECT")
    settings.LAI_AI_PROVIDER = "fake"
    m1 = ale.recommend(families.a1, request, now=NOW)
    settings.LAI_AI_PROVIDER = "disabled"
    m3 = ale.recommend(families.a1, request, now=NOW)
    assert m3 == m1 and m3["source"] == "ENGINE"
    rec = m3["recommendation"]
    assert rec["objective"] in request["objectives"] and rec["difficulty"]
    assert rec["startingHintLevel"] in (0, 1)
    assert ale.learner_state(families.a1, now=NOW)["source"] == "ENGINE"


@pytest.mark.parametrize("case", ["on", "adaptive_off", "disabled", "unavailable"])
def test_adaptive_enabled_is_learner_states_answer_from_the_gate_alone(
    families, answer, settings, monkeypatch, case
):
    """`adaptive_enabled` equals `learner_state()["adaptiveEnabled"]` in every case, reads no
    evidence, and the fake agrees."""
    answer(families.a1, "counting-sets", "INCORRECT")
    fake = ale_testing.FakeAle()
    if case == "adaptive_off":
        LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
        fake.set_adaptive(families.a1, False)
    elif case == "disabled":
        settings.LAI_ALE_ENABLED = False
        fake = ale_testing.FakeAle(enabled=False)
    expected = {"on": True, "adaptive_off": False, "disabled": None, "unavailable": None}[case]
    if case == "unavailable":

        def broken(child):
            raise DatabaseError("boom")

        monkeypatch.setattr(ale.learning_profile, "adaptive_enabled", broken)
    else:
        assert ale.learner_state(families.a1, now=NOW)["adaptiveEnabled"] is expected
        assert fake.adaptive_enabled(families.a1) is expected
    with CaptureQueriesContext(connection) as queries:
        assert ale.adaptive_enabled(families.a1) is expected
    assert len(queries) <= 1
    sql = " ".join(q["sql"] for q in queries)
    assert "education_skillprogress" not in sql and "education_skillevidence" not in sql


def test_adaptive_enabled_follows_only_this_childs_parent_switch(families):
    LearningPreferences.objects.create(child=families.a2, adaptive_enabled=False)
    LearningPreferences.objects.create(child=families.b1, adaptive_enabled=False)
    assert ale.adaptive_enabled(families.a1) is True
    assert ale.adaptive_enabled(families.a2) is False


def test_a_malformed_request_is_an_empty_one(families):
    for request in (None, "counting-sets", {"objectives": "counting-sets"}, {"objectives": [1]}):
        rec = ale.recommend(families.a1, request, now=NOW)["recommendation"]
        assert rec["objective"] is None and rec["reasons"] == ["NO_CANDIDATE"]


# --- real-port behaviour the vectors cannot express -------------------------------------------


def test_review_decay_applies_at_read_time(families, answer):
    for _ in range(5):
        answer(families.a1, "counting-sets", "CORRECT")
    later = NOW + timedelta(days=mastery.REVIEW_DECAY_DAYS + 1)
    skills = by_skill(ale.learner_state(families.a1, now=later))
    assert skills["counting-sets"]["status"] == "PROFICIENT"


def test_the_answer_is_deterministic_and_follows_the_callers_order_on_ties(families):
    request = {"objectives": ["observation", "counting-sets"]}
    first = ale.recommend(families.a1, request, now=NOW)
    assert first == ale.recommend(families.a1, request, now=NOW)
    assert first["recommendation"]["objective"] == "observation"
    swapped = ale.recommend(families.a1, {"objectives": ["counting-sets", "observation"]}, now=NOW)
    assert swapped["recommendation"]["objective"] == "counting-sets"


def test_the_starting_hint_level_stays_in_the_contract_range():
    for pattern in ("NONE", "STALLED", "NEEDS_SUPPORT", "INCONSISTENT"):
        for mistake in (False, True):
            assert 0 <= ale.starting_hint_level(pattern, mistake) <= ale.MAX_STARTING_HINT_LEVEL


def test_without_the_eml_port_offered_mechanics_resolve_to_nothing(families, settings):
    # Pinned off, so this holds in every mode (§12.6 F2: M1 turns EML on).
    settings.LAI_EML_ENABLED = False
    rec = ale.recommend(families.a1, {"mechanics": ["puzzle:ORDER_SEQUENCE"]}, now=NOW)
    assert rec["recommendation"]["reasons"] == ["NO_CANDIDATE", "MECHANICS_UNRESOLVED"]


def test_mechanics_resolve_through_the_eml_port_only_to_curriculum_codes(families, monkeypatch):
    """Against a stand-in for the EML v0 port (`definition(id).skill_codes`, #530 at b80a48eb)."""
    import sys
    from types import ModuleType, SimpleNamespace

    port = ModuleType("apps.regions.mechanics")
    known = {
        "puzzle:ORDER_SEQUENCE": ("patterns", "sequencing"),  # sequencing: no catalog row here
        "puzzle:SORT": ("no-such-code",),
    }

    def definition(mechanic_id):
        if mechanic_id == "puzzle:OFF":
            raise RuntimeError("off")  # MechanicsDisabled
        if mechanic_id not in known:
            raise LookupError(mechanic_id)  # UnknownMechanic
        return SimpleNamespace(skill_codes=known[mechanic_id])

    port.definition = definition
    monkeypatch.setitem(sys.modules, "apps.regions.mechanics", port)
    import apps.regions

    monkeypatch.setattr(apps.regions, "mechanics", port, raising=False)
    ids = ["puzzle:ORDER_SEQUENCE", "puzzle:SORT", "puzzle:OFF", "puzzle:NONE"]
    raw = ale.resolve_mechanics(ids)
    assert raw == {
        "puzzle:ORDER_SEQUENCE": ["patterns", "sequencing"],
        "puzzle:SORT": ["no-such-code"],
        "puzzle:OFF": [],
        "puzzle:NONE": [],
    }
    # Only catalog objective codes survive (no catalog rows here: the curriculum only).
    assert ale.known_only(raw, ale.catalog_codes())["puzzle:ORDER_SEQUENCE"] == ["patterns"]
    assert ale.known_only(raw, ale.catalog_codes())["puzzle:SORT"] == []
    rec = ale.recommend(families.a1, {"mechanics": ["puzzle:SORT"]}, now=NOW)
    assert rec["recommendation"]["reasons"] == ["NO_CANDIDATE", "MECHANICS_UNRESOLVED"]


# --- read-only, isolation, separation ---------------------------------------------------------


def test_ale_writes_nothing(families, answer):
    for _ in range(3):
        answer(families.a1, "counting-sets", "INCORRECT")
    before = (SkillProgress.objects.count(), SkillEvidence.objects.count())
    with CaptureQueriesContext(connection) as queries:
        ale.recommend(families.a1, {"objectives": ["counting-sets"]}, now=NOW)
    statements = [q["sql"].lstrip().split()[0].upper() for q in queries]
    assert set(statements) <= {"SELECT"}
    assert (SkillProgress.objects.count(), SkillEvidence.objects.count()) == before


def test_a_sibling_or_another_family_never_changes_this_childs_answer(families, answer):
    request = {"objectives": ["counting-sets", "observation"]}
    alone = ale.recommend(families.a1, request, now=NOW)
    for other in (families.a2, families.b1):
        for _ in range(3):
            answer(other, "counting-sets", "INCORRECT")
        for _ in range(5):
            answer(other, "observation", "CORRECT")
    assert ale.recommend(families.a1, request, now=NOW) == alone
    assert by_skill(ale.learner_state(families.a2, now=NOW))["counting-sets"]["repeatedMistake"]


def test_a_sibling_or_another_family_never_changes_this_childs_learner_state(families, answer):
    """Every learner_state field, the slice-2 ones included (curriculum, progression, realms)."""
    answer(families.a1, "counting-sets", "CORRECT")
    alone = ale.learner_state(families.a1, now=NOW)
    for other in (families.a2, families.b1):
        for _ in range(3):
            answer(other, "counting-sets", "INCORRECT")
        for _ in range(5):
            answer(other, "observation", "CORRECT")
    assert ale.learner_state(families.a1, now=NOW) == alone


def test_a_siblings_newer_misses_never_become_this_childs_repeated_mistake(families, answer):
    answer(families.a1, "counting-sets", "CORRECT")
    answer(families.a1, "counting-sets", "CORRECT")
    for other in (families.a2, families.b1):  # newer than a1's answers
        for _ in range(3):
            answer(other, "counting-sets", "INCORRECT")
    skill = by_skill(ale.learner_state(families.a1, now=NOW))["counting-sets"]
    assert skill["repeatedMistake"] is False
    assert skill["recentSupport"] == "INDEPENDENT"
    assert skill["realms"] == ["test-region"]
    assert skill["history"] == {"independent": 2, "supported": 0, "missed": 0}


def test_the_output_names_no_child(families, answer):
    for _ in range(3):
        answer(families.a1, "counting-sets", "INCORRECT")
    text = repr(ale.recommend(families.a1, {"objectives": ["counting-sets"]}, now=NOW))
    for child in (families.a1, families.a2, families.b1):
        assert str(child.pk) not in text and child.nickname not in text
    assert "Secret-Interest" not in text


def _imports(module) -> set[str]:
    tree = ast.parse(Path(module.__file__).read_text())
    found = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            found.add("." * node.level + (node.module or ""))
        elif isinstance(node, ast.Import):
            found.update(alias.name for alias in node.names)
    return found


def test_ale_never_reads_the_game_score_calls_a_model_or_imports_dad():
    """Mastery stays separate from score (no `apps.scoring`); no AI pipeline or provider; no
    DAD (`apps.ai.adventure`, `apps.quests`); EML only through its v0 port
    (`apps.regions.mechanics`)."""
    for module in (ale, ale_levels, ale_testing):
        found = _imports(module)
        assert not any("scoring" in m for m in found), found
        assert not any(
            m.startswith(("apps.ai", "apps.quests", "boto3", "anthropic")) for m in found
        )
        assert not any(m.startswith("apps.regions") and m != "apps.regions" for m in found), found
        assert not any("game_sessions" in m for m in found), found  # no new C1 edge
        # Outcome values are ALE's own (pinned to the step engine in test_ale_outcome.py).
        assert not any(m.startswith("apps.adventures") for m in found), found
