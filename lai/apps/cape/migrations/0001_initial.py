"""Initial CAPE migration (ADR-096, CAPE-00).

Creates:
  - ContentRegistryEntry  unified content index
  - PublicationBatch      batch publication records
  - PublicationBatchItem  one revision per batch
  - PreviewSession        staff preview sessions (ManyToMany to ContentRevision)
  - ContentDependencyEdge cross-engine dependency graph edges

All models are additive and do not alter any existing app's tables.
"""

import uuid

import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("catalog", "0011_content_asset_provenance"),
        ("contenttypes", "0002_remove_content_type_name"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        # --- ContentRegistryEntry ---
        migrations.CreateModel(
            name="ContentRegistryEntry",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("engine_id", models.CharField(max_length=64, db_index=True)),
                ("kind", models.CharField(max_length=64, db_index=True)),
                (
                    "stable_id",
                    models.CharField(
                        max_length=200,
                        unique=True,
                        help_text="Globally unique: '<engine_id>/<kind>/<record_key>'",
                    ),
                ),
                ("display_name", models.CharField(blank=True, max_length=255)),
                (
                    "publication_status",
                    models.CharField(
                        choices=[
                            ("NOT_STARTED", "Not started"),
                            ("DRAFT", "Draft in progress"),
                            ("IN_REVIEW", "In review"),
                            ("APPROVED", "Approved"),
                            ("PUBLISHED", "Published"),
                            ("ARCHIVED", "Archived"),
                        ],
                        db_index=True,
                        default="NOT_STARTED",
                        max_length=20,
                    ),
                ),
                ("object_id", models.CharField(blank=True, max_length=64)),
                ("last_modified", models.DateTimeField(auto_now=True)),
                ("contract_version", models.CharField(default="1.0", max_length=20)),
                ("notes", models.TextField(blank=True)),
                (
                    "content_type",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to="contenttypes.contenttype",
                        help_text="Django content type of the authorable row (optional).",
                    ),
                ),
                (
                    "last_draft_revision",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to="catalog.contentrevision",
                    ),
                ),
                (
                    "last_modified_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "published_revision",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to="catalog.contentrevision",
                    ),
                ),
            ],
            options={
                "verbose_name": "content registry entry",
                "verbose_name_plural": "content registry entries",
                "ordering": ["engine_id", "kind", "stable_id"],
            },
        ),
        migrations.AddIndex(
            model_name="contentregistryentry",
            index=models.Index(fields=["engine_id", "kind"], name="cape_cre_engine_kind"),
        ),
        migrations.AddIndex(
            model_name="contentregistryentry",
            index=models.Index(fields=["publication_status"], name="cape_cre_pub_status"),
        ),
        # --- PublicationBatch ---
        migrations.CreateModel(
            name="PublicationBatch",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("label", models.CharField(max_length=255)),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("OPEN", "Open (building)"),
                            ("VALIDATING", "Validating"),
                            ("READY", "Ready to publish"),
                            ("PUBLISHED", "Published"),
                            ("FAILED", "Failed"),
                            ("CANCELLED", "Cancelled"),
                        ],
                        db_index=True,
                        default="OPEN",
                        max_length=20,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("published_at", models.DateTimeField(blank=True, null=True)),
                (
                    "validation_summary",
                    models.JSONField(
                        blank=True, null=True, help_text="Aggregated validation results."
                    ),
                ),
                ("notes", models.TextField(blank=True)),
                (
                    "created_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "published_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name": "publication batch",
                "verbose_name_plural": "publication batches",
                "ordering": ["-created_at"],
            },
        ),
        # --- PublicationBatchItem ---
        migrations.CreateModel(
            name="PublicationBatchItem",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "item_status",
                    models.CharField(
                        choices=[
                            ("PENDING", "Pending"),
                            ("PUBLISHED", "Published"),
                            ("FAILED", "Failed"),
                            ("SKIPPED", "Skipped"),
                        ],
                        default="PENDING",
                        max_length=20,
                    ),
                ),
                ("error_message", models.TextField(blank=True)),
                ("published_at", models.DateTimeField(blank=True, null=True)),
                (
                    "batch",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="items",
                        to="cape.publicationbatch",
                    ),
                ),
                (
                    "revision",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to="catalog.contentrevision",
                    ),
                ),
            ],
            options={
                "ordering": ["batch", "revision__kind", "revision__record_key"],
            },
        ),
        migrations.AddConstraint(
            model_name="publicationbatchitem",
            constraint=models.UniqueConstraint(
                fields=["batch", "revision"], name="cape_pbi_batch_revision_unique"
            ),
        ),
        # --- PreviewSession ---
        migrations.CreateModel(
            name="PreviewSession",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("started_at", models.DateTimeField(auto_now_add=True)),
                ("expires_at", models.DateTimeField()),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("notes", models.TextField(blank=True)),
                (
                    "staff_user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="cape_preview_sessions",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "draft_revisions",
                    models.ManyToManyField(
                        blank=True,
                        related_name="+",
                        to="catalog.contentrevision",
                    ),
                ),
            ],
            options={
                "verbose_name": "preview session",
                "verbose_name_plural": "preview sessions",
                "ordering": ["-started_at"],
            },
        ),
        # --- ContentDependencyEdge ---
        migrations.CreateModel(
            name="ContentDependencyEdge",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("from_engine", models.CharField(db_index=True, max_length=64)),
                ("from_kind", models.CharField(max_length=64)),
                ("from_stable_id", models.CharField(max_length=200)),
                ("to_engine", models.CharField(db_index=True, max_length=64)),
                ("to_kind", models.CharField(max_length=64)),
                ("to_stable_id", models.CharField(max_length=200)),
                (
                    "edge_type",
                    models.CharField(
                        default="requires",
                        help_text="Relationship type: requires, references, uses.",
                        max_length=32,
                    ),
                ),
                ("discovered_at", models.DateTimeField(auto_now_add=True)),
            ],
        ),
        migrations.AddConstraint(
            model_name="contentdependencyedge",
            constraint=models.UniqueConstraint(
                fields=[
                    "from_engine",
                    "from_kind",
                    "from_stable_id",
                    "to_engine",
                    "to_kind",
                    "to_stable_id",
                    "edge_type",
                ],
                name="cape_cde_unique_edge",
            ),
        ),
        migrations.AddIndex(
            model_name="contentdependencyedge",
            index=models.Index(
                fields=["from_engine", "from_kind", "from_stable_id"],
                name="cape_cde_from_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="contentdependencyedge",
            index=models.Index(
                fields=["to_engine", "to_kind", "to_stable_id"],
                name="cape_cde_to_idx",
            ),
        ),
    ]
