"""Django Admin for the Learning Analytics Engine (ADR-095, LAE-00).

Staff can inspect subject snapshots and history entries (read-only).  Recommendations are
editable only to toggle ``is_active``; staff cannot fabricate educational evidence.

Aggregate reporting (educational effectiveness) is provided through read-only change lists
with column-level aggregation.  No individual child rows are exposed in the effectiveness
views.
"""

from __future__ import annotations

from django.contrib import admin
from django.db.models import Avg, Count, QuerySet
from django.utils.html import format_html

from .models import LearningHistoryEntry, LearningRecommendation, SubjectSnapshot
from .subjects import display_name


@admin.register(SubjectSnapshot)
class SubjectSnapshotAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "subject_display",
        "subject_slug",
        "skills_practiced_count",
        "skills_proficient_count",
        "skills_mastered_count",
        "evidence_count",
        "snapshot_date",
    )
    list_filter = ("subject_slug", "snapshot_date")
    search_fields = ("subject_slug",)
    readonly_fields = (
        "id",
        "child",
        "subject_slug",
        "evidence_count",
        "correct_count",
        "skills_practiced_count",
        "skills_proficient_count",
        "skills_mastered_count",
        "last_practiced_at",
        "snapshot_date",
    )
    ordering = ("subject_slug",)

    def subject_display(self, obj: SubjectSnapshot) -> str:
        return display_name(obj.subject_slug)

    subject_display.short_description = "Subject"

    def has_add_permission(self, request) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False


@admin.register(LearningHistoryEntry)
class LearningHistoryEntryAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "date",
        "evidence_count",
        "correct_count",
        "adventure_completions",
        "skills_count",
        "subjects_count",
    )
    list_filter = ("date",)
    readonly_fields = (
        "id",
        "child",
        "date",
        "evidence_count",
        "correct_count",
        "independent_count",
        "adventure_completions",
        "skills_practiced",
        "subjects_practiced",
        "realm_slugs",
    )
    ordering = ("-date",)

    def skills_count(self, obj: LearningHistoryEntry) -> int:
        return len(obj.skills_practiced)

    skills_count.short_description = "Skills"

    def subjects_count(self, obj: LearningHistoryEntry) -> int:
        return len(obj.subjects_practiced)

    subjects_count.short_description = "Subjects"

    def has_add_permission(self, request) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False


@admin.register(LearningRecommendation)
class LearningRecommendationAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "adventure_slug",
        "subject_display",
        "skill_code",
        "reason_code",
        "priority",
        "is_active",
        "generated_at",
    )
    list_filter = ("reason_code", "is_active", "subject_slug")
    search_fields = ("adventure_slug", "skill_code")
    readonly_fields = (
        "id",
        "child",
        "adventure_slug",
        "subject_slug",
        "skill_code",
        "reason_code",
        "priority",
        "generated_at",
    )
    fields = readonly_fields + ("is_active",)
    ordering = ("priority", "-generated_at")

    def subject_display(self, obj: LearningRecommendation) -> str:
        return display_name(obj.subject_slug)

    subject_display.short_description = "Subject"

    def has_add_permission(self, request) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False
