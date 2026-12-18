"""Tests for CAPE review and approval workflow service (CAPE-27)."""

import uuid
from unittest.mock import MagicMock, patch

import pytest
from django.contrib.contenttypes.models import ContentType

from apps.catalog.models import ContentRevision, RevisionOrigin, RevisionStatus
from apps.cape.services.review_workflow import ReviewWorkflowService


@pytest.fixture
def user(django_user_model):
    return django_user_model.objects.create(
        cognito_sub=str(uuid.uuid4()),
        admin_username="reviewer",
        is_staff=True,
    )


@pytest.fixture
def draft_revision(db):
    ct = ContentType.objects.get_by_natural_key("catalog", "world")
    return ContentRevision.objects.create(
        kind="island",
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key="review-wf-island",
        number=1,
        body={"slug": "review-wf-island", "title": "Review WF Test"},
        status=RevisionStatus.DRAFT,
        origin=RevisionOrigin.ADMIN,
    )


@pytest.mark.django_db
class TestReviewWorkflowService:
    def test_submit_for_review_delegates_to_authoring(self, user, draft_revision):
        svc = ReviewWorkflowService()
        with patch("apps.catalog.authoring.submit") as mock_submit:
            submitted_rev = MagicMock(spec=ContentRevision)
            submitted_rev.kind = draft_revision.kind
            submitted_rev.record_key = draft_revision.record_key
            submitted_rev.status = RevisionStatus.SUBMITTED
            submitted_rev.content_type = draft_revision.content_type
            submitted_rev.object_id = draft_revision.object_id
            mock_submit.return_value = submitted_rev
            result = svc.submit_for_review(draft_revision, user=user)
        assert mock_submit.called
        assert result.status == RevisionStatus.SUBMITTED

    def test_reject_revision_delegates_to_authoring(self, user, draft_revision):
        svc = ReviewWorkflowService()
        with patch("apps.catalog.authoring.reject") as mock_reject:
            rejected_rev = MagicMock(spec=ContentRevision)
            rejected_rev.kind = draft_revision.kind
            rejected_rev.record_key = draft_revision.record_key
            rejected_rev.status = RevisionStatus.REJECTED
            rejected_rev.content_type = draft_revision.content_type
            rejected_rev.object_id = draft_revision.object_id
            mock_reject.return_value = rejected_rev
            result = svc.reject_revision(draft_revision, user=user, reason="Needs work")
        assert mock_reject.called
        assert result.status == RevisionStatus.REJECTED

    def test_withdraw_submission_delegates_to_authoring(self, user, draft_revision):
        svc = ReviewWorkflowService()
        with patch("apps.catalog.authoring.withdraw") as mock_withdraw:
            withdrawn_rev = MagicMock(spec=ContentRevision)
            withdrawn_rev.kind = draft_revision.kind
            withdrawn_rev.record_key = draft_revision.record_key
            withdrawn_rev.status = RevisionStatus.DRAFT
            withdrawn_rev.content_type = draft_revision.content_type
            withdrawn_rev.object_id = draft_revision.object_id
            mock_withdraw.return_value = withdrawn_rev
            result = svc.withdraw_submission(draft_revision, user=user)
        assert mock_withdraw.called
        assert result.status == RevisionStatus.DRAFT

    def test_reopen_revision_delegates_to_authoring(self, user, draft_revision):
        svc = ReviewWorkflowService()
        with patch("apps.catalog.authoring.reopen") as mock_reopen:
            reopened_rev = MagicMock(spec=ContentRevision)
            reopened_rev.kind = draft_revision.kind
            reopened_rev.record_key = draft_revision.record_key
            reopened_rev.status = RevisionStatus.DRAFT
            reopened_rev.content_type = draft_revision.content_type
            reopened_rev.object_id = draft_revision.object_id
            mock_reopen.return_value = reopened_rev
            result = svc.reopen_revision(draft_revision, user=user)
        assert mock_reopen.called
        assert result.status == RevisionStatus.DRAFT

    def test_approve_and_publish_delegates_to_authoring(self, user, draft_revision):
        svc = ReviewWorkflowService()
        with patch("apps.catalog.authoring.publish") as mock_publish:
            published_rev = MagicMock(spec=ContentRevision)
            published_rev.kind = draft_revision.kind
            published_rev.record_key = draft_revision.record_key
            published_rev.status = RevisionStatus.PUBLISHED
            published_rev.content_type = draft_revision.content_type
            published_rev.object_id = draft_revision.object_id
            mock_publish.return_value = published_rev
            result = svc.approve_and_publish(draft_revision, user=user)
        assert mock_publish.called
        assert result.status == RevisionStatus.PUBLISHED

    def test_registry_sync_does_not_block_on_error(self, user, draft_revision):
        """Registry sync failure must not raise or block the authoring operation."""
        svc = ReviewWorkflowService()
        with patch("apps.catalog.authoring.submit") as mock_submit:
            submitted_rev = MagicMock(spec=ContentRevision)
            submitted_rev.kind = draft_revision.kind
            submitted_rev.record_key = draft_revision.record_key
            submitted_rev.status = RevisionStatus.SUBMITTED
            submitted_rev.content_type = draft_revision.content_type
            submitted_rev.object_id = draft_revision.object_id
            mock_submit.return_value = submitted_rev
            with patch(
                "apps.cape.services.registry.RegistryService.index_revision",
                side_effect=Exception("DB error"),
            ):
                result = svc.submit_for_review(draft_revision, user=user)
        assert result.status == RevisionStatus.SUBMITTED
