"""Catalog administration (LAI-0304), on the project's one Django Admin site (LAI-0404).

Registered on Django's default `admin.site`, mounted at `settings.ADMIN_URL_PATH`. Access is
decided per request by `admin_access` from the signed-in staff account (ADR-034).

Terminology (ADR-041): staff read World as **Island**, Location as **Place** and
`regions.WorldRegion` as **3D Area**. Only labels changed; model, table and field names did not.

Editable now (catalog fields, Django-owned): `active` and `sort_order` on islands, places,
adventures, quests and NPCs. Everything else is imported content and read-only until the content
authoring cutover, when content fields become editable and the export reverses direction.
Assets, steps, releases, objectives, items, sets and reward rules are read-only entirely. Nobody
can add a record here (the importer creates them), and nobody can delete one before the cutover.
"""

from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.db.models import BooleanField, Count, ExpressionWrapper, Q, Subquery
from django.utils.html import format_html, format_html_join

from apps.assets import preview as asset_preview
from apps.assets.models import AssetVersion
from apps.catalog import admin_access, authoring, scene_usage
from apps.catalog.authoring_admin import AuthoredContentAdminMixin
from apps.catalog.importer import SCENE_ASSETS_WITHOUT_PLACE
from apps.catalog.models import (
    Adventure,
    AdventureStep,
    AssetOrigin,
    CollectibleSet,
    ContentAsset,
    ContentRelease,
    ItemDefinition,
    LearningObjective,
    Location,
    LocationAsset,
    NpcDefinition,
    Quest,
    RewardRule,
    Story,
    World,
)
from apps.regions.models import WorldRegion

CATALOG_FIELDS = ("active", "sort_order")


def _latest_release():
    return ContentRelease.objects.order_by(*scene_usage.NEWEST_FIRST).values("pk")[:1]


class InLatestReleaseFilter(admin.SimpleListFilter):
    title = "in the latest export"
    parameter_name = "in_latest"

    def lookups(self, request, model_admin):
        return [("yes", "Yes"), ("no", "No, kept from an earlier export")]

    def queryset(self, request, queryset):
        if self.value() == "yes":
            return queryset.filter(in_latest=True)
        if self.value() == "no":
            return queryset.filter(in_latest=False)
        return queryset


class CatalogModelAdmin(admin.ModelAdmin):
    """Permission and read-only rules shared by every catalog admin."""

    #: Whether this model has Django-owned catalog fields that may be edited now.
    has_catalog_fields = False

    def get_queryset(self, request):
        queryset = super().get_queryset(request)
        if any(field.name == "last_seen_release" for field in self.model._meta.fields):
            queryset = queryset.annotate(
                in_latest=ExpressionWrapper(
                    Q(last_seen_release_id=Subquery(_latest_release())),
                    output_field=BooleanField(),
                )
            )
        return queryset

    @admin.display(boolean=True, description="In latest export")
    def in_latest_release(self, obj) -> bool:
        return bool(getattr(obj, "in_latest", False))

    def has_module_permission(self, request):
        return admin_access.can_view(request)

    def has_view_permission(self, request, obj=None):
        return admin_access.can_view(request)

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return self.has_catalog_fields and admin_access.can_edit_catalog_fields(request)

    def has_delete_permission(self, request, obj=None):
        return admin_access.can_delete(request)

    def get_readonly_fields(self, request, obj=None):
        editable = CATALOG_FIELDS if self.has_catalog_fields else ()
        names = [f.name for f in self.model._meta.fields if f.name not in editable]
        names += [f.name for f in self.model._meta.many_to_many]
        return [*names, *self.readonly_display]

    #: Computed fields shown on the change page.
    readonly_display: tuple[str, ...] = ()


class ReadOnlyInline(admin.TabularInline):
    extra = 0
    can_delete = False
    show_change_link = True

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_view_permission(self, request, obj=None):
        return admin_access.can_view(request)


class LocationInline(ReadOnlyInline):
    model = Location
    fields = ("slug", "title", "active", "sort_order")


class AdventureInline(ReadOnlyInline):
    model = Adventure
    fk_name = "location"
    fields = ("slug", "title", "age_bands", "active", "sort_order")
    verbose_name_plural = "adventures owned by this Place"


class AreaInline(ReadOnlyInline):
    """A Place's 3D Area, if it has one (at most one, ADR-041). Edited on the 3D Area page."""

    model = WorldRegion
    fields = ("region_id", "title", "status")
    verbose_name = "3D Area"
    verbose_name_plural = "3D Area (at most one; a Place is valid without one)"


