from django.contrib import admin, messages

from .models import IslandImprovementDefinition, IslandTemplate
from .validation import publish_definition, publish_template, retire_definition


class _StaffContentAdmin(admin.ModelAdmin):
    """`status` moves only through the validating services, never by typing it."""

    readonly_fields = ("status", "created_at")

    def has_delete_permission(self, request, obj=None):
        return False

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

    @admin.action(description="Publish (validates first)")
    def publish(self, request, queryset):
        self._run(request, queryset, publish_definition, "published")

    @admin.action(description="Retire for new placement")
    def retire(self, request, queryset):
        self._run(request, queryset, retire_definition, "retired")


@admin.register(IslandTemplate)
class IslandTemplateAdmin(_StaffContentAdmin):
    list_display = ("template_id", "template_version", "status")
    actions = ("publish",)

    @admin.action(description="Publish (validates first)")
    def publish(self, request, queryset):
        self._run(request, queryset, publish_template, "published")
