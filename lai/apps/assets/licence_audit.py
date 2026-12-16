"""Licence reports: legacy images (LAI-ENV-02a, Trello #283; owner decision D-3, 2026-11-28),
and models and audio (ASSET-LIC-02; owner decision D-LIC-3, 2026-12-07).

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

Models and audio (ASSET-LIC-02) add one code, checked first:

- `quarantined`: the asset is on `licences.QUARANTINED` (ASSET-LIC-01, D-LIC-2), so no version
  of it publishes whatever its licence record says.

Release evidence (OD-7, owner answer to D20, 2026-12-12) is a separate, report-only check:

- `no_archived_evidence`: the provenance record lacks one of the OD-7 items: the source URL,
  the creator, the licence id, the date obtained (`obtainedOn`, an ISO date) or where the
  archived licence evidence is kept (`licenceEvidenceArchive`). The asset name is the asset id.

It is reported beside `reason` (`evidence_reason`, `evidence_missing`), never through
`gate_reason`. The release runbook's manual step reads `asset_licence_audit --declared
--release-evidence`.

Publishing is gated (owner decision D-H1, 2026-12-16, which supersedes the report-only scope of
D-LIC-3 and OD-7 for publication): `publish_problem` is the one rule `licences.publish_refusal`
applies to a version of every family. It refuses a quarantined asset, any `REASONS` code, and
incomplete evidence (`publish_evidence_missing`: the OD-7 fields for a third-party licence;
`ORIGINAL_EVIDENCE_FIELDS` for `original`). The upload warnings (`licence_gate_findings`) and
the reports here still refuse nothing themselves; they say in advance what the gate will refuse.
"""

from __future__ import annotations

import datetime
from collections.abc import Iterable, Iterator
from types import SimpleNamespace
from typing import Any

from .dependencies import usages_by_source
from .formats import AUDIO, FORMATS, IMAGE, MODEL
from .licences import ATTRIBUTION_PREFIXES, PERMITTED, licence_problem, quarantine_reason
from .models import AssetVersion

IMAGE_FORMATS = tuple(name for name, info in FORMATS.items() if info.family == IMAGE)
REASONS = ("no_provenance", "unconfirmed", "no_licence_id", "attribution", "not_permitted")
#: The families the report-only gate covers (ASSET-LIC-02), and their reason codes.
GATED_FAMILIES = (MODEL, AUDIO)
GATE_REASONS = ("quarantined", *REASONS)
#: `declared_pack_rows`' family for a quarantined asset no pack declares (any family).
QUARANTINED_ROW_FAMILY = "asset"
#: OD-7 release evidence (report only): the reason code and the provenance keys it needs.
EVIDENCE_REASON = "no_archived_evidence"
EVIDENCE_FIELDS = ("sourceUrl", "author", "licenceId", "obtainedOn", "licenceEvidenceArchive")


def evidence_missing(record: dict | None, as_of: datetime.date | None = None) -> list[str]:
    """The OD-7 provenance keys `record` lacks (`EVIDENCE_FIELDS` order). `obtainedOn` counts
    as missing unless it is an ISO date (YYYY-MM-DD) no later than `as_of` (default today).
    `as_of` is the only input that is not code or data, so a release check that names it is
    reproducible: the same commit, data and date give the same answer."""
    record = record if isinstance(record, dict) else {}
    as_of = as_of or datetime.date.today()
    missing = [key for key in EVIDENCE_FIELDS if not str(record.get(key) or "").strip()]
    obtained = str(record.get("obtainedOn") or "").strip()
    if obtained:
        try:
            if datetime.date.fromisoformat(obtained) > as_of:
                missing.append("obtainedOn")
        except ValueError:
            missing.append("obtainedOn")
    return [key for key in EVIDENCE_FIELDS if key in missing]


#: D-H1 (owner decision, 2026-12-16): what complete evidence means for a version made for this
#: project (`licenceId` `original`). It has no third-party source page or licence text to
#: archive, so it needs who made it (`author`) and the recorded statement of how it was made and
#: who confirmed that (`ownerConfirmation`). An `obtainedOn` it does record must still be a past
#: ISO date. Every other licence (third-party: CC0-1.0, OFL-1.1, proprietary) needs all of
#: `EVIDENCE_FIELDS` (OD-7).
ORIGINAL_LICENCE = "original"
ORIGINAL_EVIDENCE_FIELDS = ("author", "ownerConfirmation")


