"""Character and Avatar Manager in Django Admin (CAE-03, `docs/cae/CAE-CONTRACTS.md` sections 6, 13
and 14).

One place to see a rig, the appearances built on it, and the parts and outfits that fit it. It
extends the existing admin: the six player identities stay on `avatars.PlayerAvatar` and the NPC
variants stay on the NPC Manager; each links to its `appearance` from there. Models belong to the
backend (LAI-09); this module only reads and edits drafts.

- Rig versions are checked, not trusted: the page shows the stored validation report and whether
  the spec still matches its recorded hash. An approved or archived version is read-only, and a
  fix is a new version (`approve()` is the only door).
- `status` is never edited by hand here. Approval and publishing are CAPE's workflow
  (`apps.cape`), so a part or appearance moves from DRAFT through CAPE and nothing in this admin
  can make one reach a child.
- `problems()` is shown for every appearance, part and outfit, so staff see what blocks publishing
  before they ask.
- `ChildAvatarSelection` is child data and is deliberately NOT registered (test_django_admin
  asserts no child-owned model is).
- No uploads here: files live in the Asset Library; these pages only reference them.
"""

from __future__ import annotations

from django.contrib import admin, messages
from django.core.exceptions import ValidationError
from django.utils.html import format_html, format_html_join

from apps.assets import preview as asset_preview

from . import rigs
from .models import AppearanceDefinition, AppearancePart, Outfit, Rig, RigVersion
from .vocabulary import RigStatus


def _findings(issues: list[dict]):
    """A short list of `{code, severity, subject}` issues; never echoes asset or joint content."""
    if not issues:
        return "None."
    rows = [
        (i.get("severity", "error").title(), i.get("code", ""), i.get("subject", ""))
        for i in issues
    ]
    return format_html(
        "<ul>{}</ul>",
        format_html_join("", "<li><strong>{}:</strong> {} {}</li>", rows),
    )


def _served_version(asset, pinned=None):
    """The version a preview shows: the pinned one, else the asset's default version."""
    if pinned is not None:
        return pinned
    return asset.default_version if asset is not None else None


class _NoDeleteAdmin(admin.ModelAdmin):
    """Content the children may have saved a choice against is retired (ARCHIVED), never deleted."""

    def has_delete_permission(self, request, obj=None):
        return False


class RigVersionInline(admin.TabularInline):
    model = RigVersion
    extra = 0
    can_delete = False
    fields = ("version", "status", "created_at")
    readonly_fields = fields
    show_change_link = True

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Rig)
class RigAdmin(_NoDeleteAdmin):
    list_display = ("key", "display_name", "kind", "latest_version", "created_at")
    list_filter = ("kind",)
    search_fields = ("key", "display_name")
    inlines = [RigVersionInline]

    @admin.display(description="Latest version")
    def latest_version(self, obj: Rig) -> str:
        latest = obj.versions.order_by("-version").first()
        return f"v{latest.version} ({latest.status.lower()})" if latest else "-"


