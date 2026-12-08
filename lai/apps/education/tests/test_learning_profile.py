"""Child learning profiles and mastery tracking (LAI-AI-03).

Cold start, persistence of the parent's preferences, evidence across realms, confidence, the
adaptive switch (and its effect on the AI learner summary), data minimization, motor/academic
separation and the child-scoped access checklist (docs/TESTING_STRATEGY.md).
"""

import ast
import json
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from django.db import DatabaseError, IntegrityError, transaction

from apps.ai.services import learner
from apps.education import learning_profile
from apps.education.models import LearningPreferences, SkillProgress
from apps.game_sessions import services

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

PROFILE = "learning-profile/"
PREFS = "learning-profile/preferences/"


def url(child, rest):
    return f"/api/v1/children/{child.pk}/{rest}"


def answer(child, session, value):
    return services.submit_answer(
        child,
        session.pk,
        step_id="count",
        answer={"kind": "number-input", "value": value},
        request_id=uuid.uuid4(),
    )


def patch(client, child, body):
    return client.patch(url(child, PREFS), json.dumps(body), "application/json")


# --- confidence (pure) -------------------------------------------------------------------------


def test_confidence_measures_evidence_not_correctness():
    assert learning_profile.confidence(0, 0) == 0.0
    assert learning_profile.confidence(12, 12) == 1.0
    assert learning_profile.confidence(12, 0) == 1.0  # consistently "not yet" is also settled
    assert learning_profile.confidence(12, 6) == 0.5  # a coin flip is the least settled
    assert learning_profile.confidence(3, 3) < learning_profile.confidence(6, 6)
    assert learning_profile.confidence(30, 30) == 1.0  # saturates, never above 1


# --- cold start --------------------------------------------------------------------------------


def test_a_new_child_gets_an_age_band_profile_without_creating_rows(families, api):
    response = api(families.a).get(url(families.a1, PROFILE))
    assert response.status_code == 200
    body = response.json()
    assert body["coldStart"] is True
    assert body["ageBand"] == "PATHFINDER"
    assert body["skills"] == [] and body["subjects"] == []
    assert body["preferences"] == {
        "adaptiveEnabled": True,
        "preferredModality": "NO_PREFERENCE",
        "sessionPace": "NO_PREFERENCE",
        "saved": False,
    }
    assert body["adaptive"] == {
        "source": "AGE_BAND",
        "ageBand": "PATHFINDER",
        "skills": {},
        "preferredModality": None,
        "sessionPace": None,
    }
    assert not LearningPreferences.objects.exists()


def test_cold_start_is_deterministic(families):
    now = "2026-12-05T12:00:00+00:00"
    assert learning_profile.build_profile(families.a1, now=now) == learning_profile.build_profile(
        families.a1, now=now
    )


# --- evidence across realms --------------------------------------------------------------------


def test_graded_answers_become_skill_evidence_with_their_realm(
    families, api, ai_catalog, start_session
):
    session = start_session(families.a1)
    answer(families.a1, session, 3)  # wrong
    answer(families.a1, session, 4)  # right after a miss: mastery counts it as supported
    body = api(families.a).get(url(families.a1, PROFILE)).json()
    assert body["coldStart"] is False
    [skill] = body["skills"]
    assert skill == {
        "objective": "counting-sets",
        "subject": "numeracy",
        "status": skill["status"],
        "errorPattern": skill["errorPattern"],
        "attempts": 2,
        "independentSuccesses": 0,
        "supportedSuccesses": 1,
        "confidence": learning_profile.confidence(2, 0),
        "realms": ["home-island"],
    }
    [subject] = body["subjects"]
    assert subject["subject"] == "numeracy" and subject["attempts"] == 2
    assert subject["realms"] == ["home-island"]
    assert body["adaptive"]["source"] == "EVIDENCE"
    assert set(body["adaptive"]["skills"]) == {"counting-sets"}


def test_review_decay_is_applied_at_read_time(families):
    SkillProgress.objects.create(
        child=families.a1,
        learning_objective_code="counting-sets",
        exposure_count=6,
        independent_success_count=6,
        consecutive_independent_correct=6,
        recent_level="MASTERED",
        error_pattern="NONE",
        last_practiced_at=datetime(2026, 1, 1, tzinfo=UTC),
    )
    fresh = learning_profile.build_profile(families.a1, now="2026-01-02T00:00:00+00:00")
    stale = learning_profile.build_profile(
        families.a1, now=(datetime(2026, 1, 1, tzinfo=UTC) + timedelta(days=60)).isoformat()
    )
    assert fresh["skills"][0]["status"] == "MASTERED"
    assert stale["skills"][0]["status"] == "PROFICIENT"
    assert SkillProgress.objects.get().recent_level == "MASTERED"  # read never writes


# --- persistence and parent controls ------------------------------------------------------------


def test_preferences_persist_and_reload(families, api):
    client = api(families.a)
    first = patch(client, families.a1, {"preferredModality": "PICTURES"})
    assert first.status_code == 200
    assert first.json() == {
        "adaptiveEnabled": True,
        "preferredModality": "PICTURES",
        "sessionPace": "NO_PREFERENCE",
        "saved": True,
    }
    patch(client, families.a1, {"sessionPace": "SHORT"})
    assert LearningPreferences.objects.count() == 1
    reloaded = client.get(url(families.a1, PROFILE)).json()["preferences"]
    assert reloaded == {
        "adaptiveEnabled": True,
        "preferredModality": "PICTURES",
        "sessionPace": "SHORT",
        "saved": True,
    }
    row = LearningPreferences.objects.get()
    row.refresh_from_db()
    assert (row.child_id, row.preferred_modality, row.session_pace) == (
        families.a1.pk,
        "PICTURES",
        "SHORT",
    )


