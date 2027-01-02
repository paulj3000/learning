"""Learning Analytics Engine API authorization and response tests (ADR-095, LAE-00).

Covers: child-scoped access, cross-family rejection, response shape, empty states.

Requires PostgreSQL.
"""

from datetime import UTC, datetime, time, timedelta

import pytest

from apps.analytics import services
from apps.analytics.models import LearningRecommendation
from apps.catalog.models import ContentRelease, LearningObjective

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

# Relative to today, never a calendar date (see test_services.py and #666): a fixed date can
# fall out of a days-back window as the calendar moves on.
DAY_A = services._utc_today() - timedelta(days=5)
AT_A = datetime.combine(DAY_A, time(10, 0), tzinfo=UTC)


def subject_summary_url(child):
    return f"/api/v1/children/{child.pk}/analytics/subject-summary/"


def history_url(child, days=30):
    return f"/api/v1/children/{child.pk}/analytics/learning-history/?days={days}"


def trends_url(child, days=30):
    return f"/api/v1/children/{child.pk}/analytics/skill-trends/?days={days}"


def recs_url(child):
    return f"/api/v1/children/{child.pk}/analytics/recommendations/"


@pytest.fixture
def _release(db):
    return ContentRelease.objects.create(
        content_digest="d" * 64, schema_version=1, export_tool="test", files=[], report={}
    )


@pytest.fixture
def obj_math(_release):
    obj, _ = LearningObjective.objects.get_or_create(
        code="addition-within-ten",
        defaults={
            "domain": "mathematics",
            "title": "Addition within 10",
            "source": {},
            "last_seen_release": _release,
        },
    )
    return obj


# ---------------------------------------------------------------------------
# subject-summary
# ---------------------------------------------------------------------------


class TestSubjectSummaryView:
    def test_requires_auth(self, client, families):
        resp = client.get(subject_summary_url(families.a1))
        assert resp.status_code == 401

    def test_parent_a_cannot_access_family_b_child(self, auth_clients, families):
        resp = auth_clients.a.get(subject_summary_url(families.b1))
        assert resp.status_code == 404

    def test_parent_a_can_access_their_child(self, auth_clients, families):
        resp = auth_clients.a.get(subject_summary_url(families.a1))
        assert resp.status_code == 200
        data = resp.json()
        assert "subjects" in data
        assert data["childId"] == str(families.a1.id)

    def test_empty_state_returns_empty_list(self, auth_clients, families):
        resp = auth_clients.a.get(subject_summary_url(families.a1))
        assert resp.status_code == 200
        assert resp.json()["subjects"] == []

    def test_cross_child_same_family(self, auth_clients, families):
        resp = auth_clients.a.get(subject_summary_url(families.a2))
        assert resp.status_code == 200
        assert resp.json()["childId"] == str(families.a2.id)


# ---------------------------------------------------------------------------
# learning-history
# ---------------------------------------------------------------------------


class TestLearningHistoryView:
    def test_requires_auth(self, client, families):
        resp = client.get(history_url(families.a1))
        assert resp.status_code == 401

    def test_cross_family_rejected(self, auth_clients, families):
        resp = auth_clients.a.get(history_url(families.b1))
        assert resp.status_code == 404

    def test_own_child_accessible(self, auth_clients, families, obj_math):
        services.update_history_entry(families.a1, DAY_A)
        resp = auth_clients.a.get(history_url(families.a1))
        assert resp.status_code == 200
        data = resp.json()
        assert "entries" in data
        assert data["childId"] == str(families.a1.id)

    def test_empty_state(self, auth_clients, families):
        resp = auth_clients.a.get(history_url(families.a1))
        assert resp.status_code == 200
        assert resp.json()["entries"] == []

    def test_days_parameter_accepted(self, auth_clients, families):
        for days in (7, 30, 90):
            resp = auth_clients.a.get(history_url(families.a1, days=days))
            assert resp.status_code == 200
            assert resp.json()["days"] == days

    def test_invalid_days_falls_back_to_default(self, auth_clients, families):
        url = f"/api/v1/children/{families.a1.pk}/analytics/learning-history/?days=999"
        resp = auth_clients.a.get(url)
        assert resp.status_code == 200
        assert resp.json()["days"] == services.DEFAULT_HISTORY_DAYS


# ---------------------------------------------------------------------------
# skill-trends
# ---------------------------------------------------------------------------


class TestSkillTrendsView:
    def test_requires_auth(self, client, families):
        resp = client.get(trends_url(families.a1))
        assert resp.status_code == 401

    def test_cross_family_rejected(self, auth_clients, families):
        resp = auth_clients.a.get(trends_url(families.b1))
        assert resp.status_code == 404

    def test_own_child_accessible(self, auth_clients, families):
        resp = auth_clients.a.get(trends_url(families.a1))
        assert resp.status_code == 200
        data = resp.json()
        assert "skills" in data
        assert data["childId"] == str(families.a1.id)

    def test_empty_state(self, auth_clients, families):
        resp = auth_clients.a.get(trends_url(families.a1))
        assert resp.status_code == 200
        assert resp.json()["skills"] == []


# ---------------------------------------------------------------------------
# recommendations
# ---------------------------------------------------------------------------


class TestRecommendationsView:
    def test_requires_auth(self, client, families):
        resp = client.get(recs_url(families.a1))
        assert resp.status_code == 401

    def test_cross_family_rejected(self, auth_clients, families):
        resp = auth_clients.a.get(recs_url(families.b1))
        assert resp.status_code == 404

    def test_own_child_accessible(self, auth_clients, families):
        resp = auth_clients.a.get(recs_url(families.a1))
        assert resp.status_code == 200
        data = resp.json()
        assert "recommendations" in data
        assert data["childId"] == str(families.a1.id)

    def test_empty_state_returns_empty_list(self, auth_clients, families):
        resp = auth_clients.a.get(recs_url(families.a1))
        assert resp.status_code == 200
        assert resp.json()["recommendations"] == []

    def test_recommendation_shape(self, auth_clients, families, obj_math):
        from django.utils import timezone

        LearningRecommendation.objects.create(
            child=families.a1,
            adventure_slug="treasure-rush",
            subject_slug="mathematics",
            skill_code="addition-within-ten",
            reason_code="PRACTICE_NEEDED",
            priority=10,
            is_active=True,
            generated_at=timezone.now(),
        )
        resp = auth_clients.a.get(recs_url(families.a1))
        assert resp.status_code == 200
        recs = resp.json()["recommendations"]
        assert len(recs) == 1
        r = recs[0]
        assert r["adventureSlug"] == "treasure-rush"
        assert r["subjectSlug"] == "mathematics"
        assert r["skillCode"] == "addition-within-ten"
        assert r["reasonCode"] == "PRACTICE_NEEDED"
        assert "subjectDisplayName" in r
        assert "generatedAt" in r

    def test_cross_child_data_isolation(self, auth_clients, families, obj_math):
        from django.utils import timezone

        LearningRecommendation.objects.create(
            child=families.b1,
            adventure_slug="other-adventure",
            subject_slug="mathematics",
            skill_code="addition-within-ten",
            reason_code="PRACTICE_NEEDED",
            priority=10,
            is_active=True,
            generated_at=timezone.now(),
        )
        resp = auth_clients.a.get(recs_url(families.a1))
        assert resp.status_code == 200
        slugs = [r["adventureSlug"] for r in resp.json()["recommendations"]]
        assert "other-adventure" not in slugs