@admin.register(RigVersion)
class RigVersionAdmin(_NoDeleteAdmin):
    list_display = ("__str__", "status", "spec_intact", "problem_count", "created_at")
    list_filter = ("status", "rig")
    search_fields = ("rig__key",)
    actions = ("check_spec", "approve_drafts")
    readonly_fields = ("status", "content_hash", "spec_intact", "check_now", "stored_report")

    def get_readonly_fields(self, request, obj=None):
        fields = list(super().get_readonly_fields(request, obj))
        if obj is not None and obj.status != RigStatus.DRAFT:
            fields += ["rig", "version", "spec"]  # frozen once approved (a fix is a new version)
        return fields

    @admin.display(description="Spec matches its hash", boolean=True)
    def spec_intact(self, obj: RigVersion):
        return obj.hash_matches() if obj.status != RigStatus.DRAFT else None

    @admin.display(description="Problems")
    def problem_count(self, obj: RigVersion) -> str:
        issues = rigs.validate_spec(obj.spec, obj.rig.kind)
        errors = sum(1 for i in issues if i.get("severity") == "error")
        return f"{errors} to fix" if errors else "Ready"

    @admin.display(description="Check of the spec as it is now")
    def check_now(self, obj: RigVersion):
        if obj.pk is None:
            return "Save the draft to check it."
        return _findings(rigs.validate_spec(obj.spec, obj.rig.kind))

    @admin.display(description="Report recorded at approval")
    def stored_report(self, obj: RigVersion):
        return _findings(obj.validation_report or [])

    @admin.action(description="Check the selected specs (no change)")
    def check_spec(self, request, queryset):
        for version in queryset.select_related("rig"):
            issues = rigs.validate_spec(version.spec, version.rig.kind)
            errors = [i["code"] for i in issues if i.get("severity") == "error"]
            level = messages.ERROR if errors else messages.SUCCESS
            self.message_user(
                request, f"{version}: {', '.join(errors) if errors else 'no errors'}", level
            )

    @admin.action(description="Approve the selected drafts (freezes them)")
    def approve_drafts(self, request, queryset):
        if not request.user.has_perm("characters.change_rigversion"):
            self.message_user(request, "You may not approve rig versions.", messages.ERROR)
            return
        for version in queryset.select_related("rig"):
            try:
                version.approve()
            except ValidationError as error:
                self.message_user(
                    request, f"{version}: {'; '.join(error.messages)}", messages.ERROR
                )
            else:
                self.message_user(request, f"{version} approved and frozen.", messages.SUCCESS)


class _CapeStatusAdmin(_NoDeleteAdmin):
    """`status` moves only through CAPE; staff see it and the blockers, never type it."""

    readonly_fields = ("status", "blockers", "created_at")

    @admin.display(description="Blocks publishing")
    def blockers(self, obj):
        return _findings(obj.problems()) if obj.pk else "Save as a draft to check."

    @admin.display(description="Check")
    def readiness(self, obj) -> str:
        found = obj.problems()
        return "Ready" if not found else f"{len(found)} to fix"


@admin.register(AppearanceDefinition)
class AppearanceDefinitionAdmin(_CapeStatusAdmin):
    list_display = ("key", "display_name", "kind", "rig_version", "season", "status", "readiness")
    list_filter = ("kind", "status", "season")
    search_fields = ("key", "display_name")
    autocomplete_fields = ("base_asset",)
    raw_id_fields = ("rig_version",)
    readonly_fields = _CapeStatusAdmin.readonly_fields + ("preview",)

    @admin.display(description="Preview")
    def preview(self, obj: AppearanceDefinition):
        if obj.pk is None:
            return "-"
        return asset_preview.link_for(_served_version(obj.base_asset))


@admin.register(AppearancePart)
class AppearancePartAdmin(_CapeStatusAdmin):
    list_display = (
        "key",
        "display_name",
        "slot",
        "kind",
        "season",
        "unlock_rule",
        "status",
        "readiness",
    )
    list_filter = ("slot", "kind", "status", "season")
    search_fields = ("key", "display_name", "licence_ref")
    autocomplete_fields = ("asset",)
    raw_id_fields = ("asset_version",)
    filter_horizontal = ("rig_versions",)
    readonly_fields = _CapeStatusAdmin.readonly_fields + ("preview", "fits")

    @admin.display(description="Preview")
    def preview(self, obj: AppearancePart):
        if obj.pk is None:
            return "-"
        if obj.kind == "COLOUR":
            return obj.colour or "No colour set"
        return asset_preview.link_for(_served_version(obj.asset, obj.asset_version))

    @admin.display(description="Fits rig versions (approved only count)")
    def fits(self, obj: AppearancePart) -> str:
        if obj.pk is None:
            return "-"
        rows = [
            f"{v} ({'approved' if v.status == RigStatus.APPROVED else v.status.lower()})"
            for v in obj.rig_versions.select_related("rig")
        ]
        return ", ".join(rows) or "None yet"

    @admin.display(description="Unlock")
    def unlock_rule(self, obj: AppearancePart) -> str:
        rule = obj.unlock if isinstance(obj.unlock, dict) else {}
        return f"{rule.get('type', '?')} {rule.get('key', '')}".strip()


@admin.register(Outfit)
class OutfitAdmin(_CapeStatusAdmin):
    list_display = ("key", "display_name", "season", "status", "readiness")
    list_filter = ("status", "season")
    search_fields = ("key", "display_name")
    filter_horizontal = ("parts",)
