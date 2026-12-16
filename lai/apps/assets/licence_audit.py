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
applies to a version of every family. It refuses a quarantined asset, a licence id that is
missing or not permitted, a version without a valid server-recorded licence confirmation
(`confirmation_problem`, `UNCONFIRMED_REASONS`: the typed `licenceStatus` is never read by the
gate), incomplete evidence (`publish_evidence_missing`: the OD-7 fields for a third-party licence;
`ORIGINAL_EVIDENCE_FIELDS` for `original`) and an archive that does not resolve or match
(`licence_evidence.ARCHIVE_REASONS`). The upload warnings (`licence_gate_findings`) and
the reports here still refuse nothing themselves; they say in advance what the gate will refuse.
"""

from __future__ import annotations

import datetime
import hashlib
import json
from collections.abc import Iterable, Iterator
from types import SimpleNamespace
from typing import Any

from .dependencies import usages_by_source
from .formats import AUDIO, FORMATS, IMAGE, MODEL
from .licence_evidence import ARCHIVE_TEXT, archive_check
from .licences import ATTRIBUTION_PREFIXES, PERMITTED, licence_problem, quarantine_reason
from .models import AssetVersion, LicenceConfirmationVia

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
#: project (`licenceId` `original`): who made it (`author`), how it was made (`creationRecord`)
#: and, unless a pack declared in code confirms it (`code_pack`, bound to the generator's bytes),
#: an archived record of ownership or usage rights (`licenceEvidenceArchive`: an assignment or
#: commission, or a snapshot of the creating tool's commercial terms) that resolves like any
#: other archive. Choosing `original` alone never satisfies the evidence rule (owner decision,
#: 2026-12-15, relayed by LAI-13's review of #504). An `obtainedOn` it does record must still be
#: a past ISO date. Every other licence (third-party:
#: CC0-1.0, OFL-1.1, proprietary) needs all of `EVIDENCE_FIELDS` (OD-7) and an archive that
#: resolves (`licence_evidence.archive_check`). None of these confirms anything: a typed
#: `licenceStatus` or `ownerConfirmation` is a note, and only the server-recorded confirmation
#: (`confirmation_problem`) lets a version publish.
ORIGINAL_LICENCE = "original"
ORIGINAL_EVIDENCE_FIELDS = ("author", "creationRecord")
#: `publish_problem` reasons for a missing or invalid server-recorded confirmation.
UNCONFIRMED_REASONS = (
    "not_confirmed",
    "unknown_confirmation_source",
    "no_confirmer",
    "pack_not_approved",
    "pack_bytes_mismatch",
    "confirmation_stale",
)


def publish_evidence_missing(
    record: dict | None, as_of: datetime.date | None = None, *, code_pack: bool = False
) -> list[str]:
    """The provenance keys `record` lacks before its version may be published (D-H1). A
    third-party licence needs the OD-7 release evidence (`evidence_missing`); `original` needs
    `ORIGINAL_EVIDENCE_FIELDS` and, unless confirmed by a code pack (`code_pack`), the
    `licenceEvidenceArchive` ownership record; plus a valid `obtainedOn` when one is recorded.
    Licence permission is `licence_id_reason`'s and confirmation `confirmation_problem`'s."""
    record = record if isinstance(record, dict) else {}
    if str(record.get("licenceId") or "").strip() != ORIGINAL_LICENCE:
        return evidence_missing(record, as_of)
    required = ORIGINAL_EVIDENCE_FIELDS + (() if code_pack else ("licenceEvidenceArchive",))
    missing = [key for key in required if not str(record.get(key) or "").strip()]
    if str(record.get("obtainedOn") or "").strip() and "obtainedOn" in evidence_missing(
        record, as_of
    ):
        missing.append("obtainedOn")
    return missing


def needs_archive(record: dict | None, *, code_pack: bool = False) -> bool:
    """Every version needs a resolving archive, except `original` work confirmed by a pack
    declared in code (`code_pack`), whose evidence is the reviewed generator bound to its bytes."""
    record = record if isinstance(record, dict) else {}
    return not (code_pack and str(record.get("licenceId") or "").strip() == ORIGINAL_LICENCE)


def provenance_digest(record: dict | None) -> str:
    """The SHA-256 of a provenance record (canonical JSON). A confirmation names the digest of the
    record it confirmed, so editing the record afterwards (a never-published version's metadata
    can still change) makes the confirmation stale."""
    record = record if isinstance(record, dict) else {}
    canonical = json.dumps(record, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(canonical.encode()).hexdigest()


def declared_approval(pack_id: str, asset_id: str) -> str | None:
    """The owner approval recorded in code for `pack_id` when that pack is declared in code
    (`model_packs.PACKS`, `sound_packs.SOUND_PACKS`, `environment_fixture`), is confirmed there
    with a non-empty owner confirmation, and declares `asset_id`; else None. The registries are
    the only input: no caller can supply a pack definition or approval text."""
    from . import environment_fixture
    from .model_packs import PACKS
    from .sound_packs import SOUND_PACKS

    model_pack = PACKS.get(pack_id)
    if model_pack is not None:
        if not (model_pack.licence_confirmed and model_pack.owner_confirmation.strip()):
            return None
        if asset_id not in {model.asset_id for model in model_pack.models}:
            return None
        return model_pack.owner_confirmation
    sound_pack = SOUND_PACKS.get(pack_id)
    if sound_pack is not None:
        if not sound_pack.owner_confirmation.strip():
            return None
        if asset_id not in {sound.asset_id for sound in sound_pack.files}:
            return None
        return sound_pack.owner_confirmation
    if pack_id == environment_fixture.PACK_ID and asset_id in environment_fixture.ASSET_IDS:
        return environment_fixture.PROVENANCE["creationRecord"]
    return None


def declared_pack_for(asset_id: str, record: dict | None) -> str | None:
    """The one pack declared in code for `asset_id` whose owner approval is the version's
    recorded one (`ownerConfirmation`, or `creationRecord` for the environment fixture), or None.
    Read from the code registries only."""
    from . import environment_fixture
    from .model_packs import PACKS
    from .sound_packs import SOUND_PACKS

    record = record if isinstance(record, dict) else {}
    candidates = [
        pack.pack_id for pack in PACKS.values() if asset_id in {m.asset_id for m in pack.models}
    ]
    candidates += [
        pack.pack_id
        for pack in SOUND_PACKS.values()
        if asset_id in {sound.asset_id for sound in pack.files}
    ]
    if asset_id in environment_fixture.ASSET_IDS:
        candidates.append(environment_fixture.PACK_ID)
    if len(candidates) != 1:
        return None
    approval = declared_approval(candidates[0], asset_id)
    recorded = record.get("ownerConfirmation") or record.get("creationRecord")
    if approval is None or recorded != approval:
        return None
    return candidates[0]


def declared_bytes_problem(
    pack_id: str, asset_id: str, sha256: str, confirmation: dict | None
) -> str | None:
    """`pack_bytes_mismatch` unless `sha256` (a version's stored bytes) is the file the code
    declares for `asset_id` in `pack_id`, else None (LAI-09 H1). A code-pack confirmation is bound
    to bytes, never to the approval text alone: that text is public in code, so an upload form
    could type it next to any file.

    - A sound pack: the declared `prepared_sha256` (the bytes its importer uploads).
    - The environment fixture: the SHA-256 of the image this module generates for `asset_id`.
    - A model pack: its prepared bytes are made at import time and are not pinned in code, so the
      binding is the one the importer recorded in `confirmation` after uploading the bytes it
      prepared (`services._confirm_model_pack_import`): `sha256` must be the version's, and
      `sourceSha256` the model's `known_source_sha256` (the owner-downloaded source). Nothing
      else writes those two keys, so a version without them is refused."""
    from . import environment_fixture
    from .model_packs import PACKS
    from .sound_packs import SOUND_PACKS

    sha256 = str(sha256 or "")
    confirmation = confirmation if isinstance(confirmation, dict) else {}
    if not sha256:
        return "pack_bytes_mismatch"
    model_pack = PACKS.get(pack_id)
    if model_pack is not None:
        known = {m.known_source_sha256 for m in model_pack.models if m.asset_id == asset_id}
        recorded_source = str(confirmation.get("sourceSha256") or "")
        if confirmation.get("sha256") != sha256 or not recorded_source:
            return "pack_bytes_mismatch"
        return None if recorded_source in known else "pack_bytes_mismatch"
    sound_pack = SOUND_PACKS.get(pack_id)
    if sound_pack is not None:
        declared = {s.prepared_sha256 for s in sound_pack.files if s.asset_id == asset_id}
        return None if sha256 in declared else "pack_bytes_mismatch"
    if pack_id == environment_fixture.PACK_ID:
        declared = {
            hashlib.sha256(image.data()).hexdigest()
            for image in environment_fixture.IMAGES
            if image.asset_id == asset_id
        }
        return None if sha256 in declared else "pack_bytes_mismatch"
    return "pack_bytes_mismatch"


def _bound_sha256(version, record: dict) -> str:
    """The bytes a code-pack confirmation is bound to: the version's own, or for a confirmation
    carried to a promoted derivative (`carriedFrom`), its source version's."""
    carried = str(record.get("carriedFrom") or "")
    if not carried:
        return str(getattr(version, "sha256", "") or "")
    source = AssetVersion.objects.filter(version_id=carried).values_list("sha256", flat=True)
    return str(source.first() or "")


def confirmation_problem(asset_id: str, version) -> str | None:
    """Why `version`'s server-recorded licence confirmation does not count (an
    `UNCONFIRMED_REASONS` code), or None when it does. Only the fields `services` writes are read:
    `licenceStatus`, `ownerConfirmation` and every other typed value in the provenance record are
    never a confirmation."""
    via = getattr(version, "licence_confirmed_via", "") or ""
    if getattr(version, "licence_confirmed_at", None) is None or not via:
        return "not_confirmed"
    record = getattr(version, "licence_confirmation", None) or {}
    if via == LicenceConfirmationVia.ADMIN_ACTION:
        if not str(record.get("confirmer") or "").strip():
            return "no_confirmer"
    elif via == LicenceConfirmationVia.CODE_PACK:
        pack_id = str(record.get("pack") or "")
        if declared_approval(pack_id, asset_id) is None:
            return "pack_not_approved"
        if declared_bytes_problem(pack_id, asset_id, _bound_sha256(version, record), record):
            return "pack_bytes_mismatch"
    else:
        return "unknown_confirmation_source"
    provenance = (getattr(version, "metadata", None) or {}).get("provenance")
    if record.get("provenanceSha256") != provenance_digest(provenance):
        return "confirmation_stale"
    return None


CONFIRMATION_TEXT = {
    "not_confirmed": "its licence has not been confirmed by the owner (Confirm licence (owner))",
    "unknown_confirmation_source": "its licence confirmation has an unknown source",
    "no_confirmer": "its licence confirmation does not record who confirmed it",
    "pack_not_approved": "its pack is not owner-approved in code for this asset",
    "pack_bytes_mismatch": "its file is not the one its pack declares in code",
    "confirmation_stale": "its provenance changed after its licence was confirmed",
}


def licence_id_reason(record: dict | None) -> str | None:
    """`no_provenance`, `no_licence_id`, `attribution` or `not_permitted` for a provenance record,
    or None. Unlike `licence_reason` it ignores the typed `licenceStatus` (D-H1)."""
    if not isinstance(record, dict) or not record:
        return "no_provenance"
    licence = str(record.get("licenceId") or "").strip()
    if not licence:
        return "no_licence_id"
    if licence.upper().startswith(ATTRIBUTION_PREFIXES):
        return "attribution"
    if licence not in PERMITTED:
        return "not_permitted"
    return None


LICENCE_ID_TEXT = {
    "no_provenance": "no provenance record is stored",
    "no_licence_id": "no licence id is recorded",
    "attribution": (
        "an attribution licence needs in-product credit, which ADR-028 does not allow yet"
    ),
    "not_permitted": f"its licence is not a permitted licence ({', '.join(sorted(PERMITTED))})",
}


def evidence_problem(record: dict | None, as_of=None, recorded_sha256=None, *, code_pack=False):
    """`(reason, text, missing, sha256)` for incomplete evidence or an archive that does not
    resolve (`licence_evidence.archive_check`), or None. `sha256` is the archive's digest."""
    missing = publish_evidence_missing(record, as_of, code_pack=code_pack)
    if missing:
        text = f"its licence evidence is incomplete (missing or invalid: {', '.join(missing)})"
        return EVIDENCE_REASON, text, missing, None
    if not needs_archive(record, code_pack=code_pack):
        return None
    archive = str((record or {}).get("licenceEvidenceArchive") or "")
    problem, digest = archive_check(archive, recorded_sha256)
    if problem is not None:
        return problem, ARCHIVE_TEXT[problem], ["licenceEvidenceArchive"], digest
    return None, None, [], digest


def publish_problem(asset_id: str, version, as_of=None) -> tuple[str, str, list[str]] | None:
    """Why `version` of `asset_id` may not be published (D-H1), or None when it may: `(reason,
    text, missing)`. In order: `quarantined`; a licence id problem (`licence_id_reason`); no valid
    server-recorded confirmation (`UNCONFIRMED_REASONS`, with any missing evidence keys named);
    incomplete evidence (`EVIDENCE_REASON`); an archive that is not there, does not match the
    archive's hash table or changed since confirmation (`licence_evidence.ARCHIVE_REASONS`). One
    rule for every family: the publish gate (`licences.publish_refusal`) decides with it."""
    if quarantine_reason(asset_id) is not None:
        return "quarantined", gate_problem(asset_id, version) or "quarantined", []
    record = (getattr(version, "metadata", None) or {}).get("provenance")
    reason = licence_id_reason(record)
    if reason is not None:
        return reason, LICENCE_ID_TEXT[reason], []
    unconfirmed = confirmation_problem(asset_id, version)
    if unconfirmed is not None:
        return unconfirmed, CONFIRMATION_TEXT[unconfirmed], publish_evidence_missing(record, as_of)
    code_pack = getattr(version, "licence_confirmed_via", "") == LicenceConfirmationVia.CODE_PACK
    recorded = (getattr(version, "licence_confirmation", None) or {}).get("evidenceSha256")
    problem = evidence_problem(record, as_of, recorded_sha256=recorded or None, code_pack=code_pack)
    if problem is not None and problem[0] is not None:
        reason, text, missing, _digest = problem
        return reason, text, missing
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
    # Reports read the declared status or the server-recorded confirmation (D-H1); the publish
    # gate reads only the latter (`publish_problem`).
    if (
        record.get("licenceStatus") != "confirmed"
        and getattr(version, "licence_confirmed_at", None) is None
    ):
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
    declaration alone. Reads no database: this is the inventory the docs keep. `unconfirmed`
    here means "not confirmed in code": the owner confirms such a pack's versions in Django
    Admin (D-H1).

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
