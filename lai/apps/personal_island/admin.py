from django.contrib import admin, messages

from .models import IslandImprovementDefinition, IslandTemplate, Status
from .validation import publish_definition, publish_template, retire_definition


class _StaffContentAdmin(admin.ModelAdmin):
    """`status` moves only through the validating services, never by typing it."""

    readonly_fields = ("status", "created_at")

    def has_delete_permission(self, request, obj=None):
        # Definitions are never deleted: a child's confirmed choice refers to a stable id, so a
        # definition is retired, not removed (contract section 11).
        return False

    def has_publish_permission(self, request):
        """Publishing and retiring need the dedicated permission, not just `change`."""
        opts = self.opts
        return request.user.has_perm(f"{opts.app_label}.publish_island_content")

    #: Content fields: read-only on a saved published or retired row, and slot and variant never
    #: change after create. The model refuses the same edit, so this is a convenience.
    frozen_fields: tuple[str, ...] = ()

    def get_readonly_fields(self, request, obj=None):
        fields = tuple(super().get_readonly_fields(request, obj))
        if obj is not None and obj.status != Status.DRAFT:
            return fields + self.frozen_fields
        if obj is not None:
            return fields + self.immutable_fields
        return fields

    immutable_fields: tuple[str, ...] = ()

    def _run(self, request, queryset, step, done):
        for obj in queryset:
            try:
                step(obj)
            except ValueError as problem:
                self.message_user(request, f"{obj}: {problem}", messages.ERROR)
            else:
                self.message_user(request, f"{obj}: {done}", messages.SUCCESS)


@admin.register(IslandImprovementDefinition)
class IslandImprovementDefinitionAdmin(_StaffContentAdmin):
    list_display = ("definition_id", "is_default", "status", "pending_reason", "version")
    list_filter = ("slot_id", "status")
    readonly_fields = _StaffContentAdmin.readonly_fields + ("definition_id",)
    autocomplete_fields = ("asset",)
    actions = ("publish", "retire")
    frozen_fields = (
        "asset",
        "pending_reason",
        "is_default",
        "eligibility",
        "retirement_fallback",
        "slot_id",
        "variant_key",
    )
    immutable_fields = ("slot_id", "variant_key")

    @admin.action(description="Publish (validates first)", permissions=["publish"])
    def publish(self, request, queryset):
        self._run(request, queryset, publish_definition, "published")

    @admin.action(description="Retire for new placement", permissions=["publish"])
    def retire(self, request, queryset):
        self._run(request, queryset, retire_definition, "retired")


@admin.register(IslandTemplate)
class IslandTemplateAdmin(_StaffContentAdmin):
    list_display = ("template_id", "template_version", "status")
    actions = ("publish",)
    frozen_fields = (
        "template_id",
        "template_version",
        "scene_region_id",
        "spawn_id",
        "exit_id",
        "slot_ids",
    )
    immutable_fields = ("template_id", "template_version")

    @admin.action(description="Publish (validates first)", permissions=["publish"])
    def publish(self, request, queryset):
        self._run(request, queryset, publish_template, "published")
