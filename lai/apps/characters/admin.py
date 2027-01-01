"""Character and Avatar Manager in Django Admin (CAE-03, `docs/cae/CAE-CONTRACTS.md` sections 6, 13
and 14).

One place to see a rig, the appearances built on it, and the parts and outfits that fit it. It
extends the existing admin: the six player identities stay on `avatars.PlayerAvatar` and the NPC
variants stay on the NPC Manager; each links to its `appearance` from there. Models belong to the
backend (LAI-09); this module only reads and edits drafts.

- Rig versions are checked, not trusted: the page shows the stored validation report and whether
  the spec still matches its recorded hash. An approved or archived version is read-only, and a
  fix is a new version (`approve()` is the only door).
- `status` is never edited by hand here. Every move goes through `characters.publishing` (the only
  writer of status, mirrored into CAPE's registry): the actions below call it and nothing else, and
  it refuses unless the item is ready and the user holds `characters.publish_cae_content`. Staff
  can therefore publish from this admin, but only through that service, never by typing a status.
- `problems()` is shown for every appearance, part and outfit, so staff see what blocks publishing
  before they ask.
- `ChildAvatarSelection` is child data and is deliberately NOT registered (test_django_admin
  asserts no child-owned model is).
- No uploads here: files live in the Asset Library; these pages only reference them.
"""

from __future__ import annotations

from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.urls import reverse
from django.utils.html import format_html, format_html_join

from apps.assets import preview as asset_preview

from . import publishing, rigs
from .models import (
    FROZEN_CONTENT,
    AppearanceDefinition,
    AppearancePart,
    CaeStatusEvent,
    ContentFrozen,
    Outfit,
    Rig,
    RigVersion,
    StatusWriteRefused,
)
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


def _move(model_admin, request, obj, step, done: str) -> None:
    """Run one publishing-service move and say what happened. Staff never set `status` directly:
    the service checks readiness and permission, and mirrors the move into CAPE's registry."""
    try:
        step(obj, user=request.user)
    except PermissionDenied:
        model_admin.message_user(request, "You may not make that change.", messages.ERROR)
    except (ContentFrozen, StatusWriteRefused):
        model_admin.message_user(
            request,
            f"{obj}: approved and published content is frozen. Roll it back and reopen it first.",
            messages.ERROR,
        )
    except publishing.TransitionRefused as refused:
        detail = ", ".join(
            str(i.get("code", i)) if isinstance(i, dict) else str(i) for i in refused.issues
        )
        why = f"{refused.code}" + (f" ({detail})" if detail else "")
        model_admin.message_user(request, f"{obj}: not changed, {why}.", messages.ERROR)
    else:
        model_admin.message_user(request, f"{obj}: {done}.", messages.SUCCESS)


def _registry_link(obj):
    """A link to the CAPE registry row that mirrors this item (CAPE's index, not its source)."""
    from apps.cape.models import ContentRegistryEntry

    entry = ContentRegistryEntry.objects.filter(stable_id=publishing.stable_id(obj)).first()
    if entry is None:
        return "Not in CAPE yet (appears on the first move)"
    url = reverse("admin:cape_contentregistryentry_change", args=[entry.pk])
    return format_html('<a href="{}">{}</a>', url, entry.stable_id)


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
    actions = ("check_spec", "approve_drafts", "archive_versions")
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
        for version in queryset.select_related("rig"):
            _move(self, request, version, publishing.approve_rig, "approved and frozen")

    @admin.action(description="Archive the selected versions (final)")
    def archive_versions(self, request, queryset):
        for version in queryset.select_related("rig"):
            _move(self, request, version, publishing.archive_rig, "archived")


