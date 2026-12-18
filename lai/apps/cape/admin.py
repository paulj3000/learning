"""CAPE Django Admin integration (ADR-096, CAPE-33, CAPE-37).

Extends the existing Django Admin with a CAPE authoring workspace:

- ContentRegistryEntry  unified content index with status overview
- PublicationBatch      batch publication management
- PreviewSession        staff preview session management
- ContentDependencyEdge cross-engine dependency graph inspection

This admin is for authorized content staff only. All child-facing
content access goes through the existing per-app authoring admins.
"""

from django.contrib import admin, messages
from django.utils.html import format_html

from .models import (
    BatchItemStatus,
    BatchStatus,
    ContentDependencyEdge,
    ContentRegistryEntry,
    PreviewSession,
    PublicationBatch,
    PublicationBatchItem,
    RegistryStatus,
)


# ---------------------------------------------------------------------------
# Content Registry
# ---------------------------------------------------------------------------


@admin.register(ContentRegistryEntry)
class ContentRegistryAdmin(admin.ModelAdmin):
    list_display = [
        "stable_id",
        "engine_id",
        "kind",
        "display_name",
        "status_badge",
        "last_modified",
    ]
    list_filter = ["engine_id", "kind", "publication_status"]
    search_fields = ["stable_id", "display_name"]
    readonly_fields = [
        "id",
        "stable_id",
        "engine_id",
        "kind",
        "publication_status",
        "content_type",
        "object_id",
        "last_draft_revision",
        "published_revision",
        "last_modified",
        "last_modified_by",
        "contract_version",
    ]
    ordering = ["engine_id", "kind", "stable_id"]
    actions = ["refresh_registry_action"]

    @admin.display(description="Status")
    def status_badge(self, obj):
        colors = {
            RegistryStatus.DRAFT: "#e67e22",
            RegistryStatus.IN_REVIEW: "#3498db",
            RegistryStatus.APPROVED: "#27ae60",
            RegistryStatus.PUBLISHED: "#2ecc71",
            RegistryStatus.ARCHIVED: "#7f8c8d",
            RegistryStatus.NOT_STARTED: "#bdc3c7",
        }
        color = colors.get(obj.publication_status, "#bdc3c7")
        return format_html(
            '<span style="background:{};color:white;padding:2px 8px;border-radius:3px">{}</span>',
            color,
            obj.get_publication_status_display(),
        )

    @admin.action(description="Refresh registry from catalog")
    def refresh_registry_action(self, request, queryset):
        from .services.registry import RegistryService

        count = RegistryService().refresh_from_catalog()
        self.message_user(request, f"Refreshed {count} registry entries.", messages.SUCCESS)

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False


# ---------------------------------------------------------------------------
# Publication Batch
# ---------------------------------------------------------------------------


class PublicationBatchItemInline(admin.TabularInline):
    model = PublicationBatchItem
    extra = 0
    readonly_fields = [
        "id",
        "revision",
        "item_status",
        "published_at",
        "error_message",
    ]
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(PublicationBatch)
class PublicationBatchAdmin(admin.ModelAdmin):
    list_display = [
        "label",
        "status",
        "item_count",
        "created_by",
        "created_at",
        "published_at",
    ]
    list_filter = ["status"]
    search_fields = ["label"]
    readonly_fields = [
        "id",
        "status",
        "created_at",
        "published_at",
        "published_by",
        "validation_summary",
    ]
    inlines = [PublicationBatchItemInline]
    actions = ["validate_batches_action", "publish_batches_action", "cancel_batches_action"]

    @admin.display(description="Items")
    def item_count(self, obj):
        return obj.items.count()

    @admin.action(description="Validate selected batches")
    def validate_batches_action(self, request, queryset):
        from .services.publication import PublicationService

        svc = PublicationService()
        for batch in queryset.filter(status__in=[BatchStatus.OPEN, BatchStatus.READY]):
            results = svc.validate_batch(batch)
            errors = sum(len(vr.errors) for vr in results.values())
            self.message_user(
                request,
                f"Batch '{batch.label}': {len(results)} items, {errors} errors.",
                messages.SUCCESS if errors == 0 else messages.WARNING,
            )

    @admin.action(description="Publish selected batches")
    def publish_batches_action(self, request, queryset):
        from .services.publication import PublicationService

        svc = PublicationService()
        for batch in queryset.filter(status=BatchStatus.READY):
            published, failed = svc.publish_batch(batch, user=request.user)
            self.message_user(
                request,
                f"Batch '{batch.label}': {published} published, {failed} failed.",
                messages.SUCCESS if failed == 0 else messages.WARNING,
            )

    @admin.action(description="Cancel selected batches")
    def cancel_batches_action(self, request, queryset):
        from .services.publication import PublicationService

        svc = PublicationService()
        for batch in queryset.exclude(status__in=[BatchStatus.PUBLISHED, BatchStatus.CANCELLED]):
            try:
                svc.cancel_batch(batch, user=request.user)
                self.message_user(request, f"Batch '{batch.label}' cancelled.", messages.SUCCESS)
            except ValueError as exc:
                self.message_user(request, str(exc), messages.ERROR)

    def has_add_permission(self, request):
        return request.user.has_perm("catalog.publish_content")

    def has_delete_permission(self, request, obj=None):
        return False


# ---------------------------------------------------------------------------
# Preview Session
# ---------------------------------------------------------------------------


@admin.register(PreviewSession)
class PreviewSessionAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "staff_user",
        "started_at",
        "expires_at",
        "is_active",
        "revision_count",
    ]
    list_filter = ["is_active"]
    readonly_fields = [
        "id",
        "staff_user",
        "started_at",
        "expires_at",
        "draft_revisions",
        "is_active",
    ]
    actions = ["end_sessions_action"]

    @admin.display(description="Revisions")
    def revision_count(self, obj):
        return obj.draft_revisions.count()

    @admin.action(description="End selected preview sessions")
    def end_sessions_action(self, request, queryset):
        from .services.preview import PreviewService

        svc = PreviewService()
        for session in queryset.filter(is_active=True):
            svc.end_preview(session)
        self.message_user(request, f"Ended {queryset.count()} sessions.", messages.SUCCESS)

    def has_add_permission(self, request):
        return request.user.is_staff

    def has_delete_permission(self, request, obj=None):
        return False


# ---------------------------------------------------------------------------
# Content Dependency Edge
# ---------------------------------------------------------------------------


@admin.register(ContentDependencyEdge)
class ContentDependencyEdgeAdmin(admin.ModelAdmin):
    list_display = [
        "from_stable_id",
        "edge_type",
        "to_stable_id",
        "discovered_at",
    ]
    list_filter = ["edge_type", "from_engine", "to_engine"]
    search_fields = ["from_stable_id", "to_stable_id"]
    readonly_fields = [
        "id",
        "from_engine",
        "from_kind",
        "from_stable_id",
        "to_engine",
        "to_kind",
        "to_stable_id",
        "edge_type",
        "discovered_at",
    ]

    def has_add_permission(self, request):
        return request.user.is_staff

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return False
