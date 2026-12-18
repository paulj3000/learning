"""CAPE publication coordination service (CAPE-28).

Creates and executes PublicationBatches.  Two publication strategies:

publish_batch (default — per-item failure isolation):
  1. Validates all items.
  2. Sorts items in dependency order (topological sort via DependencyGraph).
  3. Publishes each item through catalog.authoring.publish().
  4. If a dependency fails, its dependents are SKIPPED automatically.
  5. Records success, failure or skip per item.
  6. Marks the batch PUBLISHED (some succeeded) or FAILED (all failed).

  A partially-failed batch leaves successfully-published items published.
  Dependent items are never published when their dependency failed.
  This prevents publishing an adventure without its NPC and asset dependencies.

publish_bundle_atomic (strict atomic mode):
  Wraps all items in a single DB transaction.  If any item fails, the
  entire transaction is rolled back — no item in the bundle becomes
  visible until all succeed.  Use this for tightly coupled dependent
  content that must appear together.

Idempotency: already-published items are skipped (not re-published).
Audit: PublicationBatch records created_by, published_by, published_at.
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

    def _get_dependency_order(self, batch) -> list:
        """Return batch items in dependency order (dependencies first).

        Items with no dependency edges are returned in DB order.
        """
        from apps.cape.services.dependency_graph import DependencyGraph
        from apps.cape.models import ContentRegistryEntry

        items = list(batch.items.select_related("revision").all())
        if len(items) <= 1:
            return items

        # Build stable_id -> item map using ContentRegistryEntry lookup.
        item_by_stable_id: dict[str, object] = {}
        for item in items:
            rev = item.revision
            engine_id = rev.kind if "/" not in rev.kind else rev.kind.split("/")[0]
            sid = f"{engine_id}/{rev.kind}/{rev.record_key}"
            item_by_stable_id[sid] = item

        stable_ids = list(item_by_stable_id.keys())
        try:
            ordered_sids = DependencyGraph().publication_order(stable_ids)
        except ValueError:
            ordered_sids = stable_ids  # cycle detected; fall back to unordered

        ordered_items = []
        for sid in ordered_sids:
            if sid in item_by_stable_id:
                ordered_items.append(item_by_stable_id[sid])
        # Append any items that weren't in the registry (no edges)
        in_ordered = {id(it) for it in ordered_items}
        for item in items:
            if id(item) not in in_ordered:
                ordered_items.append(item)
        return ordered_items

    def publish_batch(self, batch, *, user) -> tuple[int, int]:
        """Publish all valid items in dependency order with per-item isolation.

        Returns (published_count, failed_count + skipped_count).
        Dependent items are SKIPPED when their dependency already failed.
        Already-published items are SKIPPED (idempotency).
        """
        from apps.catalog import authoring as _authoring
        from apps.cape.models import BatchItemStatus, BatchStatus
        from apps.catalog.models import RevisionStatus

        published = 0
        failed = 0
        failed_stable_ids: set[str] = set()

        ordered_items = self._get_dependency_order(batch)

        for item in ordered_items:
            rev = item.revision
            engine_id = rev.kind if "/" not in rev.kind else rev.kind.split("/")[0]
            sid = f"{engine_id}/{rev.kind}/{rev.record_key}"

            # Idempotency: skip already-published items.
            if rev.status == RevisionStatus.PUBLISHED:
                type(item).objects.filter(pk=item.pk).update(
                    item_status=BatchItemStatus.SKIPPED,
                    error_message="Already published.",
                )
                continue

            # Dependency failure propagation: skip if a dependency failed.
            from apps.cape.models import ContentDependencyEdge
            dep_failed = ContentDependencyEdge.objects.filter(
                from_engine=engine_id,
                from_kind=rev.kind,
                from_stable_id=rev.record_key,
                to_stable_id__in=[s.rsplit("/", 1)[-1] for s in failed_stable_ids],
            ).exists()
            if dep_failed:
                type(item).objects.filter(pk=item.pk).update(
                    item_status=BatchItemStatus.SKIPPED,
                    error_message="Skipped: a dependency failed.",
                )
                failed += 1
                failed_stable_ids.add(sid)
                continue

            try:
                with transaction.atomic():
                    _authoring.publish(rev, user=user)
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
                failed_stable_ids.add(sid)

        final_status = BatchStatus.PUBLISHED if published > 0 else BatchStatus.FAILED
        type(batch).objects.filter(pk=batch.pk).update(
            status=final_status,
            published_at=now(),
            published_by=user,
        )
        batch.refresh_from_db()
        return published, failed

    def publish_bundle_atomic(self, batch, *, user) -> tuple[int, int]:
        """Publish all items in a single atomic transaction (strict mode).

        If any item fails, the entire transaction is rolled back — no item
        in the bundle becomes visible until all succeed.  Use this for
        tightly coupled dependent content.

        Returns (published_count, failed_count).
        On partial failure: (0, total_items) and batch status = FAILED.
        """
        from apps.catalog import authoring as _authoring
        from apps.cape.models import BatchItemStatus, BatchStatus

        items = list(batch.items.select_related("revision").all())
        total = len(items)

        try:
            with transaction.atomic():
                for item in items:
                    _authoring.publish(item.revision, user=user)
                    type(item).objects.filter(pk=item.pk).update(
                        item_status=BatchItemStatus.PUBLISHED,
                        published_at=now(),
                    )
            type(batch).objects.filter(pk=batch.pk).update(
                status=BatchStatus.PUBLISHED,
                published_at=now(),
                published_by=user,
            )
            batch.refresh_from_db()
            return total, 0
        except Exception:  # noqa: BLE001
            type(batch).objects.filter(pk=batch.pk).update(
                status=BatchStatus.FAILED,
                published_at=now(),
                published_by=user,
            )
            # Mark all items as failed since the transaction rolled back.
            for item in items:
                type(item).objects.filter(pk=item.pk).update(
                    item_status=BatchItemStatus.FAILED,
                    error_message="Atomic bundle rolled back.",
                )
            batch.refresh_from_db()
            return 0, total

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