def publish_evidence_missing(record: dict | None, as_of: datetime.date | None = None) -> list[str]:
    """The provenance keys `record` lacks before its version may be published (D-H1). A
    third-party licence needs the OD-7 release evidence (`evidence_missing`); `original` needs
    `ORIGINAL_EVIDENCE_FIELDS`, plus a valid `obtainedOn` when one is recorded. Licence
    confirmation and permission are `licence_reason`'s; this is only the evidence."""
    record = record if isinstance(record, dict) else {}
    if str(record.get("licenceId") or "").strip() != ORIGINAL_LICENCE:
        return evidence_missing(record, as_of)
    missing = [key for key in ORIGINAL_EVIDENCE_FIELDS if not str(record.get(key) or "").strip()]
    if str(record.get("obtainedOn") or "").strip() and "obtainedOn" in evidence_missing(
        record, as_of
    ):
        missing.append("obtainedOn")
    return missing


def publish_problem(asset_id: str, version, as_of=None) -> tuple[str, str, list[str]] | None:
    """Why `version` of `asset_id` may not be published (D-H1), or None when it may: `(reason,
    text, missing)`. `reason` is `quarantined`, a `REASONS` code, or `EVIDENCE_REASON` with the
    missing keys. One rule for every family (models, images, audio and any other): the publish
    gate (`licences.publish_refusal`) and nothing else decides with it."""
    reason = gate_reason(asset_id, version)
    if reason is not None:
        return reason, gate_problem(asset_id, version) or reason, []
    record = (getattr(version, "metadata", None) or {}).get("provenance")
    missing = publish_evidence_missing(record, as_of)
    if missing:
        return (
            EVIDENCE_REASON,
            f"its licence evidence is incomplete (missing or invalid: {', '.join(missing)})",
            missing,
        )
    return None


def evidence_reason(record: dict | None, as_of: datetime.date | None = None) -> str | None:
    """`EVIDENCE_REASON` when OD-7 release evidence is incomplete, else None. Report only."""
    return EVIDENCE_REASON if evidence_missing(record, as_of) else None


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


def gate_reason(asset_id: str, version) -> str | None:
    """The model and audio reason code (`GATE_REASONS`): `quarantined` first, then
    `licence_reason`. None when the version may be used."""
    if quarantine_reason(asset_id) is not None:
        return "quarantined"
    return licence_reason(version)


def gate_problem(asset_id: str, version) -> str | None:
    """The staff-readable text for `gate_reason`, or None."""
    quarantined = quarantine_reason(asset_id)
    if quarantined is not None:
        return f"not shippable until the owner supplies its provenance: {quarantined}"
    return licence_problem(version)