class StepInline(ReadOnlyInline):
    model = AdventureStep
    fields = ("position", "step_id", "step_type", "objective_ids")
    show_change_link = False


class LocationAssetInline(ReadOnlyInline):
    model = LocationAsset
    fields = ("position", "asset")
    show_change_link = False
    verbose_name = "scene asset"
    verbose_name_plural = "scene assets (ids only; placement is LAI-0805)"


@admin.register(World)
class WorldAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    has_catalog_fields = True
    list_display = (
        "slug",
        "title",
        "is_home",
        "active",
        "sort_order",
        "location_count",
        "in_latest_release",
    )
    list_display_links = ("slug", "title")
    list_filter = ("active", "is_home", InLatestReleaseFilter)
    search_fields = ("slug", "title", "description")
    inlines = [LocationInline]
    readonly_display = ("in_latest_release",)

    def get_queryset(self, request):
        return (
            super().get_queryset(request).annotate(location_total=Count("locations", distinct=True))
        )

    @admin.display(description="Places", ordering="location_total")
    def location_count(self, obj) -> int:
        return obj.location_total


@admin.register(Location)
class LocationAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    has_catalog_fields = True
    list_display = (
        "slug",
        "title",
        "world",
        "active",
        "sort_order",
        "area",
        "adventure_count",
        "asset_count",
        "in_latest_release",
    )
    list_filter = ("world", "active", InLatestReleaseFilter)
    search_fields = ("slug", "title", "description", "skills")
    list_select_related = ("world",)
    inlines = [AreaInline, AdventureInline, LocationAssetInline]
    readonly_display = ("in_latest_release",)

    def get_queryset(self, request):
        return (
            super()
            .get_queryset(request)
            .annotate(
                adventure_total=Count("adventures", distinct=True),
                asset_total=Count("asset_links", distinct=True),
            )
        )

    @admin.display(description="Adventures", ordering="adventure_total")
    def adventure_count(self, obj) -> int:
        return obj.adventure_total

    @admin.display(description="3D Area")
    def area(self, obj) -> str:
        region = obj.regions.first()
        return f"{region.region_id} ({region.get_status_display()})" if region else "None yet"

    @admin.display(description="Scene assets", ordering="asset_total")
    def asset_count(self, obj) -> int:
        return obj.asset_total


@admin.register(Adventure)
class AdventureAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    has_catalog_fields = True
    list_display = (
        "slug",
        "title",
        "location_slug",
        "world",
        "age_bands",
        "version",
        "active",
        "sort_order",
        "in_latest_release",
    )
    list_filter = ("world", "location", "active", "skill_domain", InLatestReleaseFilter)
    search_fields = ("slug", "title", "location_slug")
    list_select_related = ("world", "location")
    inlines = [StepInline]
    readonly_display = ("launch_points", "scene_assets", "in_latest_release")

    @admin.display(description="Launch points in its Place's 3D Area")
    def launch_points(self, obj) -> str:
        points = obj.launch_points.select_related("region").order_by("region", "sort_order")
        return (
            ", ".join(
                f"{p.region.region_id}/{p.launch_id} on {p.entity_id} ({p.get_status_display()})"
                for p in points
            )
            or "None (started from the Place page only)"
        )

    @admin.display(description="Scene assets of its Place")
    def scene_assets(self, obj) -> str:
        if obj.location_id is None:
            return "No Place record (story-only place)"
        ids = obj.location.asset_links.order_by("position").values_list(
            "asset__asset_id", flat=True
        )
        return ", ".join(ids) or "None"


@admin.register(AdventureStep)
class AdventureStepAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    list_display = ("adventure", "position", "step_id", "step_type", "in_latest_release")
    list_filter = ("step_type", "adventure__world", InLatestReleaseFilter)
    search_fields = ("step_id", "adventure__slug")
    list_select_related = ("adventure",)


