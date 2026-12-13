"""Licence rules for new environmental assets (owner decision D-3, 2026-11-28;
`docs/ENVIRONMENT_ASSETS.md` section 6).

The owner's conditions:

- Existing images with unknown licences stay backward compatible: they publish and resolve as
  before and only warn (`licence_unknown` on the Admin upload). Nothing here applies to an image
  without an image profile.
- New environmental assets need a verified, permitted licence before published realm content
  may use them. Two places enforce it, both new behaviour that no existing row reaches:
  1. publishing a version of an image asset that has an `ImageProfile` (an environmental role);
  2. publishing a material whose map names a texture whose default version is not licensed.
- No global publishing restriction. Legacy remediation and enforcement are a separate task.

One named exception (owner decision D-LIC-2, 2026-12-07): an asset on `QUARANTINED` publishes no
version at all, whatever its kind, until its provenance is established. It is not delivered
either (ASSET-QUAR-01): `resolver.resolve` answers `unavailable` and `play_state._deliverable` is
False, even for a version published before the quarantine or a bundled file.
`tests/test_quarantine_invariants.py` holds every entry to that and to "no shipped manifest
names it".

A licence is *verified* when the version's `metadata.provenance.licenceStatus` is `confirmed`
(an Admin upload with "Licence confirmed by", a pack import whose licence the owner confirmed, or
a promotion that copied either). It is *permitted* when its id is on `PERMITTED`. CC-BY and other
attribution licences are barred until an in-product attribution surface exists (ADR-028).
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


def publish_refusal(version, asset):
    """`services.publish_refusal` hook: refuse any version of a quarantined asset, and an
    environmental image without a verified, permitted licence. Every other version is
    unaffected."""
    quarantined = quarantine_reason(asset.asset_id)
    if quarantined is not None:
        from .services import AssetActionRefused

        return AssetActionRefused(
            "provenance_required",
            f"{asset.asset_id} is not shippable until the owner supplies its provenance: "
            f"{quarantined}.",
        )
    if version.family != "image" or not is_environmental(asset):
        return None
    problem = licence_problem(version)
    if problem is None:
        return None
    from .services import AssetActionRefused

    return AssetActionRefused(
        "licence_required",
        f"This image has an environmental image profile, so it needs a verified, permitted "
        f"licence before it is published: {problem}. Upload it again with its source and "
        "licence confirmed.",
    )
