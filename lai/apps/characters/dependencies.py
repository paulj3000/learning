"""Which appearances and parts use an asset (CAE; #246 dependency registry, ADR-097).

A PUBLISHED part, or a PUBLISHED appearance's base model, is what children are served, so
retiring that asset, or the exact version it is served (pinned, or the asset's default when
unpinned), is refused with a message naming the item. A draft or in-review row is reported but
never blocks; an archived one is historical. Registered from `CharactersConfig.ready()`.
"""

from __future__ import annotations

from django.db.models import Q

from .models import AppearanceDefinition, AppearancePart, RigVersion

SOURCE = "characters"
REFUSAL_CODE = "cae_content_in_use"
PUBLISHED = "PUBLISHED"
ARCHIVED = "ARCHIVED"


def _served(asset, version, pinned_field: str | None):
    """Filter for rows that serve `version` (None: the whole asset)."""
    if version is None:
        return Q()
    if pinned_field is None:
        return Q(base_asset__default_version=version)
    return Q(**{pinned_field: version}) | Q(
        **{f"{pinned_field}__isnull": True, "asset__default_version": version}
    )


def usages(asset, version=None):
    from django.urls import NoReverseMatch, reverse

    from apps.assets.dependencies import Usage

    def url(name: str, pk) -> str:
        try:
            return reverse(f"admin:characters_{name}_change", args=[pk])
        except NoReverseMatch:
            return ""

    found = []
    parts = AppearancePart.objects.filter(asset=asset).filter(
        _served(asset, version, "asset_version")
    )
    for part in parts.order_by("key"):
        live = part.status == PUBLISHED
        found.append(
            Usage(
                SOURCE,
                REFUSAL_CODE if live else "",
                f"Appearance part {part.key} ({part.status.lower()})",
                blocks_retirement=live,
                historical=part.status == ARCHIVED,
                admin_url=url("appearancepart", part.pk),
                details={"part": part.key},
            )
        )
    bases = AppearanceDefinition.objects.filter(base_asset=asset).filter(
        _served(asset, version, None)
    )
    for appearance in bases.order_by("key"):
        live = appearance.status == PUBLISHED
        found.append(
            Usage(
                SOURCE,
                REFUSAL_CODE if live else "",
                f"Appearance {appearance.key} ({appearance.status.lower()}, base model)",
                blocks_retirement=live,
                historical=appearance.status == ARCHIVED,
                admin_url=url("appearancedefinition", appearance.pk),
                details={"appearance": appearance.key},
            )
        )
    # An APPROVED rig version whose clips come from this library asset is what the runtime loads.
    if version is None or asset.default_version_id == version.pk:
        rigs = RigVersion.objects.filter(spec__clips__library_ref=asset.asset_id).select_related(
            "rig"
        )
        for rig in rigs.order_by("rig__key", "version"):
            live = rig.status == "APPROVED"
            found.append(
                Usage(
                    SOURCE,
                    REFUSAL_CODE if live else "",
                    f"Rig {rig.rig.key} v{rig.version} ({rig.status.lower()}, shared clips)",
                    blocks_retirement=live,
                    historical=rig.status == ARCHIVED,
                    admin_url=url("rigversion", rig.pk),
                    details={"rig": rig.rig.key, "version": rig.version},
                )
            )
    return found


def register_usage_provider() -> None:
    from apps.assets.dependencies import CheckClass
    from apps.assets.dependencies import register_usage_provider as register

    # Authoritative: a failed check could hide a published look that still uses the asset.
    register(SOURCE, usages, check_class=CheckClass.AUTHORITATIVE)