@admin.register(Quest)
class QuestAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    has_catalog_fields = True
    list_display = (
        "slug",
        "title",
        "world",
        "giver_npc_id",
        "active",
        "sort_order",
        "in_latest_release",
    )
    list_filter = ("world", "active", InLatestReleaseFilter)
    search_fields = ("slug", "title", "giver_npc_id")
    list_select_related = ("world",)
    readonly_display = ("in_latest_release",)
    actions = ["assemble_draft"]

    def has_assemble_permission(self, request):
        """Deny by default: active staff with the content EDIT permission (LAI-AI-07)."""
        from apps.quests.assembly import may_assemble

        return may_assemble(getattr(request, "user", None))

    @admin.action(
        description="Assemble a draft variant (AI-07; an administrator publishes it)",
        permissions=["assemble"],
    )
    def assemble_draft(self, request, queryset):
        """One draft revision per selected quest (OD-29). Never publishes."""
        from apps.quests import assembly

        quests = list(queryset.order_by("slug")[: assembly.MAX_PER_ACTION + 1])
        if len(quests) > assembly.MAX_PER_ACTION:
            self.message_user(
                request,
                f"Select at most {assembly.MAX_PER_ACTION} quests to assemble at once.",
                messages.WARNING,
            )
            return
        for quest in quests:
            try:
                draft = assembly.assemble(quest, user=request.user)
            except authoring.NotPermitted:
                raise PermissionDenied from None
            except assembly.AssemblyRefused as refused:
                self.message_user(
                    request, f"{quest.slug}: no draft made ({refused.code}).", messages.WARNING
                )
                continue
            self.message_user(
                request,
                f"{quest.slug}: draft {draft.number} made for review; it is not published.",
                messages.SUCCESS,
            )


@admin.register(Story)
class StoryAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    has_catalog_fields = True
    list_display = (
        "slug",
        "title",
        "entry_chapter_id",
        "active",
        "sort_order",
        "in_latest_release",
    )
    list_filter = ("active", InLatestReleaseFilter)
    search_fields = ("slug", "title")
    readonly_display = ("in_latest_release", "linked_adventures", "linked_quests")

    @admin.display(description="Adventures in this story")
    def linked_adventures(self, obj):
        return ", ".join(obj.adventures.values_list("slug", flat=True)) or "none"

    @admin.display(description="Quests that solve them")
    def linked_quests(self, obj):
        return ", ".join(obj.related_quests().values_list("slug", flat=True)) or "none"


def _has_perm(request, name: str) -> bool:
    has_perm = getattr(getattr(request, "user", None), "has_perm", None)
    return bool(has_perm and has_perm(name))


class AssetVersionInline(ReadOnlyInline):
    """A definition's versions, newest first; each links to its own page (LAI-2200)."""

    model = AssetVersion
    fields = ("number", "status", "format", "size_bytes", "published_at", "preview")
    readonly_fields = fields
    ordering = ("-number",)
    verbose_name_plural = "versions (upload, publish and retire on the Asset versions page)"

    def has_view_permission(self, request, obj=None):
        return admin_access.can_view(request) and _has_perm(request, "assets.view_assetversion")

    @admin.display(description="3D preview")
    def preview(self, obj):
        return asset_preview.link_for(obj)


# Django-owned display fields, editable on every definition by `catalog.change_contentasset`.
DEFINITION_FIELDS = ("display_name", "description", "category", "tags")
# Content fields an administrator owns only on definitions made in Django.
DJANGO_CONTENT_FIELDS = ("kind", "clips")
ADD_FIELDS = ("asset_id", "kind", "category", "display_name", "description", "tags", "clips")