def licence_gate_findings(
    asset_id: str, file_format: str | None, metadata: dict | None
) -> list[tuple[str, str]]:
    """The upload licence warnings (ASSET-LIC-02, D-LIC-3): `(code, message)` warnings for a
    new model or audio version whose metadata (its `provenance` record) is about to be stored.
    Empty for every other family and for a verified, permitted licence. It never refuses the
    upload: the caller records each one as a validation warning. The publish gate
    (`publish_problem`, D-H1) refuses publishing the same version later."""
    info = FORMATS.get(file_format or "")
    if info is None or info.family not in GATED_FAMILIES:
        return []
    probe = SimpleNamespace(metadata=metadata or {})
    reason = gate_reason(asset_id, probe)
    if reason is None:
        return []
    return [
        (
            f"licence_{reason}",
            f"Licence report (the upload is kept; publishing will be refused until it is "
            f"fixed): {gate_problem(asset_id, probe)}.",
        )
    ]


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

    A row: `asset_id`, `version`, `status`, `format`, `family`, `is_default`, `environmental`
    (the asset has an image profile, so D-3 already gates its publishes), `licence_status` and
    `licence_id` as recorded ("" when absent), `reason` (see `REASONS`), `problem`
    (staff-readable), `usages` and `failed_sources`.

    `usages` are the version's own (pinned) usages, scope `version`; on the default version they
    are followed by the asset's usages, scope `asset`, because an unpinned reference resolves to
    the default. `in_use` is true when there is any non-historical usage, or when a source's
    check failed (fail closed, like the retirement guard). Usage labels are content ids and
    slugs, never child data. Nothing is written."""
    return audit_licences(families=(IMAGE,), statuses=statuses)


def audit_licences(
    *,
    families: Iterable[str] = GATED_FAMILIES,
    statuses: list[str] | None = None,
    include_evidence: bool = False,
    as_of: datetime.date | None = None,
) -> Iterator[dict[str, Any]]:
    """`audit_image_licences` for any families (ASSET-LIC-02). Images use `REASONS`; models and
    audio use `GATE_REASONS`, so a quarantined asset is listed whatever its licence record.
    `environmental` is false outside the image family. With `include_evidence` (OD-7), a version
    whose licence passes but whose release evidence is incomplete is listed too, with `reason`
    None and `evidence_reason` set. Nothing is written."""
    families = tuple(families)
    formats = [name for name, info in FORMATS.items() if info.family in families]
    versions = AssetVersion.objects.filter(format__in=formats).select_related("asset")
    if statuses:
        versions = versions.filter(status__in=statuses)
    asset_cache: dict[int, tuple[list[dict[str, Any]], list[str]]] = {}
    environmental: dict[int, bool] = {}
    for version in versions.order_by("created_at", "pk").iterator():
        asset = version.asset
        family = FORMATS[version.format].family
        if family == IMAGE:
            reason, problem = licence_reason(version), licence_problem(version)
        else:
            reason = gate_reason(asset.asset_id, version)
            problem = gate_problem(asset.asset_id, version)
        record = (version.metadata or {}).get("provenance")
        record = record if isinstance(record, dict) else {}
        if reason is None and not (include_evidence and evidence_reason(record, as_of)):
            continue
        is_default = asset.default_version_id == version.pk
        usages, failed = _usage_rows(usages_by_source(asset, version), "version")
        if is_default:
            if asset.pk not in asset_cache:
                asset_cache[asset.pk] = _usage_rows(usages_by_source(asset), "asset")
            asset_usages, asset_failed = asset_cache[asset.pk]
            usages = usages + asset_usages
            failed = sorted(set(failed) | set(asset_failed))
        if asset.pk not in environmental:
            environmental[asset.pk] = family == IMAGE and asset.image_profiles.exists()
        yield {
            "asset_id": asset.asset_id,
            "version": version.number,
            "status": version.status,
            "format": version.format,
            "family": family,
            "is_default": is_default,
            "environmental": environmental[asset.pk],
            "licence_status": str(record.get("licenceStatus") or ""),
            "licence_id": str(record.get("licenceId") or "").strip(),
            "reason": reason,
            "problem": problem,
            "evidence_reason": evidence_reason(record, as_of),
            "evidence_missing": evidence_missing(record, as_of),
            "in_use": bool(failed) or any(not u["historical"] for u in usages),
            "usages": usages,
            "failed_sources": failed,
        }


def count_versions(
    *, families: Iterable[str] = GATED_FAMILIES, statuses: list[str] | None = None
) -> int:
    families = tuple(families)
    formats = [name for name, info in FORMATS.items() if info.family in families]
    versions = AssetVersion.objects.filter(format__in=formats)
    if statuses:
        versions = versions.filter(status__in=statuses)
    return versions.count()


def declared_pack_rows(as_of: datetime.date | None = None) -> Iterator[dict[str, Any]]:
    """One row per model and sound declared in code (`model_packs.PACKS`, `sound_packs.
    SOUND_PACKS`), with the gate's verdict on the provenance an import would record from the
    declaration alone. Reads no database: this is the inventory the docs keep. An operator's
    `--licence-confirmed` at import time (LAI-07 A6) can confirm a pack whose declaration is
    not confirmed, so `unconfirmed` here means "not confirmed in code".

    A row: `family`, `pack`, `asset_id`, `licence_id`, `licence_status`, `reason` (None when
    the declaration passes), `problem` and `used_for` (the pack's usage or the sound's cue).
    Last, one row per quarantined asset that no pack declares, with family
    `asset`, pack "" and reason `quarantined`: quarantine applies to an asset of any family."""
    from .licences import QUARANTINED
    from .model_packs import PACKS
    from .sound_packs import SOUND_PACKS

    declared: set[str] = set()
    for pack in PACKS.values():
        for model in pack.models:
            record = pack.provenance(
                model, model.known_source_sha256 or "", confirmed=pack.licence_confirmed
            )
            declared.add(model.asset_id)
            yield _declared_row(MODEL, pack.pack_id, model.asset_id, record, pack.usage, as_of)
    for pack in SOUND_PACKS.values():
        for sound in pack.files:
            record = pack.provenance(sound)
            declared.add(sound.asset_id)
            yield _declared_row(AUDIO, pack.pack_id, sound.asset_id, record, sound.cue_id, as_of)
    for asset_id in sorted(set(QUARANTINED) - declared):
        yield _declared_row(QUARANTINED_ROW_FAMILY, "", asset_id, {}, "", as_of)


def _declared_row(family, pack_id, asset_id, record, used_for, as_of=None) -> dict[str, Any]:
    probe = SimpleNamespace(metadata={"provenance": record})
    return {
        "family": family,
        "pack": pack_id,
        "asset_id": asset_id,
        "licence_id": str(record.get("licenceId") or "").strip(),
        "licence_status": str(record.get("licenceStatus") or ""),
        "reason": gate_reason(asset_id, probe),
        "problem": gate_problem(asset_id, probe),
        "evidence_reason": evidence_reason(record, as_of),
        "evidence_missing": evidence_missing(record, as_of),
        "obtained_on": str(record.get("obtainedOn") or ""),
        "used_for": used_for or "",
    }


def count_image_versions(*, statuses: list[str] | None = None) -> int:
    return count_versions(families=(IMAGE,), statuses=statuses)
