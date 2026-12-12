"""Legacy image licence report (LAI-ENV-02a, Trello #283; owner decision D-3, 2026-11-28).

Read only. One row per image version that has no verified, permitted licence by the rules in
`apps.assets.licences` (the same rules that gate an environmental image's publish), with where
it is used according to the dependency registry. It writes no row and no object, and it never
changes a licence: back-filling is a new version with provenance (`docs/ENVIRONMENT_ASSETS.md`,
"Legacy licence back-fill runbook").

Reason codes, in the order `licences.licence_problem` checks them:

- `no_provenance`: the version has no `metadata.provenance` record at all;
- `unconfirmed`: a record exists but `licenceStatus` is not `confirmed`;
- `no_licence_id`: confirmed, but no licence id is recorded;
- `attribution`: an attribution licence such as CC-BY (barred by ADR-028 for now);
- `not_permitted`: a licence id that is not on `licences.PERMITTED`.
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

from .dependencies import usages_by_source
from .formats import FORMATS, IMAGE
from .licences import ATTRIBUTION_PREFIXES, PERMITTED, licence_problem
from .models import AssetVersion

IMAGE_FORMATS = tuple(name for name, info in FORMATS.items() if info.family == IMAGE)
REASONS = ("no_provenance", "unconfirmed", "no_licence_id", "attribution", "not_permitted")


def licence_reason(version) -> str | None:
    """The reason code for `version`, or None when its licence is verified and permitted.

    Mirrors `licences.licence_problem` (a test holds the two together)."""
    record = (getattr(version, "metadata", None) or {}).get("provenance")
    if not isinstance(record, dict) or not record:
        return "no_provenance"
    licence = str(record.get("licenceId") or "").strip()
    if record.get("licenceStatus") != "confirmed":
        return "unconfirmed"
    if not licence:
        return "no_licence_id"
    if licence.upper().startswith(ATTRIBUTION_PREFIXES):
        return "attribution"
    if licence not in PERMITTED:
        return "not_permitted"
    return None


def _usage_rows(entries, scope: str) -> tuple[list[dict[str, Any]], list[str]]:
    usages, failed = [], []
    for entry in entries:
        if entry.failed:
            failed.append(entry.source)
        usages += [
            {
                "scope": scope,
                "source": u.source,
                "label": u.label,
                "blocksRetirement": u.blocks_retirement,
                "historical": u.historical,
            }
            for u in entry.usages
        ]
    return usages, failed


def audit_image_licences(*, statuses: list[str] | None = None) -> Iterator[dict[str, Any]]:
    """One row per image version (oldest first) whose licence is not verified and permitted.

    A row: `asset_id`, `version`, `status`, `format`, `is_default`, `environmental` (the asset
    has an image profile, so D-3 already gates its publishes), `licence_status` and `licence_id`
    as recorded ("" when absent), `reason` (see `REASONS`), `problem` (staff-readable), `usages`
    and `failed_sources`.

    `usages` are the version's own (pinned) usages, scope `version`; on the default version they
    are followed by the asset's usages, scope `asset`, because an unpinned reference resolves to
    the default. `in_use` is true when there is any non-historical usage, or when a source's
    check failed (fail closed, like the retirement guard). Usage labels are content ids and
    slugs, never child data. Nothing is written."""
    versions = AssetVersion.objects.filter(format__in=IMAGE_FORMATS).select_related("asset")
    if statuses:
        versions = versions.filter(status__in=statuses)
    asset_cache: dict[int, tuple[list[dict[str, Any]], list[str]]] = {}
    environmental: dict[int, bool] = {}
    for version in versions.order_by("created_at", "pk").iterator():
        reason = licence_reason(version)
        if reason is None:
            continue
        asset = version.asset
        is_default = asset.default_version_id == version.pk
        usages, failed = _usage_rows(usages_by_source(asset, version), "version")
        if is_default:
            if asset.pk not in asset_cache:
                asset_cache[asset.pk] = _usage_rows(usages_by_source(asset), "asset")
            asset_usages, asset_failed = asset_cache[asset.pk]
            usages = usages + asset_usages
            failed = sorted(set(failed) | set(asset_failed))
        if asset.pk not in environmental:
            environmental[asset.pk] = asset.image_profiles.exists()
        record = (version.metadata or {}).get("provenance")
        record = record if isinstance(record, dict) else {}
        yield {
            "asset_id": asset.asset_id,
            "version": version.number,
            "status": version.status,
            "format": version.format,
            "is_default": is_default,
            "environmental": environmental[asset.pk],
            "licence_status": str(record.get("licenceStatus") or ""),
            "licence_id": str(record.get("licenceId") or "").strip(),
            "reason": reason,
            "problem": licence_problem(version),
            "in_use": bool(failed) or any(not u["historical"] for u in usages),
            "usages": usages,
            "failed_sources": failed,
        }


def count_image_versions(*, statuses: list[str] | None = None) -> int:
    versions = AssetVersion.objects.filter(format__in=IMAGE_FORMATS)
    if statuses:
        versions = versions.filter(status__in=statuses)
    return versions.count()