@admin.register(ContentAsset)
class ContentAssetAdmin(CatalogModelAdmin):
    """Asset definitions (LAI-2200, ADR-035): viewable by every staff role, created and edited with
    the `catalog` asset permissions, retired with `assets.retire_assetversion`, never deleted."""

    list_display = (
        "asset_id",
        "display_name",
        "kind",
        "category",
        "status",
        "origin",
        "default_version_number",
        "used_by",
        "in_latest_release",
    )
    list_filter = ("status", "origin", "category", "kind", InLatestReleaseFilter)
    search_fields = ("asset_id", "display_name", "description", "tags", "bundled_path")
    list_select_related = ("default_version",)
    readonly_display = ("used_by", "default_version_number", "preview_link", "usage_panel")
    inlines = [AssetVersionInline]
    actions = ["retire_assets", "reactivate_assets"]

    def has_add_permission(self, request, obj=None):
        return admin_access.can_view(request) and _has_perm(request, "catalog.add_contentasset")

    def has_change_permission(self, request, obj=None):
        return admin_access.can_view(request) and _has_perm(request, "catalog.change_contentasset")

    def has_delete_permission(self, request, obj=None):
        return False  # a definition is retired, never deleted (versions PROTECT it anyway)

    def has_retire_permission(self, request):
        return admin_access.can_view(request) and _has_perm(request, "assets.retire_assetversion")

    def get_inlines(self, request, obj):
        return self.inlines if obj is not None else []  # a new definition has no versions

    def get_fields(self, request, obj=None):
        if obj is None:
            return ADD_FIELDS
        return super().get_fields(request, obj)

    def get_readonly_fields(self, request, obj=None):
        everything = super().get_readonly_fields(request, obj)
        if not asset_preview.can_preview(request.user):
            everything = [name for name in everything if name != "preview_link"]
        if obj is None:  # the add form, for those who may add; otherwise nothing is editable
            return () if self.has_add_permission(request) else everything
        if not self.has_change_permission(request, obj):
            return everything
        editable = set(DEFINITION_FIELDS)
        if obj.origin == AssetOrigin.DJANGO:
            editable |= set(DJANGO_CONTENT_FIELDS)
        return [name for name in everything if name not in editable]

    def get_fieldsets(self, request, obj=None):
        fieldsets = super().get_fieldsets(request, obj)
        if obj is None:
            return fieldsets
        main = [name for name in fieldsets[0][1]["fields"] if name != "usage_panel"]
        return [(fieldsets[0][0], {**fieldsets[0][1], "fields": main}), *fieldsets[1:]] + [
            ("Used by", {"fields": ["usage_panel"]})
        ]

    def get_form(self, request, obj=None, change=False, **kwargs):
        form = super().get_form(request, obj, change=change, **kwargs)
        if obj is None:

            class DjangoDefinitionForm(form):
                def __init__(self, *args, **form_kwargs):
                    super().__init__(*args, **form_kwargs)
                    # Set before validation so `ContentAsset.clean` checks a Django definition.
                    self.instance.origin = AssetOrigin.DJANGO

            return DjangoDefinitionForm
        return form

    def save_model(self, request, obj, form, change):
        if not change:
            obj.origin = AssetOrigin.DJANGO
            obj.created_by = request.user
        super().save_model(request, obj, form, change)

    @admin.display(description="Default version", ordering="default_version__number")
    def default_version_number(self, obj) -> str:
        return f"v{obj.default_version.number}" if obj.default_version_id else "None"

    @admin.display(description="3D preview")
    def preview_link(self, obj):
        """The default version, else the newest version that can be previewed (AM-10)."""
        version = obj.default_version or (
            obj.versions.filter(status__in=asset_preview.PREVIEWABLE).order_by("-number").first()
            or obj.versions.order_by("-number").first()
        )
        return asset_preview.link_for(version)

    def get_queryset(self, request):
        # The latest release for `used_by`, in this query rather than once per listed row.
        latest = ContentRelease.objects.order_by(*scene_usage.NEWEST_FIRST)
        return (
            super()
            .get_queryset(request)
            .annotate(
                latest_release_pk=Subquery(latest.values("pk")[:1]),
                latest_without_place=Subquery(
                    latest.values(f"report__{SCENE_ASSETS_WITHOUT_PLACE}")[:1]
                ),
            )
        )

    @admin.display(description="Used by shipped scenes")
    def used_by(self, obj) -> str:
        if not hasattr(obj, "latest_release_pk"):  # not from get_queryset: ask once
            latest = scene_usage.latest_release()
        elif obj.latest_release_pk is None:  # nothing imported yet
            latest = None
        else:
            latest = scene_usage.LatestRelease(obj.latest_release_pk, obj.latest_without_place)
        usages = scene_usage.shipped_scene_usages(obj, latest)
        return "; ".join(usage.short for usage in usages) or "No shipped scene"

    @admin.display(description="Used by")
    def usage_panel(self, obj):
        """Every registered usage source, grouped by what it means for retiring (W2-5).

        Read-only. A failed source gets a fixed sentence, never exception text."""
        from apps.assets.dependencies import usages_by_source

        if obj is None or obj.pk is None:
            return ""
        entries = usages_by_source(obj)
        groups = (
            ("Blocks retirement", lambda u: u.blocks_retirement),
            ("Informational", lambda u: not u.blocks_retirement and not u.historical),
            ("Historical", lambda u: not u.blocks_retirement and u.historical),
        )
        parts = []
        for title, chosen in groups:
            rows = [(u.source, u) for e in entries for u in e.usages if chosen(u)]
            if not rows:
                continue
            parts.append(
                format_html(
                    "<h4>{}</h4><ul>{}</ul>",
                    title,
                    format_html_join(
                        "",
                        "<li>{}: {} <code>{}</code></li>",
                        (
                            (
                                source,
                                format_html('<a href="{}">{}</a>', u.admin_url, u.label)
                                if u.admin_url
                                else u.label,
                                u.code or "-",
                            )
                            for source, u in rows
                        ),
                    ),
                )
            )
        failed = [e.source for e in entries if e.failed]
        if failed:
            parts.append(
                format_html_join(
                    "",
                    "<p><strong>The {} check failed, so retiring this asset will be refused "
                    "until it works. Ask a developer to check the server log.</strong></p>",
                    ((source,) for source in failed),
                )
            )
        empty = [e.source for e in entries if not e.usages and not e.failed]
        if empty:
            parts.append(format_html("<p>No usages from: {}</p>", ", ".join(empty)))
        return format_html_join("", "{}", ((part,) for part in parts)) if parts else "No sources"

    @admin.action(description="Retire selected assets", permissions=["retire"])
    def retire_assets(self, request, queryset):
        from apps.assets.dependencies import unverified_checks, unverified_message
        from apps.assets.services import AssetActionRefused, retire_asset

        count = 0
        for asset in queryset:
            # Shipped scenes never block retirement (GE-247); they are listed so staff see it.
            try:
                scenes = [u for u in scene_usage.shipped_scene_usages(asset) if u.current]
            except Exception:
                # Not swallowed: the same failure reaches the registry below, which logs it
                # (ids only) and reports it through unverified_checks, so staff get one warning.
                scenes = []
            try:
                with unverified_checks() as unverified:
                    retire_asset(asset)
            except AssetActionRefused as refused:  # a retirement guard objected (LAI-NPC-036)
                self.message_user(request, f"{asset.asset_id}: {refused.message}", messages.ERROR)
                continue
            self.log_change(request, asset, "Retired the asset.")
            count += 1
            if unverified:
                self.message_user(
                    request, f"{asset.asset_id}: {unverified_message(unverified)}", messages.WARNING
                )
            if scenes:
                self.message_user(
                    request,
                    f"{asset.asset_id} is still used by shipped scene(s) "
                    f"{', '.join(usage.short for usage in scenes)}. "
                    f"{scene_usage.retirement_note(asset)}",
                    messages.WARNING,
                )
        if count:
            self.message_user(request, f"Retired {count} asset(s).", messages.SUCCESS)

    @admin.action(description="Reactivate selected retired assets", permissions=["retire"])
    def reactivate_assets(self, request, queryset):
        from apps.assets.services import AssetActionRefused, reactivate_asset

        count = 0
        for asset in queryset:
            try:
                reactivate_asset(asset)
            except AssetActionRefused as refused:
                self.message_user(request, f"{asset.asset_id}: {refused.message}", messages.ERROR)
            else:
                self.log_change(request, asset, "Reactivated the asset.")
                count += 1
        if count:
            self.message_user(request, f"Reactivated {count} asset(s).", messages.SUCCESS)


