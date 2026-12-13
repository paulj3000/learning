"""Published-asset resolution (LAI-2200 AM-6; `docs/ASSET_LIBRARY.md` sections 7 and 9).

A reference is `asset-id` (the definition's default version) or `asset-id@n` (pinned). Only
published data leaves this module: never drafts, validation reports, storage keys or who uploaded
what. Two queries per call whatever the number of references.
"""

import re
from functools import reduce
from operator import or_

from django.db.models import Q

from apps.catalog.models import AssetStatus, ContentAsset

from . import image_profiles, materials
from .collision import profile_for, runtime_collision
from .delivery import deliver, ttl
from .formats import KIND_FAMILY, MODEL
from .licences import quarantine_reason
from .models import AssetVersion, VersionStatus

REFERENCE = re.compile(r"^(?P<id>[a-z0-9]+(?:-[a-z0-9]+)*)(?:@(?P<number>[1-9][0-9]{0,5}))?$")
MAX_REFERENCES = 100


class BadReferences(ValueError):
    pass


def parse_references(raw: str) -> list[tuple[str, str, int | None]]:
    """`"a,b@2"` to `[("a", "a", None), ("b@2", "b", 2)]`, deduplicated, order kept."""
    parts = [part.strip() for part in (raw or "").split(",") if part.strip()]
    if not parts:
        raise BadReferences("Give at least one asset id in `ids`.")
    parts = list(dict.fromkeys(parts))
    if len(parts) > MAX_REFERENCES:
        raise BadReferences(f"At most {MAX_REFERENCES} asset ids per request.")
    references = []
    for part in parts:
        match = REFERENCE.fullmatch(part)
        if not match:
            raise BadReferences("Asset ids are lowercase words joined by hyphens, optionally @n.")
        number = match.group("number")
        references.append((part, match.group("id"), int(number) if number else None))
    return references


def resolve(references: list[tuple[str, str, int | None]]) -> list[dict]:
    ids = {asset_id for _ref, asset_id, _n in references}
    assets = {
        asset.asset_id: asset
        for asset in ContentAsset.objects.filter(asset_id__in=ids)
        .select_related("default_version")
        .prefetch_related("collision_profiles", "image_profiles")
    }
    _add_material_maps(assets)
    pins = {(asset_id, n) for _ref, asset_id, n in references if n is not None}
    pinned: dict[tuple[str, int], AssetVersion] = {}
    if pins:
        condition = reduce(or_, (Q(asset__asset_id=a, number=n) for a, n in pins))
        for version in AssetVersion.objects.filter(
            condition, status__in=[VersionStatus.PUBLISHED, VersionStatus.RETIRED]
        ).select_related("asset"):
            pinned[(version.asset.asset_id, version.number)] = version
    return [
        _material_entry(ref, assets[asset_id], assets)
        if asset_id in assets and assets[asset_id].kind == materials.KIND
        else _entry(ref, asset_id, number, assets.get(asset_id), pinned)
        for ref, asset_id, number in references
    ]


def _add_material_maps(assets: dict) -> None:
    """Load the texture assets the requested materials name, so their entries can be inlined
    (LAI-ENV-02). One query for the definitions, one for the textures."""
    wanted = [asset for asset in assets.values() if asset.kind == materials.KIND]
    if not wanted:
        return
    from .models import MaterialDefinition

    definitions = {
        row.asset_id: row
        for row in MaterialDefinition.objects.filter(asset__in=wanted).select_related(
            "published_revision"
        )
    }
    textures = {tid for row in definitions.values() for tid in row.texture_asset_ids}
    missing = textures - set(assets)
    for asset in (
        ContentAsset.objects.filter(asset_id__in=missing)
        .select_related("default_version")
        .prefetch_related("collision_profiles", "image_profiles")
    ):
        assets[asset.asset_id] = asset
    for asset in wanted:
        asset._material = definitions.get(asset.pk)


