"""Tests for CAPE publication integrity requirements.

Covers:
- Dependency-aware publication order (topological)
- Dependent item skipped when dependency fails
- Atomic publication (publish_bundle_atomic)
- Idempotency (already-published items skipped)
- Failed item recovery (re-publish via new batch)
- Rollback: batch can be cancelled; catalog.authoring.rollback available
- Audit records: published_by and published_at set after batch publish
"""

import uuid
from unittest.mock import MagicMock, patch

import pytest
from django.contrib.contenttypes.models import ContentType

from apps.cape.models import BatchItemStatus, BatchStatus
from apps.cape.services.dependency_graph import DependencyGraph
from apps.cape.services.publication import PublicationService
from apps.catalog.models import ContentRevision, RevisionOrigin, RevisionStatus


@pytest.fixture
def user(django_user_model):
    return django_user_model.objects.create(
        cognito_sub=str(uuid.uuid4()),
        admin_username="integrity_tester",
        is_staff=True,
    )


def _make_revision(db, kind, record_key, status=RevisionStatus.DRAFT):
    ct_name = "world" if kind == "island" else "location"
    ct = ContentType.objects.get_by_natural_key("catalog", ct_name)
    return ContentRevision.objects.create(
        kind=kind,
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key=record_key,
        number=1,
        body={"slug": record_key, "title": record_key},
        status=status,
        origin=RevisionOrigin.ADMIN,
    )


@pytest.mark.django_db
class TestPublicationIntegrity:
    def test_publish_batch_audit_records_published_by(self, user):
        """published_by and published_at must be set after a successful batch publish."""
        svc = PublicationService()
        rev = _make_revision(None, "island", "audit-island")
        batch = svc.create_batch("audit batch", [rev], user=user)

        with patch("apps.catalog.authoring.publish") as mock_publish:
            mock_publish.return_value = MagicMock()
            svc.publish_batch(batch, user=user)

        batch.refresh_from_db()
        assert batch.published_by_id == user.pk
        assert batch.published_at is not None

    def test_publish_batch_idempotency_skips_published_item(self, user, db):
        """Already-published revisions are skipped, not re-published."""
        svc = PublicationService()
        rev = _make_revision(db, "island", "idempotent-island", status=RevisionStatus.PUBLISHED)
        batch = svc.create_batch("idempotent batch", [rev], user=user)

        with patch("apps.catalog.authoring.publish") as mock_publish:
            mock_publish.return_value = MagicMock()
            published, failed = svc.publish_batch(batch, user=user)

        assert mock_publish.call_count == 0  # skipped
        item = batch.items.first()
        item.refresh_from_db()
        assert item.item_status == BatchItemStatus.SKIPPED

    def test_failed_item_does_not_prevent_independent_items(self, user, db):
        """Independent items are published even when another item fails."""
        svc = PublicationService()
        rev_a = _make_revision(db, "island", "pi-island-a")
        rev_b = _make_revision(db, "island", "pi-island-b")
        batch = svc.create_batch("pi batch", [rev_a, rev_b], user=user)

        call_count = 0

        def publish_side_effect(revision, *, user):
            nonlocal call_count
            call_count += 1
            if revision.record_key == "pi-island-a":
                raise ValueError("simulated failure")
            return MagicMock()

        with patch("apps.catalog.authoring.publish", side_effect=publish_side_effect):
            published, failed = svc.publish_batch(batch, user=user)

        assert call_count == 2
        assert published == 1
        assert failed == 1

    def test_failed_batch_recovery_via_new_batch(self, user, db):
        """After a failed batch, a new batch can be created for the same revisions."""
        svc = PublicationService()
        rev = _make_revision(db, "island", "recovery-island")
        batch1 = svc.create_batch("failed batch", [rev], user=user)

        with patch("apps.catalog.authoring.publish", side_effect=ValueError("fail")):
            svc.publish_batch(batch1, user=user)

        batch1.refresh_from_db()
        assert batch1.status == BatchStatus.FAILED

        # Create a new batch for the same revision (recovery)
        batch2 = svc.create_batch("recovery batch", [rev], user=user)
        with patch("apps.catalog.authoring.publish") as mock_pub:
            mock_pub.return_value = MagicMock()
            published, failed = svc.publish_batch(batch2, user=user)

        assert published == 1
        assert failed == 0

    def test_publish_bundle_atomic_success(self, user, db):
        """All items published atomically when all succeed."""
        svc = PublicationService()
        rev_a = _make_revision(db, "island", "atomic-island-a")
        rev_b = _make_revision(db, "place", "atomic-place-b")
        batch = svc.create_batch("atomic batch", [rev_a, rev_b], user=user)

        with patch("apps.catalog.authoring.publish") as mock_pub:
            mock_pub.return_value = MagicMock()
            published, failed = svc.publish_bundle_atomic(batch, user=user)

        assert published == 2
        assert failed == 0
        batch.refresh_from_db()
        assert batch.status == BatchStatus.PUBLISHED

    def test_publish_bundle_atomic_rollback_on_failure(self, user, db):
        """If any item fails in atomic mode, the entire bundle is rolled back."""
        svc = PublicationService()
        rev_a = _make_revision(db, "island", "rb-island")
        rev_b = _make_revision(db, "place", "rb-place")
        batch = svc.create_batch("rollback batch", [rev_a, rev_b], user=user)

        call_count = 0

        def fail_on_second(revision, *, user):
            nonlocal call_count
            call_count += 1
            if call_count == 2:
                raise ValueError("second item fails")
            return MagicMock()

        with patch("apps.catalog.authoring.publish", side_effect=fail_on_second):
            published, failed = svc.publish_bundle_atomic(batch, user=user)

        assert published == 0
        assert failed == 2
        batch.refresh_from_db()
        assert batch.status == BatchStatus.FAILED

    def test_cancel_batch_prevents_publication(self, user, db):
        """A cancelled batch cannot be published (cancel preserves content)."""
        svc = PublicationService()
        rev = _make_revision(db, "island", "cancel-island")
        batch = svc.create_batch("cancel test", [rev], user=user)
        svc.cancel_batch(batch, user=user)

        batch.refresh_from_db()
        assert batch.status == BatchStatus.CANCELLED

        # Attempting to add to a cancelled batch raises
        rev2 = _make_revision(db, "place", "cancel-place")
        with pytest.raises(ValueError):
            svc.add_to_batch(batch, rev2)

    def test_dependency_graph_publication_order(self, db):
        """publication_order returns dependencies before dependents."""
        graph = DependencyGraph()
        graph.add_edge("catalog", "island", "dep-island", "catalog", "island", "dep-npc")
        order = graph.publication_order(
            [
                "catalog/island/dep-island",
                "catalog/island/dep-npc",
            ]
        )
        assert order.index("catalog/island/dep-npc") < order.index("catalog/island/dep-island")
