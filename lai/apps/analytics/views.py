"""Learning Analytics Engine API views (ADR-095, LAE-00).

All views are child-scoped (parent-only, child-isolated):
  GET  children/{id}/analytics/subject-summary/
  GET  children/{id}/analytics/learning-history/?days=7|30|90
  GET  children/{id}/analytics/skill-trends/?days=7|30|90
  GET  children/{id}/analytics/recommendations/

The subject snapshot and recommendation rows are rebuilt on-read when stale
(snapshot older than today, or no active recommendations).  This avoids a
background worker while keeping the API responses fresh.
"""

from __future__ import annotations

from datetime import UTC, datetime

from rest_framework.response import Response

from apps.users.scoping import ChildScopedAPIView

from . import services
from .models import LearningRecommendation, SubjectSnapshot
from .subjects import display_name


def _snapshot_is_fresh(child) -> bool:
    today = datetime.now(UTC).date()
    return SubjectSnapshot.objects.for_child(child).filter(snapshot_date=today).exists()


def _parse_days(request) -> int:
    raw = request.query_params.get("days")
    if raw is None:
        return services.DEFAULT_HISTORY_DAYS
    try:
        days = int(raw)
    except (TypeError, ValueError):
        return services.DEFAULT_HISTORY_DAYS
    return days if days in services.HISTORY_WINDOWS else services.DEFAULT_HISTORY_DAYS


class SubjectSummaryView(ChildScopedAPIView):
    """Subject-level analytics snapshot for one child.

    Rebuilds the snapshot if it is not from today (refresh-on-read, never more than once per
    day per child).
    """

    def get(self, request, child_id):
        if not _snapshot_is_fresh(self.child):
            try:
                services.rebuild_subject_snapshots(self.child)
            except Exception:  # noqa: S110
                pass  # Return whatever is in the database; logged by services.

        rows = services.subject_summary(self.child)
        return Response(
            {
                "subjects": rows,
                "childId": str(self.child.id),
            }
        )


class LearningHistoryView(ChildScopedAPIView):
    """Daily educational activity history for one child.

    ``days`` must be one of 7, 30 or 90 (default 30).  Returns entries in reverse
    chronological order.
    """

    def get(self, request, child_id):
        days = _parse_days(request)
        entries = services.learning_history(self.child, days)
        return Response(
            {
                "days": days,
                "entries": entries,
                "childId": str(self.child.id),
            }
        )


class SkillTrendsView(ChildScopedAPIView):
    """Per-skill trend data for one child.

    ``days`` must be one of 7, 30 or 90 (default 30).
    """

    def get(self, request, child_id):
        days = _parse_days(request)
        trends = services.skill_trends(self.child, days)
        return Response(
            {
                "days": days,
                "skills": trends,
                "childId": str(self.child.id),
            }
        )


class RecommendationsView(ChildScopedAPIView):
    """Evidence-based adventure recommendations for one child.

    Refreshes recommendations if none are currently active (refresh-on-read).
    """

    def get(self, request, child_id):
        has_active = (
            LearningRecommendation.objects.for_child(self.child).filter(is_active=True).exists()
        )
        if not has_active:
            try:
                services.refresh_recommendations(self.child)
            except Exception:  # noqa: S110
                pass

        recs = list(
            LearningRecommendation.objects.for_child(self.child)
            .filter(is_active=True)
            .order_by("priority", "-generated_at")[: services.MAX_RECOMMENDATIONS]
        )
        return Response(
            {
                "recommendations": [
                    {
                        "adventureSlug": r.adventure_slug,
                        "subjectSlug": r.subject_slug,
                        "subjectDisplayName": display_name(r.subject_slug),
                        "skillCode": r.skill_code,
                        "reasonCode": r.reason_code,
                        "priority": r.priority,
                        "generatedAt": r.generated_at.isoformat(),
                    }
                    for r in recs
                ],
                "childId": str(self.child.id),
            }
        )