def _material_entry(ref: str, asset, assets: dict) -> dict:
    definition = getattr(asset, "_material", None)
    images = {}
    for texture_id in getattr(definition, "texture_asset_ids", None) or []:
        texture = assets.get(texture_id)
        if texture is not None and texture.kind != materials.KIND:
            images[texture_id] = _entry(texture_id, texture_id, None, texture, {})
    return materials.resolved_entry(ref, asset, definition, images)


def _entry(ref, asset_id, number, asset, pinned) -> dict:
    entry = _delivery_entry(ref, asset_id, number, asset, pinned)
    if asset is not None and entry["status"] in ("resolved", "unavailable"):
        # Collision applies wherever the asset is drawn, bundled fallback included (collision.py).
        version = entry.pop("_version", None) or (asset.default_version if number is None else None)
        if entry.get("family", "model") == "model":
            _attach_collision(entry, asset, version)
    elif asset is not None and _retired_but_shipped_model(asset):
        # A retired asset the app still ships keeps drawing its bundled model, so it keeps the
        # collision of its default version: retiring it never makes a bundled model walk-through.
        # A pinned ref (`id@n`) gets the default version's profile too; shipped scenes never pin.
        _attach_collision(entry, asset, asset.default_version)
    entry.pop("_version", None)
    return entry


def _attach_collision(entry: dict, asset, version) -> None:
    collision = runtime_collision(profile_for(asset, version), version)
    if collision is not None:
        entry["collision"] = collision


def _retired_but_shipped_model(asset) -> bool:
    """A retired 3D asset whose bundled model the app still draws (its `bundled_path`). A retired
    version of an asset that is still live is not covered: it keeps no collision, as before."""
    return (
        asset.status == AssetStatus.RETIRED
        and bool(asset.bundled_path)
        and KIND_FAMILY.get(asset.kind) == MODEL
    )


def _delivery_entry(ref, asset_id, number, asset, pinned) -> dict:
    base = {"ref": ref, "id": asset_id}
    if asset is None:
        return {**base, "status": "unavailable"}
    if asset.status == AssetStatus.RETIRED:
        return {**base, "status": "retired"}
    if quarantine_reason(asset_id) is not None:
        # Quarantined (`licences.QUARANTINED`, ASSET-QUAR-01): no URL, even for a version
        # published before the quarantine. `unavailable` is the status every client already
        # falls back on (its bundled model or a placeholder), so nothing new crosses the API.
        return {**base, "status": "unavailable"}
    version = pinned.get((asset_id, number)) if number is not None else asset.default_version
    if version is None or version.status not in (VersionStatus.PUBLISHED, VersionStatus.RETIRED):
        return {**base, "status": "unavailable"}
    if version.status == VersionStatus.RETIRED:
        return {**base, "status": "retired"}
    delivery = deliver(version)
    entry = {
        **base,
        "_version": version,
        "status": "resolved",
        "kind": asset.kind,
        "category": asset.category,
        "version": version.number,
        "versionId": str(version.version_id),
        "sha256": version.sha256,
        "family": version.family,
        "format": version.format,
        "contentType": version.content_type,
        "sizeBytes": version.size_bytes,
        "url": delivery.url,
        "urlExpiresAt": delivery.expires_iso,
        "clips": list(version.clips),
        "dimensions": version.dimensions,
        "cache": {"key": f"{asset_id}@{version.version_id}", "immutable": True, "ttl": ttl()},
    }
    if version.family != "model":
        entry["media"] = _media(version)
    if version.family == "image":
        profile = image_profiles.profile_for(asset, version)
        if profile is not None:
            entry["render"] = image_profiles.render_block(profile, version)
    return entry


# The public facts a client needs to use an image or a sound; nothing else from the metadata.
_MEDIA_FIELDS = {
    # `hasAlpha` and `colourModel` (LAI-ENV-02) are null for versions uploaded before they were
    # recorded; published metadata is never rewritten.
    "image": ("width", "height", "hasAlpha", "colourModel"),
    "audio": ("durationSeconds", "sampleRate", "channels"),
}


def _media(version) -> dict:
    return {name: version.metadata.get(name) for name in _MEDIA_FIELDS[version.family]}
