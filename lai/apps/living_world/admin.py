"""Living World Engine Django Admin (ADR-093, LWE-17).

Provides authorized content administrators with:
  - Environment profile authoring and publishing.
  - Validation feedback inline.
  - Event log inspection (read-only).
"""

import datetime

from django.contrib import admin, messages
from django.utils import timezone

from .models import EnvironmentalEventLog, PublishingStatus, RealmEnvironmentProfile


@admin.register(RealmEnvironmentProfile)
class RealmEnvironmentProfileAdmin(admin.ModelAdmin):
    list_display = (
        "realm_slug",
        "location_slug",
        "display_name",
        "clock_mode",
        "cycle_enabled",
        "weather_initial_kind",
        "particle_tier",
        "status",
        "version",
        "updated_at",
    )
    list_filter = ("status", "clock_mode", "cycle_enabled", "particle_tier", "shadows_enabled")
    search_fields = ("realm_slug", "location_slug", "display_name")
    readonly_fields = ("created_at", "updated_at", "published_at", "published_by", "version")
    fieldsets = (
        (
            "Identity",
            {
                "fields": (
                    "realm_slug",
                    "location_slug",
                    "display_name",
                    "description",
                    "status",
                    "version",
                    "published_at",
                    "published_by",
                )
            },
        ),
        (
            "World Clock",
            {
                "fields": (
                    "clock_mode",
                    "clock_initial_hours",
                    "clock_realm_hours_per_second",
                    "clock_paused",
                )
            },
        ),
        (
            "Day/Night Cycle",
            {
                "fields": (
                    "cycle_enabled",
                    "cycle_default_transition_seconds",
                    "cycle_weather_transition_seconds",
                    "cycle_bands_json",
                )
            },
        ),
        (
            "Lighting",
            {
                "fields": (
                    "lighting_initial_preset",
                    "lighting_transition_seconds",
                    "lighting_presets_json",
                )
            },
        ),
        (
            "Weather",
            {
                "fields": (
                    "weather_initial_kind",
                    "weather_transition_seconds",
                    "weather_kinds_json",
                    "weather_area_json",
                )
            },
        ),
        (
            "Particles and Performance",
            {
                "fields": (
                    "particle_tier",
                    "particle_emitters_json",
                    "shadows_enabled",
                )
            },
        ),
        (
            "Audio",
            {"fields": ("audio_profile_json",)},
        ),
        (
            "Environmental Events",
            {"fields": ("events_json", "world_change_transformations_json")},
        ),
        (
            "Timestamps",
            {"fields": ("created_at", "updated_at"), "classes": ("collapse",)},
        ),
    )
    actions = ("publish", "unpublish", "archive")

    @admin.action(description="Publish selected profiles")
    def publish(self, request, queryset):
        now = timezone.now()
        count = 0
        for profile in queryset:
            profile.status = PublishingStatus.PUBLISHED
            profile.published_at = now
            profile.published_by = request.user
            profile.version += 1
            profile.save()
            count += 1
        self.message_user(request, f"Published {count} profile(s).", messages.SUCCESS)

    @admin.action(description="Unpublish selected profiles (revert to Draft)")
    def unpublish(self, request, queryset):
        count = queryset.update(status=PublishingStatus.DRAFT)
        self.message_user(request, f"Unpublished {count} profile(s).", messages.SUCCESS)

    @admin.action(description="Archive selected profiles")
    def archive(self, request, queryset):
        count = queryset.update(status=PublishingStatus.ARCHIVED)
        self.message_user(request, f"Archived {count} profile(s).", messages.SUCCESS)


@admin.register(EnvironmentalEventLog)
class EnvironmentalEventLogAdmin(admin.ModelAdmin):
    list_display = ("realm_slug", "event_id", "activated_at", "trigger_source", "world_change_key")
    list_filter = ("realm_slug", "trigger_source")
    search_fields = ("event_id", "world_change_key")
    readonly_fields = (
        "realm_slug",
        "event_id",
        "activated_at",
        "trigger_source",
        "world_change_key",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
