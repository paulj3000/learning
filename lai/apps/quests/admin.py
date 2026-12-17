"""Django Admin for quest progress (QPE-00, QPE-11).

Exposes QuestProgress for staff inspection. Read-only: quest progress is
child-owned append-mostly state; staff should inspect, not edit.
"""

from django.contrib import admin

from .models import QuestProgress, QuestStatus


@admin.register(QuestProgress)
class QuestProgressAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "child_id",
        "quest_slug",
        "status",
        "current_stage_id",
        "stage_count",
        "objective_count",
        "started_at",
        "completed_at",
    )
    list_filter = ("status",)
    search_fields = ("quest__slug", "child__id")
    readonly_fields = (
        "child",
        "quest",
        "status",
        "current_stage_id",
        "completed_stage_ids",
        "completed_objective_ids",
        "started_at",
        "last_updated_at",
        "completed_at",
    )
    ordering = ("-started_at",)

    def quest_slug(self, obj):
        return obj.quest.slug

    quest_slug.short_description = "Quest"
    quest_slug.admin_order_field = "quest__slug"

    def stage_count(self, obj):
        return len(obj.completed_stage_ids)

    stage_count.short_description = "Stages done"

    def objective_count(self, obj):
        return len(obj.completed_objective_ids)

    objective_count.short_description = "Objectives done"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
