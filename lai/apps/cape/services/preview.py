"""CAPE preview session service (CAPE-25).

Preview sessions let staff members see draft content in an isolated
context without it appearing in child gameplay APIs or learning
analytics. A preview session is time-bounded and explicitly ended.

Draft content is never automatically surfaced to child sessions — it
must be explicitly published through the normal authoring workflow.
"""

from __future__ import annotations

from datetime import timedelta

from django.utils.timezone import now


class PreviewService:
    """Manages staff preview sessions (CAPE-25)."""

    DEFAULT_DURATION_HOURS = 4

    def start_preview(
        self,
        user,
        revision_pks: list,
        duration_hours: int = DEFAULT_DURATION_HOURS,
    ):
        """Start or return an active preview session for the user."""
        from apps.cape.models import PreviewSession
        from apps.catalog.models import ContentRevision

        # End any existing active session for this user first.
        PreviewSession.objects.filter(staff_user=user, is_active=True).update(is_active=False)

        expires_at = now() + timedelta(hours=duration_hours)
        session = PreviewSession.objects.create(
            staff_user=user,
            expires_at=expires_at,
        )

        if revision_pks:
            revisions = ContentRevision.objects.filter(pk__in=revision_pks)
            session.draft_revisions.set(revisions)

        return session

    def end_preview(self, session) -> None:
        """Mark a preview session as inactive."""
        type(session).objects.filter(pk=session.pk).update(is_active=False)
        session.is_active = False

    def get_active_session(self, user):
        """Return the most recent active non-expired session for a user."""
        from apps.cape.models import PreviewSession

        return (
            PreviewSession.objects.filter(
                staff_user=user,
                is_active=True,
                expires_at__gt=now(),
            )
            .order_by("-started_at")
            .first()
        )

    def is_draft_visible_in_preview(self, revision, session) -> bool:
        """Return True if revision is accessible in the given preview session."""
        if session is None or not session.is_active or session.is_expired():
            return False
        return session.draft_revisions.filter(pk=revision.pk).exists()

    def add_revision_to_session(self, session, revision) -> None:
        """Add a revision to an active preview session."""
        if not session.is_active:
            raise ValueError("Cannot add to an inactive session.")
        if session.is_expired():
            raise ValueError("Cannot add to an expired session.")
        session.draft_revisions.add(revision)

    def cleanup_expired_sessions(self) -> int:
        """Deactivate all expired sessions. Called by maintenance jobs."""
        from apps.cape.models import PreviewSession

        expired = PreviewSession.objects.filter(is_active=True, expires_at__lte=now())
        count = expired.count()
        expired.update(is_active=False)
        return count

    def get_preview_body_for(self, preview_session, row) -> dict:
        """Return draft body for a row in a preview session context.

        This is the runtime hook that connects a PreviewSession to actual
        content retrieval. It is the preview analogue of
        catalog.authoring.body_for(session, row):

        - If preview_session is active and unexpired, and a draft revision
          for `row` is in the session's draft_revisions set, return a copy
          of that draft revision's body.
        - Otherwise fall through to catalog.authoring.body_for(), which
          returns the row's published body (or the adventure-session-pinned
          body for active gameplay sessions).

        Preview bodies MUST NOT be served through child gameplay APIs.
        Call this only from staff-preview-authenticated staff routes.
        It never issues rewards, modifies child progression, or creates
        learning analytics events — it only reads content bodies.
        """
        import copy

        from django.contrib.contenttypes.models import ContentType

        if preview_session and preview_session.is_active and not preview_session.is_expired():
            ct = ContentType.objects.get_for_model(type(row))
            draft = (
                preview_session.draft_revisions.filter(
                    content_type=ct,
                    object_id=str(row.pk),
                )
                .order_by("-number")
                .values_list("body", flat=True)
                .first()
            )
            if draft is not None:
                return copy.deepcopy(draft)

        # Fall back to published body (or gameplay-session-pinned body).
        from apps.catalog import authoring as _authoring

        return _authoring.body_for(None, row)