class _CapeStatusAdmin(_NoDeleteAdmin):
    """`status` moves only through CAPE; staff see it and the blockers, never type it."""

    readonly_fields = ("status", "blockers", "cape_entry", "created_at")
    actions = (
        "reopen",
        "submit_for_review",
        "withdraw",
        "approve",
        "publish",
        "rollback",
        "revert_to",
        "archive",
    )

    @staticmethod
    def _frozen_now(obj) -> bool:
        """Whether the row is approved or published in the database right now. A publisher may
        have approved a draft while this form was open, so the page's own idea is not enough."""
        return (
            bool(obj.pk) and type(obj).objects.filter(pk=obj.pk, status__in=FROZEN_CONTENT).exists()
        )

    def save_model(self, request, obj, form, change):
        if change and self._frozen_now(obj):
            self.message_user(
                request,
                f"{obj}: it was approved while you were editing, so nothing was saved. "
                "Roll it back and reopen it to change it.",
                messages.ERROR,
            )
            return
        try:
            super().save_model(request, obj, form, change)
        except ContentFrozen:
            self.message_user(
                request, f"{obj}: approved content is frozen, nothing was saved.", messages.ERROR
            )

    def save_related(self, request, form, formsets, change):
        if change and self._frozen_now(form.instance):
            return  # save_model already said why; never touch a frozen row's members
        super().save_related(request, form, formsets, change)

    def get_readonly_fields(self, request, obj=None):
        """Approved, published and archived rows are what reviewers saw: no field is editable
        (the models refuse it with ContentFrozen). Roll back and reopen to change one."""
        fields = list(super().get_readonly_fields(request, obj))
        if obj is not None and obj.status != "DRAFT" and obj.status != "IN_REVIEW":
            editable = [
                f.name for f in self.model._meta.get_fields() if getattr(f, "editable", False)
            ]
            fields += [name for name in editable if name not in fields]
        return fields

    @admin.display(description="In CAPE")
    def cape_entry(self, obj):
        return _registry_link(obj) if obj.pk else "-"

    @admin.action(
        description="Reopen as a draft (to edit; approved content must be rolled back first)"
    )
    def reopen(self, request, queryset):
        for obj in queryset:
            _move(
                self,
                request,
                obj,
                lambda target, user: publishing.transition(target, "DRAFT", user=user),
                "reopened as a draft",
            )

    @admin.action(description="Submit for review")
    def submit_for_review(self, request, queryset):
        for obj in queryset:
            _move(self, request, obj, publishing.submit_for_review, "sent for review")

    @admin.action(description="Withdraw from review (back to draft)")
    def withdraw(self, request, queryset):
        for obj in queryset:
            _move(self, request, obj, publishing.withdraw, "back to draft")

    @admin.action(description="Approve")
    def approve(self, request, queryset):
        for obj in queryset:
            _move(self, request, obj, publishing.approve, "approved")

    @admin.action(description="Publish to children")
    def publish(self, request, queryset):
        for obj in queryset:
            _move(self, request, obj, publishing.publish, "published")

    @admin.action(description="Roll back (stop delivery now; stays approved)")
    def rollback(self, request, queryset):
        for obj in queryset:
            _move(self, request, obj, publishing.rollback, "rolled back")

    @admin.action(
        description="Swap back: publish the one approved row selected, roll back the published one"
    )
    def revert_to(self, request, queryset):
        """Select exactly two rows: the one published now and the approved one to put back.

        The roles come from their statuses, so staff never have to say which is which. Both
        moves run in one transaction through `publishing.revert_to` (permission, readiness and
        audit events are the service's); a refusal changes nothing.
        """
        rows = list(queryset[:3])
        published = [r for r in rows if r.status == "PUBLISHED"]
        approved = [r for r in rows if r.status == "APPROVED"]
        if len(rows) != 2 or len(published) != 1 or len(approved) != 1:
            self.message_user(
                request,
                "Select exactly two rows: the one published now and the approved one to put back.",
                messages.ERROR,
            )
            return
        current, previous = published[0], approved[0]
        _move(
            self,
            request,
            current,
            lambda target, user: publishing.revert_to(target, previous, user=user),
            f"swapped back to {previous}",
        )

    @admin.action(description="Archive (final)")
    def archive(self, request, queryset):
        for obj in queryset:
            _move(self, request, obj, publishing.archive, "archived")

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


@admin.register(CaeStatusEvent)
class CaeStatusEventAdmin(admin.ModelAdmin):
    """The append-only trail of status moves: who, from, to, and the content hash. Staff only,
    no child data; nothing here can be added, changed or deleted."""

    list_display = ("at", "stable_id", "from_status", "to_status", "actor")
    list_filter = ("to_status",)
    search_fields = ("stable_id",)
    date_hierarchy = "at"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False if obj is not None else super().has_view_permission(request)

    def has_delete_permission(self, request, obj=None):
        return False