def test_a_parent_can_reset_preferences(families, api):
    client = api(families.a)
    patch(client, families.a1, {"adaptiveEnabled": False})
    assert client.delete(url(families.a1, PREFS)).status_code == 204
    assert not LearningPreferences.objects.exists()
    assert client.get(url(families.a1, PROFILE)).json()["preferences"]["saved"] is False
    assert client.delete(url(families.a1, PREFS)).status_code == 204  # idempotent


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"nickname": "x"},
        {"preferredModality": "SMELL"},
        {"sessionPace": "FOREVER"},
        {"adaptiveEnabled": "yes"},
        {"adaptiveEnabled": 0},
        ["adaptiveEnabled"],
    ],
)
def test_writes_are_closed(families, api, body):
    response = patch(api(families.a), families.a1, body)
    assert response.status_code == 400
    assert not LearningPreferences.objects.exists()


def test_one_row_per_child_is_enforced_by_the_database(families):
    LearningPreferences.objects.create(child=families.a1)
    with pytest.raises(IntegrityError), transaction.atomic():
        LearningPreferences.objects.create(child=families.a1)


def test_turning_adaptive_off_stops_every_other_reader(families, api, ai_catalog, start_session):
    answer(families.a1, start_session(families.a1), 4)
    assert learner.build_learner_context(families.a1, "counting-sets") is not None
    assert learning_profile.adaptive_profile(families.a1)["source"] == "EVIDENCE"

    client = api(families.a)
    patch(client, families.a1, {"adaptiveEnabled": False, "preferredModality": "LISTENING"})
    body = client.get(url(families.a1, PROFILE)).json()
    assert body["adaptive"] == learning_profile.age_band_fallback(families.a1)
    assert body["skills"]  # the parent still sees the evidence
    assert learning_profile.adaptive_profile(families.a1)["source"] == "AGE_BAND"
    assert learner.build_learner_context(families.a1, "counting-sets") is None

    patch(client, families.a1, {"adaptiveEnabled": True})
    assert learner.build_learner_context(families.a1, "counting-sets") is not None
    assert learning_profile.adaptive_profile(families.a1)["preferredModality"] == "LISTENING"


def test_an_unreadable_store_falls_back_to_the_age_band(families, monkeypatch):
    def boom(*args, **kwargs):
        raise DatabaseError("secret-row-values")

    monkeypatch.setattr(learning_profile, "preferences_for", boom)
    assert learning_profile.adaptive_profile(families.a1)["source"] == "AGE_BAND"
    assert learning_profile.adaptive_enabled(families.a1) is False  # fails closed
    assert learner.build_learner_context(families.a1, "counting-sets") is None


def test_preferences_are_deleted_with_the_child(families):
    LearningPreferences.objects.create(child=families.a2)
    families.a2.delete()
    assert not LearningPreferences.objects.exists()


# --- access isolation --------------------------------------------------------------------------


def test_no_token_is_401(families, api):
    client = api()
    assert client.get(url(families.a1, PROFILE)).status_code == 401
    assert patch(client, families.a1, {"sessionPace": "SHORT"}).status_code == 401
    assert client.delete(url(families.a1, PREFS)).status_code == 401


def test_another_familys_child_is_404_and_untouched(families, api):
    LearningPreferences.objects.create(child=families.b1, session_pace="LONGER")
    client = api(families.a)
    assert client.get(url(families.b1, PROFILE)).status_code == 404
    assert patch(client, families.b1, {"sessionPace": "SHORT"}).status_code == 404
    assert client.delete(url(families.b1, PREFS)).status_code == 404
    missing = f"/api/v1/children/{uuid.uuid4()}/{PROFILE}"
    assert client.get(missing).status_code == 404
    assert LearningPreferences.objects.get().session_pace == "LONGER"


def test_a_profile_never_includes_a_siblings_evidence(families, api, ai_catalog, start_session):
    answer(families.a2, start_session(families.a2), 4)
    patch(api(families.a), families.a2, {"sessionPace": "SHORT"})
    body = api(families.a).get(url(families.a1, PROFILE)).json()
    assert body["coldStart"] is True and body["preferences"]["saved"] is False


# --- data minimization and motor separation ----------------------------------------------------


def test_the_profile_carries_no_personal_or_timing_data(families, api, ai_catalog, start_session):
    answer(families.a1, start_session(families.a1), 4)
    text = api(families.a).get(url(families.a1, PROFILE)).content.decode()
    for leak in (
        families.a1.nickname,
        "Secret-Interest",
        str(families.a1.pk),
        "lastPracticedAt",
        "observed",
        "duration",
        "updated",
        "platforming",
    ):
        assert leak not in text


def test_the_profile_never_reads_motor_settings():
    """P11 / ADR-077: the platforming setting is a motor dial, never part of a learning profile."""
    root = Path(learning_profile.__file__).resolve().parent
    for name in ("learning_profile.py", "learning_profile_api.py"):
        tree = ast.parse((root / name).read_text())
        used = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Name):
                used.add(node.id)
            elif isinstance(node, ast.Attribute):
                used.add(node.attr)
            elif isinstance(node, ast.ImportFrom):
                used.add(node.module or "")
                used.update(alias.name for alias in node.names)
            elif isinstance(node, ast.Import):
                used.update(alias.name for alias in node.names)
        assert not {u for u in used if "gameplay" in u.lower() or "platforming" in u.lower()}
        assert "apps.game_sessions.models" not in used
