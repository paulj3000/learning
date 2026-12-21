"""Licence rules for publishing asset versions.

Owner decision D-H1 (2026-12-16) makes the licence gate global: no version of any family
(models, images, audio, and any other family that reaches children) moves to `PUBLISHED`, by
first publication or by a rollback's republication, unless its licence evidence is complete,
permitted and confirmed (`licence_audit.publish_problem`; `docs/ASSET_LICENCES.md`, "Publish
rule"). It supersedes the narrower D-3 scope (2026-11-28: only images with an image profile)
and the report-only scope of D-LIC-3 and OD-7 for publication. What stays as it was:

- uploading, validating, drafting and quarantining are never refused for a licence; only the
  move to `PUBLISHED` is;
- versions already published before D-H1 are not touched: they stay published and resolve as
  before (`asset_licence_audit` lists them for back-fill), and a new version with complete
  provenance replaces one;
- a material whose map names a texture whose default version is not licensed is still refused
  (D-3, `admin_environment`).

One named exception (owner decision D-LIC-2, 2026-12-07): an asset on `QUARANTINED` publishes no
version at all, whatever its kind, until its provenance is established. It is not delivered
either (ASSET-QUAR-01): `resolver.resolve` answers `unavailable` and `play_state._deliverable` is
False, even for a version published before the quarantine or a bundled file.
`tests/test_quarantine_invariants.py` holds every entry to that and to "no shipped manifest
names it".

A licence is *verified* for publication only by the server-recorded confirmation on the version
(`licence_confirmed_at`, `licence_confirmed_via`, `licence_confirmation`): a person holding
`assets.confirm_licence` ran Confirm licence (owner) on complete evidence, or an importer
recorded an owner-approved pack declared in code, or a promotion carried its source's. The typed
`licenceStatus` and `ownerConfirmation` are notes and confirm nothing (D-H1 review, 2026-12-16).
It is *permitted* when its id is on `PERMITTED`. CC-BY and other attribution licences are barred
until an in-product attribution surface exists (ADR-028).
"""

from __future__ import annotations

#: SPDX ids (and two project words) a realm may use today. `proprietary`: a commercial licence
#: with no in-product attribution duty, confirmed against the purchase terms. `original`: made
#: for this project. `OFL-1.1`: the SIL Open Font License, for fonts (owner decision OD-17,
#: 2026-12-13); it asks for no in-product credit, and each font still needs its source, creator,
#: date and an archived licence (`docs/assets/licence-evidence/`).
PERMITTED = frozenset({"CC0-1.0", "OFL-1.1", "original", "proprietary"})
#: Licences that need a credit children or parents can see; barred by ADR-028 for now.
ATTRIBUTION_PREFIXES = ("CC-BY",)

#: Assets that are not shippable until the owner supplies their provenance (owner decision
#: D-LIC-2, 2026-12-07; ASSET-LIC-01). No version of one may be published by any path (Admin,
#: command or import), and an NPC release leaves out any variant that uses one, so the character
#: falls back to its default model. Nothing is deleted: the entry comes off this list only in a
#: reviewed change that records the confirmed source and licence in `docs/ASSET_LICENCES.md`.
QUARANTINED: dict[str, str] = {
    "npc-pip-pirate": (
        "its mesh's source and licence are not recorded (the file carries a Tripo AI node name "
        "and Mixamo rig and motion); the owner must supply its provenance "
        "(docs/ASSET_LICENCES.md, D-LIC-2)"
    ),
    "feather": (
        "it is CC-BY-4.0 (dudecon, Sketchfab), an attribution licence ADR-028 bars, and its "
        "licence was never confirmed; the owner chose to replace it with a CC0 feather "
        "(D-LIC-1). Pirate's Leap draws its procedural feather instead (ASSET-LIC-03, OD-9)"
    ),
    # Owner decision OD-18 (2026-12-13): the Quaternius nature pack has no verifiable licence
    # (licence audit C2: no record of where or when its zips were taken, and its License.txt
    # names another pack). Treasure Cove draws generated stand-ins (`foliage-*`, ASSET-LIC-07).
    **dict.fromkeys(
        (
            "nature-bush-small",
            "nature-bush-medium",
            "nature-bush-large",
            "nature-flower-tropical-yellow",
            "nature-flower-tropical-blue",
            "nature-flower-tropical-pink",
            "nature-flower-tropical-purple",
            "nature-grass-short",
            "nature-grass-medium",
            "nature-grass-tall",
        ),
        "its licence cannot be verified (Quaternius nature pack, licence audit C2: the download "
        "source and date are not recorded); the owner chose to replace it (OD-18). Treasure "
        "Cove draws generated vegetation instead (ASSET-LIC-07)",
    ),
}


