"""Content Authoring and Publishing Engine coordination models (ADR-096, CAPE-00).

CAPE is a coordination layer over the existing per-app authoring systems.
It does not replace `ContentRevision` (apps.catalog.models) but adds
lightweight coordination records:

- ContentRegistryEntry  unified index of every authorable item, so a
                        single workspace view can list all draft content
                        across all engines.
- PublicationBatch      a batch of revisions published together with a
                        shared audit record.
- PublicationBatchItem  one ContentRevision in a batch.
- PreviewSession        an isolated preview mode so staff can see draft
                        content without it appearing in child sessions or
                        learning analytics.
- ContentDependencyEdge a cross-engine dependency edge, supplementing the
                        per-app asset-usage tracking already in
                        apps.catalog.dependencies.

None of these models store authoritative content. They are registry and
coordination records only.  Authoritative content lives in the per-app
models (ContentRevision, NpcRelease, AssetVersion, Question, etc.).
"""

import uuid

from django.conf import settings
from django.contrib.contenttypes.models import ContentType
from django.db import models
from django.utils.timezone import now

from apps.catalog.models import ContentRevision


class RegistryStatus(models.TextChoices):
    NOT_STARTED = "NOT_STARTED", "Not started"
    DRAFT = "DRAFT", "Draft in progress"
    IN_REVIEW = "IN_REVIEW", "In review"
    APPROVED = "APPROVED", "Approved"
    PUBLISHED = "PUBLISHED", "Published"
    ARCHIVED = "ARCHIVED", "Archived"


class ContentRegistryEntry(models.Model):
    """A unified index entry for one authorable content item (CAPE-03).

    This row is created/updated whenever a ContentRevision is created or
    published for a known authorable item, and whenever the catalog is
    refreshed via `cape_refresh_registry`.  It is an index, never the
    source of truth: the per-app models remain authoritative.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    engine_id = models.CharField(max_length=64, db_index=True)
    kind = models.CharField(max_length=64, db_index=True)
    stable_id = models.CharField(
        max_length=200,
        unique=True,
        help_text="Globally unique: '<engine_id>/<kind>/<record_key>'",
    )
    display_name = models.CharField(max_length=255, blank=True)
    publication_status = models.CharField(
        max_length=20,
        choices=RegistryStatus.choices,
        default=RegistryStatus.NOT_STARTED,
        db_index=True,
    )
    content_type = models.ForeignKey(
        ContentType,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        help_text="Django content type of the authorable row (optional).",
    )
    object_id = models.CharField(max_length=64, blank=True)
    last_draft_revision = models.ForeignKey(
        ContentRevision,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    published_revision = models.ForeignKey(
        ContentRevision,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    last_modified = models.DateTimeField(auto_now=True)
    last_modified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    contract_version = models.CharField(max_length=20, default="1.0")
    notes = models.TextField(blank=True)

    class Meta:
        verbose_name = "content registry entry"
        verbose_name_plural = "content registry entries"
        ordering = ["engine_id", "kind", "stable_id"]
        indexes = [
            models.Index(fields=["engine_id", "kind"]),
            models.Index(fields=["publication_status"]),
        ]

    def __str__(self) -> str:
        return self.stable_id


class BatchStatus(models.TextChoices):
    OPEN = "OPEN", "Open (building)"
    VALIDATING = "VALIDATING", "Validating"
    READY = "READY", "Ready to publish"
    PUBLISHED = "PUBLISHED", "Published"
    FAILED = "FAILED", "Failed"
    CANCELLED = "CANCELLED", "Cancelled"


class PublicationBatch(models.Model):
    """A coordinated set of revisions published together (CAPE-28).

    Enables dependency-aware publication: an author can add an adventure
    and all its NPC, puzzle and reward revisions to one batch and publish
    them atomically from the CAPE workspace.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    label = models.CharField(max_length=255)
    status = models.CharField(
        max_length=20,
        choices=BatchStatus.choices,
        default=BatchStatus.OPEN,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="+",
    )
    published_at = models.DateTimeField(null=True, blank=True)
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    validation_summary = models.JSONField(
        null=True,
        blank=True,
        help_text="Aggregated validation results from the last validate_batch() call.",
    )
    notes = models.TextField(blank=True)

    class Meta:
        verbose_name = "publication batch"
        verbose_name_plural = "publication batches"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.label} ({self.status})"


class BatchItemStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    PUBLISHED = "PUBLISHED", "Published"
    FAILED = "FAILED", "Failed"
    SKIPPED = "SKIPPED", "Skipped"


class PublicationBatchItem(models.Model):
    """One ContentRevision in a PublicationBatch (CAPE-28)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    batch = models.ForeignKey(
        PublicationBatch,
        on_delete=models.CASCADE,
        related_name="items",
    )
    revision = models.ForeignKey(
        ContentRevision,
        on_delete=models.PROTECT,
        related_name="+",
    )
    item_status = models.CharField(
        max_length=20,
        choices=BatchItemStatus.choices,
        default=BatchItemStatus.PENDING,
    )
    error_message = models.TextField(blank=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = [("batch", "revision")]
        ordering = ["batch", "revision__kind", "revision__record_key"]

    def __str__(self) -> str:
        return f"{self.batch_id}/{self.revision}"


class PreviewSession(models.Model):
    """An isolated staff preview session (CAPE-25).

    Draft content in a preview session is visible to the session's staff
    user only and never surfaces in child gameplay APIs or learning
    analytics.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    staff_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="cape_preview_sessions",
    )
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    draft_revisions = models.ManyToManyField(
        ContentRevision,
        blank=True,
        related_name="+",
    )
    is_active = models.BooleanField(default=True, db_index=True)
    notes = models.TextField(blank=True)

    class Meta:
        verbose_name = "preview session"
        verbose_name_plural = "preview sessions"
        ordering = ["-started_at"]

    def __str__(self) -> str:
        return f"preview/{self.staff_user_id}/{self.pk}"

    def is_expired(self) -> bool:
        return now() > self.expires_at


class ContentDependencyEdge(models.Model):
    """A cross-engine dependency edge in the content graph (CAPE-24).

    Supplements per-app asset-usage tracking with higher-level content
    dependencies: for example, an adventure depends on an NPC persona, an
    NPC depends on a sound cue, a quest depends on a challenge-spec.

    These edges are created by CAPE's dependency discovery service and
    updated whenever content is published or the graph is refreshed.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    from_engine = models.CharField(max_length=64, db_index=True)
    from_kind = models.CharField(max_length=64)
    from_stable_id = models.CharField(max_length=200)
    to_engine = models.CharField(max_length=64, db_index=True)
    to_kind = models.CharField(max_length=64)
    to_stable_id = models.CharField(max_length=200)
    edge_type = models.CharField(
        max_length=32,
        default="requires",
        help_text="Relationship type: requires, references, uses.",
    )
    discovered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [
            (
                "from_engine",
                "from_kind",
                "from_stable_id",
                "to_engine",
                "to_kind",
                "to_stable_id",
                "edge_type",
            )
        ]
        indexes = [
            models.Index(fields=["from_engine", "from_kind", "from_stable_id"]),
            models.Index(fields=["to_engine", "to_kind", "to_stable_id"]),
        ]

    def __str__(self) -> str:
        return (
            f"{self.from_engine}/{self.from_kind}/{self.from_stable_id}"
            f" --[{self.edge_type}]--> "
            f"{self.to_engine}/{self.to_kind}/{self.to_stable_id}"
        )
