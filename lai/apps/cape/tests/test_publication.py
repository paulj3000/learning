"""Tests for CAPE publication service (CAPE-28)."""

import uuid
from unittest.mock import MagicMock, patch

import pytest
from django.contrib.contenttypes.models import ContentType

from apps.cape.models import BatchStatus, PublicationBatch
from apps.cape.services.publication import PublicationService
from apps.catalog.models import ContentRevision, RevisionOrigin, RevisionStatus


@pytest.fixture
def user(django_user_model):
    return django_user_model.objects.create(
        cognito_sub=str(uuid.uuid4()),
        admin_username="pub_tester",
        is_staff=True,
    )


@pytest.fixture
def draft_revision(db):
    ct = ContentType.objects.get_by_natural_key("catalog", "world")
    return ContentRevision.objects.create(
        kind="island",
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key="pub-test-island",
        number=1,
        body={"slug": "pub-test-island", "title": "Pub Test"},
        status=RevisionStatus.DRAFT,
        origin=RevisionOrigin.ADMIN,
    )


@pytest.fixture
def another_revision(db):
    ct = ContentType.objects.get_by_natural_key("catalog", "location")
    return ContentRevision.objects.create(
        kind="place",
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key="pub-test-place",
        number=1,
        body={"slug": "pub-test-place", "title": "Pub Place"},
        status=RevisionStatus.DRAFT,
        origin=RevisionOrigin.ADMIN,
    )


@pytest.mark.django_db
class TestPublicationService:
    def test_create_batch_creates_batch_and_items(self, user, draft_revision, another_revision):
        svc = PublicationService()
        batch = svc.create_batch("test batch", [draft_revision, another_revision], user=user)
        assert isinstance(batch, PublicationBatch)
        assert batch.items.count() == 2

    def test_create_batch_status_is_open(self, user, draft_revision):
        svc = PublicationService()
        batch = svc.create_batch("open batch", [draft_revision], user=user)
        assert batch.status == BatchStatus.OPEN

    def test_validate_batch_returns_dict(self, user, draft_revision):
        svc = PublicationService()
        batch = svc.create_batch("val batch", [draft_revision], user=user)
        results = svc.validate_batch(batch)
        assert isinstance(results, dict)
        assert len(results) == 1

    def test_add_to_batch_adds_item(self, user, draft_revision, another_revision):
        svc = PublicationService()
        batch = svc.create_batch("add batch", [draft_revision], user=user)
        item, created = svc.add_to_batch(batch, another_revision)
        assert created is True
        assert batch.items.count() == 2

    def test_add_to_batch_idempotent(self, user, draft_revision):
        svc = PublicationService()
        batch = svc.create_batch("idem batch", [draft_revision], user=user)
        _, created1 = svc.add_to_batch(batch, draft_revision)
        assert created1 is False

    def test_cancel_batch_sets_status(self, user, draft_revision):
        svc = PublicationService()
        batch = svc.create_batch("cancel batch", [draft_revision], user=user)
        svc.cancel_batch(batch, user=user)
        batch.refresh_from_db()
        assert batch.status == BatchStatus.CANCELLED

    def test_cancel_published_batch_raises(self, user, draft_revision):
        svc = PublicationService()
        batch = svc.create_batch("pub cancel", [draft_revision], user=user)
        PublicationBatch.objects.filter(pk=batch.pk).update(status=BatchStatus.PUBLISHED)
        batch.refresh_from_db()
        with pytest.raises(ValueError):
            svc.cancel_batch(batch, user=user)

    def test_publish_batch_calls_authoring_publish(self, user, draft_revision):
        svc = PublicationService()
        batch = svc.create_batch("pub batch", [draft_revision], user=user)

        with patch("apps.catalog.authoring.publish") as mock_publish:
            mock_publish.return_value = MagicMock()
            published, failed = svc.publish_batch(batch, user=user)

        assert mock_publish.called
        assert published + failed == 1

    def test_failed_item_does_not_prevent_others(self, user, draft_revision, another_revision):
        svc = PublicationService()
        batch = svc.create_batch("partial batch", [draft_revision, another_revision], user=user)

        call_count = 0

        def publish_side_effect(revision, *, user):
            nonlocal call_count
            call_count += 1
            if revision.record_key == "pub-test-island":
                raise ValueError("simulated failure")
            return MagicMock()

        with patch("apps.catalog.authoring.publish", side_effect=publish_side_effect):
            published, failed = svc.publish_batch(batch, user=user)

        assert call_count == 2
        assert published == 1
        assert failed == 1