def quarantine_reason(asset_id: str) -> str | None:
    """Why `asset_id` is not shippable, or None when it is not quarantined."""
    return QUARANTINED.get(asset_id)


def _provenance(version) -> dict:
    record = (getattr(version, "metadata", None) or {}).get("provenance")
    return record if isinstance(record, dict) else {}


def licence_problem(version) -> str | None:
    """Why `version` may not be used by new published realm content, or None when it may."""
    provenance = _provenance(version)
    licence = str(provenance.get("licenceId") or "").strip()
    if provenance.get("licenceStatus") != "confirmed":
        return "its licence is not confirmed (record who checked it at upload)"
    if not licence:
        return "no licence id is recorded"
    if licence.upper().startswith(ATTRIBUTION_PREFIXES):
        return f"{licence} needs in-product attribution, which ADR-028 does not allow yet"
    if licence not in PERMITTED:
        return f"{licence} is not a permitted licence ({', '.join(sorted(PERMITTED))})"
    return None


def is_environmental(asset) -> bool:
    """An image asset with an image profile: a new environmental asset (D-3)."""
    return asset.pk is not None and asset.image_profiles.exists()


#: The `AssetActionRefused` codes the licence gate raises (D-LIC-2 quarantine, D-3 and D-H1
#: licence, D-H1 evidence). `services` records each of these on the version it refused.
REFUSAL_CODES = frozenset(
    {"provenance_required", "licence_required", "licence_evidence_required", "licence_unconfirmed"}
)


def publish_refusal(version, asset):
    """`services.publish_refusal` hook (owner decision D-H1, 2026-12-16): refuse publishing any
    version, of any family, whose asset is quarantined, whose licence is not permitted, whose
    licence has no valid server-recorded confirmation (`services.confirm_licence`), or whose
    evidence is incomplete or not archived (`licence_audit.publish_problem`). None when the
    version may be published. There is no override: no flag, form, command or user (a superuser
    included) publishes a version this refuses; the fix is a new version with complete
    provenance. The one exception is ADR-098 (`limited_use.permits`): four byte-pinned CAE
    reference files in a local development environment, never confirmed, never production."""
    from . import limited_use
    from .licence_audit import EVIDENCE_REASON, UNCONFIRMED_REASONS, publish_problem
    from .licence_evidence import ARCHIVE_REASONS
    from .services import AssetActionRefused

    # ADR-098: the single exception. Four byte-pinned CAE reference files, local development
    # only, and only while `licenceStatus` stays unconfirmed. Everything else goes through below.
    if limited_use.permits(version, asset):
        return None
    problem = publish_problem(asset.asset_id, version)
    if problem is None:
        return None
    reason, text, missing = problem
    details = {"reason": reason, "missing": missing}
    if reason == "quarantined":
        return AssetActionRefused(
            "provenance_required",
            f"{asset.asset_id} is not shippable until the owner supplies its provenance: "
            f"{quarantine_reason(asset.asset_id)}.",
            details=details,
        )
    if reason in UNCONFIRMED_REASONS:
        extra = f" Its evidence also lacks: {', '.join(missing)}." if missing else ""
        return AssetActionRefused(
            "licence_unconfirmed",
            f"This version cannot be published: {text}. A person the owner has given the "
            "'Can confirm an asset version's licence evidence' permission must check its "
            "evidence and run Confirm licence (owner) first; typed licence fields confirm "
            f"nothing (docs/ASSET_LICENCES.md, Publish rule).{extra}",
            details=details,
        )
    if reason in ARCHIVE_REASONS:
        return AssetActionRefused(
            "licence_evidence_required",
            f"This version cannot be published: {text}. Its licenceEvidenceArchive must name a "
            "file under docs/assets/licence-evidence/ that matches the archive's recorded "
            "SHA-256 (docs/assets/licence-evidence/README.md).",
            details=details,
        )
    if reason == EVIDENCE_REASON:
        return AssetActionRefused(
            "licence_evidence_required",
            f"This version cannot be published: {text}. Upload it again with its source URL, "
            "creator, licence, the date it was obtained and where its licence evidence is "
            "archived (docs/ASSET_INTAKE_CHECKLIST.md).",
            details=details,
        )
    return AssetActionRefused(
        "licence_required",
        f"This version needs a verified, permitted licence before it is published: {text}. "
        "Upload it again with its source and licence confirmed.",
        details=details,
    )
