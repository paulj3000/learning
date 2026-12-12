"""AP-09 parent learning insights: definitions, empty states, parent-only access, no leaks."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from django.utils import timezone

from apps.catalog.models import ContentRelease
from apps.education.models import SkillEvidence, SkillProgress
from apps.game_sessions.models import AdventureSession, SessionKind, SessionStatus
from apps.scoring import insights

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)


def url(child, query=""):
    return f"/api/v1/children/{child.pk}/learning-insights/{query}"


@pytest.fixture
def release(db):
    return ContentRelease.objects.create(
        content_digest="0" * 64, schema_version=1, export_tool="test", files=[], report={}
    )


def session(child, release, *, region, started, last=None, status=SessionStatus.PAUSED):
    return AdventureSession.objects.create(
        child=child,
        kind=SessionKind.REGION,
        region_id=region,
        content_release=release,
        status=status,
        started_at=started,
        last_activity_at=last or started,
        completed_at=None,
    )


def evidence(child, source, *, result, support=0, at=NOW, code="math.add.within-10"):
    return SkillEvidence.objects.create(
        child=child,
        adventure_session=source,
        learning_objective_code=code,
        evidence_type="STEP",
        result=result,
        support_level=support,
        observed_at=at,
    )


def skill(child, code, level, *, exposure=3, practiced=NOW):
    return SkillProgress.objects.create(
        child=child,
        learning_objective_code=code,
        exposure_count=exposure,
        recent_level=level,
        last_practiced_at=practiced,
    )


# --- Empty state ------------------------------------------------------------------------------


def test_a_child_with_no_records_gets_zeros_and_empty_flags(families):
    data = insights.learning_insights(families.a1, now=NOW)
    assert data["hasActivity"] is False
    assert data["hasHistory"] is False
    assert data["window"]["days"] == 7
    assert data["activity"] == {"activeDays": 0, "sessionsStarted": 0, "adventuresCompleted": 0}
    assert data["time"]["estimatedPlayMinutes"] == 0
    assert set(data["questions"].values()) == {0}
    assert data["skillMastery"]["skillsPracticed"] == 0
    assert set(data["skillMastery"]["byLevel"].values()) == {0}
    assert data["progress"] == {
        "adventuresCompleted": 0,
        "skillsPracticed": 0,
        "skillsProficientOrMastered": 0,
    }


def test_older_history_with_a_quiet_window_is_history_without_activity(families, release):
    skill(families.a1, "math.add.within-10", "DEVELOPING", practiced=NOW - timedelta(days=40))
    data = insights.learning_insights(families.a1, now=NOW)
    assert data["hasActivity"] is False
    assert data["hasHistory"] is True
    assert data["skillMastery"]["skillsPracticedInWindow"] == 0


# --- Accurate metrics -------------------------------------------------------------------------


def test_activity_time_and_questions_follow_the_documented_definitions(families, release):
    child = families.a1
    # 30 minutes, two days ago
    s1 = session(
        child,
        release,
        region="cove",
        started=NOW - timedelta(days=2),
        last=NOW - timedelta(days=2) + timedelta(minutes=30),
    )
    # a 10-hour span is capped at SESSION_MINUTES_CAP
    session(
        child,
        release,
        region="creek",
        started=NOW - timedelta(days=1, hours=10),
        last=NOW - timedelta(days=1),
        status=SessionStatus.ABANDONED,
    )
    # outside the 7-day window entirely
    session(child, release, region="old", started=NOW - timedelta(days=20))

    evidence(child, s1, result="CORRECT", support=0, at=NOW - timedelta(days=2))
    evidence(child, s1, result="CORRECT", support=2, at=NOW - timedelta(days=2))
    evidence(child, s1, result="PARTIAL", at=NOW - timedelta(days=2))
    evidence(child, s1, result="INCORRECT", at=NOW - timedelta(days=3))
    evidence(child, s1, result="NOT_APPLICABLE", at=NOW - timedelta(days=2))  # not a question
    evidence(child, s1, result="CORRECT", at=NOW - timedelta(days=9))  # outside the window

    data = insights.learning_insights(child, now=NOW)
    assert data["hasActivity"] is True
    assert data["activity"] == {"activeDays": 3, "sessionsStarted": 2, "adventuresCompleted": 0}
    assert data["time"] == {
        "estimatedPlayMinutes": 30 + insights.SESSION_MINUTES_CAP,
        "sessionMinutesCap": insights.SESSION_MINUTES_CAP,
    }
    assert data["questions"] == {
        "answered": 4,
        "correct": 2,
        "correctWithoutHelp": 1,
        "partlyCorrect": 1,
        "notYetCorrect": 1,
    }

    wider = insights.learning_insights(child, days=30, now=NOW)
    assert wider["questions"]["answered"] == 5
    assert wider["activity"]["sessionsStarted"] == 3


def test_a_session_straddling_the_window_start_counts_only_its_part_inside(families, release):
    session(
        families.a1,
        release,
        region="cove",
        started=NOW - timedelta(days=7, minutes=20),
        last=NOW - timedelta(days=7) + timedelta(minutes=15),
    )
    data = insights.learning_insights(families.a1, now=NOW)
    assert data["time"]["estimatedPlayMinutes"] == 15
    assert data["activity"]["sessionsStarted"] == 0
    assert data["activity"]["activeDays"] == 1


def test_mastery_counts_levels_with_review_decay_and_ignores_unpracticed(families):
    child = families.a1
    skill(child, "a", "INTRODUCED")
    skill(child, "b", "")  # practiced but not yet rated: just started
    skill(child, "c", "DEVELOPING", practiced=NOW - timedelta(days=12))
    skill(child, "d", "PROFICIENT")
    skill(child, "e", "MASTERED")
    skill(child, "f", "MASTERED", practiced=NOW - timedelta(days=400))  # decays to PROFICIENT
    skill(child, "g", "", exposure=0, practiced=None)  # never practiced: not listed

    data = insights.learning_insights(child, now=NOW)
    assert data["skillMastery"] == {
        "skillsPracticed": 6,
        "skillsPracticedInWindow": 4,
        "byLevel": {"INTRODUCED": 2, "DEVELOPING": 1, "PROFICIENT": 2, "MASTERED": 1},
    }
    assert data["progress"]["skillsPracticed"] == 6
    assert data["progress"]["skillsProficientOrMastered"] == 3


def test_an_unknown_window_is_refused():
    with pytest.raises(insights.InvalidWindow):
        insights.learning_insights(None, days=14, now=NOW)
    for raw in ("14", "abc", "-7", "7.5"):
        with pytest.raises(insights.InvalidWindow):
            insights.parse_window(raw)
    assert insights.parse_window(None) == 7
    assert insights.parse_window("90") == 90


# --- Parent only, and only this child ---------------------------------------------------------


def test_the_parent_reads_their_own_child(families, api, release):
    s = session(families.a1, release, region="cove", started=timezone.now() - timedelta(hours=1))
    evidence(families.a1, s, result="CORRECT", at=timezone.now() - timedelta(minutes=5))
    response = api(families.a).get(url(families.a1, "?days=30"))
    assert response.status_code == 200
    body = response.json()
    assert body["window"]["days"] == 30
    assert body["questions"]["answered"] == 1


def test_a_sibling_and_another_familys_child_are_not_mixed_in(families, api, release):
    s = session(families.a2, release, region="cove", started=timezone.now() - timedelta(hours=1))
    evidence(families.a2, s, result="CORRECT", at=timezone.now() - timedelta(minutes=5))
    skill(families.b1, "math.add.within-10", "MASTERED", practiced=timezone.now())

    body = api(families.a).get(url(families.a1)).json()
    assert body["hasActivity"] is False
    assert body["hasHistory"] is False


def test_another_parent_gets_the_same_404_as_a_missing_child(families, api):
    other = api(families.b).get(url(families.a1))
    assert other.status_code == 404
    missing = api(families.b).get(f"/api/v1/children/{uuid.uuid4()}/learning-insights/")
    assert missing.status_code == 404
    # Same code and message; only the per-request id differs.
    assert other.json()["error"]["code"] == missing.json()["error"]["code"] == "not_found"
    assert other.json()["error"]["message"] == missing.json()["error"]["message"]


def test_no_token_is_refused(families, api):
    assert api().get(url(families.a1)).status_code == 401


def test_a_bad_window_is_a_400(families, api):
    response = api(families.a).get(url(families.a1, "?days=365"))
    assert response.status_code == 400
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert "days" in error["details"]


def test_there_is_no_write_route(families, api):
    client = api(families.a)
    for method in ("post", "put", "patch", "delete"):
        assert getattr(client, method)(url(families.a1)).status_code == 405


def test_the_response_carries_no_child_identifying_text(families, api, release):
    s = session(families.a1, release, region="cove", started=timezone.now() - timedelta(hours=1))
    evidence(families.a1, s, result="CORRECT", at=timezone.now() - timedelta(minutes=5))
    text = api(families.a).get(url(families.a1)).content.decode()
    for secret in ("Zinnia", "Secret-Interest", "cove", str(families.a1.pk), str(s.pk)):
        assert secret not in text
