"""Tests for CAPE security and draft isolation (CAPE-35)."""

import uuid
from datetime import timedelta

import pytest
from django.contrib.contenttypes.models import ContentType
from django.utils.timezone import now

from apps.catalog.models import ContentRevision, RevisionOrigin, RevisionStatus
from apps.cape.models import PreviewSession
from apps.cape.services.preview import PreviewService


@pytest.fixture
def staff_user(django_user_model):
    return django_user_model.objects.create(
        cognito_sub=str(uuid.uuid4()),
        admin_username="sec_tester",
        is_staff=True,
    )


@pytest.fixture
def another_user(django_user_model):
    return django_user_model.objects.create(
        cognito_sub=str(uuid.uuid4()),
        admin_username="other_user",
        is_staff=True,
    )


@pytest.fixture
def draft_revision(db):
    ct = ContentType.objects.get_by_natural_key("catalog", "world")
    return ContentRevision.objects.create(
        kind="island",
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key="sec-test-island",
        number=1,
        body={"slug": "sec-test-island"},
        status=RevisionStatus.DRAFT,
        origin=RevisionOrigin.ADMIN,
    )


@pytest.mark.django_db
class TestPreviewSession:
    def test_is_expired_returns_true_for_past_expiry(self, staff_user, draft_revision):
        session = PreviewSession.objects.create(
            staff_user=staff_user,
            expires_at=now() - timedelta(hours=1),
        )
        assert session.is_expired() is True

    def test_is_expired_returns_false_for_future_expiry(self, staff_user):
        session = PreviewSession.objects.create(
            staff_user=staff_user,
            expires_at=now() + timedelta(hours=1),
        )
        assert session.is_expired() is False

    def test_is_draft_visible_in_preview_true_for_included_revision(self, staff_user, draft_revision):
        svc = PreviewService()
        session = svc.start_preview(staff_user, [draft_revision.pk])
        assert svc.is_draft_visible_in_preview(draft_revision, session) is True

    def test_is_draft_visible_in_preview_false_for_excluded_revision(self, staff_user, draft_revision, db):
        ct = ContentType.objects.get_by_natural_key("catalog", "location")
        other_rev = ContentRevision.objects.create(
            kind="place",
            content_type=ct,
            object_id=str(uuid.uuid4()),
            record_key="sec-other-place",
            number=1,
            body={"slug": "sec-other-place"},
            status=RevisionStatus.DRAFT,
            origin=RevisionOrigin.ADMIN,
        )
        svc = PreviewService()
        session = svc.start_preview(staff_user, [draft_revision.pk])
        assert svc.is_draft_visible_in_preview(other_rev, session) is False

    def test_is_draft_visible_returns_false_for_inactive_session(self, staff_user, draft_revision):
        svc = PreviewService()
        session = svc.start_preview(staff_user, [draft_revision.pk])
        svc.end_preview(session)
        session.refresh_from_db()
        assert svc.is_draft_visible_in_preview(draft_revision, session) is False

    def test_start_preview_ends_prior_active_session(self, staff_user, draft_revision):
        svc = PreviewService()
        old_session = svc.start_preview(staff_user, [])
        assert old_session.is_active is True

        svc.start_preview(staff_user, [draft_revision.pk])
        old_session.refresh_from_db()
        assert old_session.is_active is False

    def test_get_active_session_returns_none_when_expired(self, staff_user):
        PreviewSession.objects.create(
            staff_user=staff_user,
            expires_at=now() - timedelta(hours=1),
            is_active=True,
        )
        svc = PreviewService()
        assert svc.get_active_session(staff_user) is None

    def test_get_active_session_returns_session_for_user(self, staff_user):
        svc = PreviewService()
        session = svc.start_preview(staff_user, [])
        found = svc.get_active_session(staff_user)
        assert found is not None
        assert found.pk == session.pk

    def test_get_active_session_does_not_return_other_users_session(
        self, staff_user, another_user
    ):
        svc = PreviewService()
        svc.start_preview(another_user, [])
        assert svc.get_active_session(staff_user) is None

    def test_cannot_add_to_inactive_session(self, staff_user, draft_revision):
        svc = PreviewService()
        session = svc.start_preview(staff_user, [])
        svc.end_preview(session)
        with pytest.raises(ValueError, match="inactive"):
            svc.add_revision_to_session(session, draft_revision)