@admin.register(ContentRelease)
class ContentReleaseAdmin(CatalogModelAdmin):
    list_display = ("content_digest", "schema_version", "export_tool", "imported_at")
    search_fields = ("content_digest",)


@admin.register(LearningObjective)
class LearningObjectiveAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    list_display = ("code", "domain", "title", "in_latest_release")
    list_filter = ("domain", InLatestReleaseFilter)
    search_fields = ("code", "title")


@admin.register(NpcDefinition)
class NpcDefinitionAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    has_catalog_fields = True
    list_display = (
        "npc_id",
        "display_name",
        "home_location_slug",
        "active",
        "sort_order",
        "in_latest_release",
    )
    list_filter = ("active", "home_location", InLatestReleaseFilter)
    search_fields = ("npc_id", "display_name", "home_location_slug")
    list_select_related = ("home_location",)
    readonly_display = ("in_latest_release",)


@admin.register(CollectibleSet)
class CollectibleSetAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    list_display = ("set_id", "display_name", "completion_item", "in_latest_release")
    list_filter = (InLatestReleaseFilter,)
    search_fields = ("set_id", "display_name")
    list_select_related = ("completion_item",)


@admin.register(ItemDefinition)
class ItemDefinitionAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    list_display = (
        "item_id",
        "display_name",
        "category",
        "rarity",
        "collectible_set",
        "hidden",
        "in_latest_release",
    )
    list_filter = ("category", "rarity", "hidden", InLatestReleaseFilter)
    search_fields = ("item_id", "display_name")
    list_select_related = ("collectible_set",)


@admin.register(RewardRule)
class RewardRuleAdmin(AuthoredContentAdminMixin, CatalogModelAdmin):
    list_display = ("rule_id", "message", "in_latest_release")
    list_filter = (InLatestReleaseFilter,)
    search_fields = ("rule_id",)
