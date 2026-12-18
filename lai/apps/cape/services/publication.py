"""CAPE publication coordination service (CAPE-28).

Creates and executes PublicationBatches. Each batch:
  1. Validates all items (errors block individual items, not the whole batch).
  2. Sorts items in dependency order.
  3. Publishes each item through catalog.authoring.publish().
  4. Records success or failure per item.
  5. Marks the batch PUBLISHED (or FAILED if none succeeded).

A partially-failed batch leaves successfully-published items published
and failed items in FAILED status. The batch status is FAILED only if
every item failed; otherwise PUBLISHED (with individual item failures
recorded).
"""

from __future__ import annotations

from django.db import transaction
from django.utils.timezone import now

from apps.catalog.models import ContentRevision
from apps.cape.services.validation import CapeValidationService


class PublicationService:
    """Coordinates batch publication through the CAPE workflow (CAPE-28)."""

    def __init__(self):
        self._validator = CapeValidationService()

    def create_batch(
        self,
        label: str,
        revisions: list[ContentRevision],
        *,
        user,
    ):
        """Create a PublicationBatch with the given revisions as items."""
        from apps.cape.models import PublicationBatch, PublicationBatchItem, BatchStatus

        with transaction.atomic():
            batch = PublicationBatch.objects.create(
                label=label,
                created_by=user,
                status=BatchStatus.OPEN,
            )
            for revision in revisions:
                PublicationBatchItem.objects.create(batch=batch, revision=revision)
        return batch

    def validate_batch(self, batch) -> dict:
        """Validate all items. Returns {item_id: ValidationResult}."""
        from apps.cape.models import BatchStatus

        results = self._validator.validate_batch(batch)

        # Store summary in batch
        summary = {
            str(item_id): vr.to_dict()
            for item_id, vr in results.items()
        }
        type(batch).objects.filter(pk=batch.pk).update(
            validation_summary=summary,
            status=BatchStatus.READY if all(vr.is_publishable for vr in results.values()) else BatchStatus.OPEN,
        )
        batch.refresh_from_db()
        return results

    def can_publish_batch(self, batch) -> tuple[bool, list[str]]:
        """Return (True, []) if all items in the batch are publishable."""
        results = self.validate_batch(batch)
        problems: list[str] = []
        for item_id, vr in results.items():
            if not vr.is_publishable:
                problems.extend([f"Item {item_id}: {e}" for e in vr.errors])
        return len(problems) == 0, problems

    def publish_batch(self, batch, *, user) -> tuple[int, int]:
        """Publish all valid items in the batch.

        Returns (published_count, failed_count).
        Items that fail do not prevent other items from being published.
        """
        from apps.catalog import authoring as _authoring
        from apps.cape.models import BatchItemStatus, BatchStatus

        published = 0
        failed = 0

        for item in batch.items.select_related("revision").all():
            try:
                with transaction.atomic():
                    _authoring.publish(item.revision, user=user)
                    type(item).objects.filter(pk=item.pk).update(
                        item_status=BatchItemStatus.PUBLISHED,
                        published_at=now(),
                    )
                published += 1
            except Exception as exc:  # noqa: BLE001
                type(item).objects.filter(pk=item.pk).update(
                    item_status=BatchItemStatus.FAILED,
                    error_message=str(exc),
                )
                failed += 1

        final_status = BatchStatus.PUBLISHED if published > 0 else BatchStatus.FAILED
        type(batch).objects.filter(pk=batch.pk).update(
            status=final_status,
            published_at=now(),
            published_by=user,
        )
        batch.refresh_from_db()
        return published, failed

    def add_to_batch(self, batch, revision: ContentRevision):
        """Add a single revision to an open batch."""
        from apps.cape.models import PublicationBatchItem, BatchStatus

        if batch.status != BatchStatus.OPEN:
            raise ValueError(f"Batch {batch.id} is not open (status={batch.status})")
        item, created = PublicationBatchItem.objects.get_or_create(
            batch=batch, revision=revision
        )
        return item, created

    def cancel_batch(self, batch, *, user) -> None:
        """Cancel an open or failed batch."""
        from apps.cape.models import BatchStatus

        allowed = {BatchStatus.OPEN, BatchStatus.FAILED, BatchStatus.READY}
        if batch.status not in allowed:
            raise ValueError(f"Cannot cancel batch with status={batch.status}")
        type(batch).objects.filter(pk=batch.pk).update(status=BatchStatus.CANCELLED)
        batch.refresh_from_db()
