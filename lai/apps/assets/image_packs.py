"""Licensed environment image packs delivered through the Asset Library (LAI-ENV, ADR-074).

The image counterpart of `model_packs`. A pack declares each prepared image file: its asset id
and kind (texture or sprite), its source page, author and licence, the SHA-256 of both the
downloaded source and the prepared file, and its `ImageProfile` (role, colour space, sampling,
world size). It may also declare materials over its textures. `import_image_pack` reads a
directory holding the prepared files (outside the repository, never in Git). For each file it:

1. refuses any file whose bytes differ from the declaration;
2. stores the file through `services.upload_version`, the same validation as a Django Admin
   upload, with the provenance the licence gate reads (`licences.py`);
3. checks the declared profile against that version (`image_profiles.profile_problems`) and
   saves it as the asset's default profile;
4. publishes it, in local development only.

The licence gate refuses to publish an environmental image without a verified, permitted licence.
Every pack image has a profile, so the gate always applies (`docs/ENVIRONMENT_ASSETS.md` s.6).

A material (`MaterialDefinition`, ADR-047 revisions) is created with its definition row. Its body
is drafted and published through `catalog.authoring`, which needs a staff account with the edit
and publish permissions. Without one, the material is reported as waiting for staff. A material
names texture ids only, so it serves their default versions (`materials.py`).

The environment rules are the model packs' (`model_packs.check_environment`):

- local or memory storage, `DEBUG` on and a loopback database: `publish=True` publishes;
- S3 storage (a shared environment): nothing is uploaded without `allow_shared_storage`, and
  nothing is ever published by the command (staff publish in Django Admin).

Idempotent: a file that is already a non-rejected version of its asset is skipped. An existing
definition, profile or material keeps every field an administrator set.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from pathlib import Path

from apps.catalog.models import AssetOrigin, AssetStatus, ContentAsset

from . import image_profiles, materials, services
from .importer import refusal_entry
from .model_packs import PackRefused, check_environment, storage_backend
from .models import AssetVersion, ImageProfile, MaterialDefinition, VersionStatus

#: The largest prepared file read into memory (the image upload limit is lower).
MAX_IMAGE_BYTES = 16 * 1024 * 1024

#: Asset kind -> the category a pack definition gets (`catalog` KIND_CATEGORIES).
KIND_CATEGORY = {"texture": "texture", "sprite": "image"}
MATERIAL_CATEGORY = "texture"

#: `ImageProfile` fields a pack may set.
PROFILE_FIELDS = frozenset(
    {
        "role",
        "colour_space",
        "data_channel",
        "normal_convention",
        "alpha_mode",
        "alpha_cutoff",
        "seamless",
        "wrap",
        "metres_per_repeat",
        "repeat_u",
        "repeat_v",
        "rotation_degrees",
        "world_width_m",
        "world_height_m",
        "anchor_x",
        "anchor_y",
        "placement",
        "decal_depth_m",
        "opacity",
        "blending",
        "sheet_columns",
        "sheet_rows",
        "frame_count",
        "frames_per_second",
        "loop",
        "sky_layout",
        "recommended_usage",
        "notes",
    }
)


@dataclass(frozen=True)
class ImageFile:
    asset_id: str
    kind: str  # "texture" or "sprite"
    display_name: str
    source_url: str
    author: str
    licence_id: str  # "CC0-1.0", or "original" for an image the project made
    source_sha256: str
    prepared_sha256: str
    modifications: str
    profile: dict
    extension: str = "webp"

    @property
    def file_name(self) -> str:
        return f"{self.asset_id}.{self.extension}"


@dataclass(frozen=True)
class MaterialSpec:
    asset_id: str
    display_name: str
    #: Map slot -> texture asset id from the same pack (`materials.SLOTS`).
    maps: dict
    uv: dict = field(default_factory=dict)
    factors: dict = field(default_factory=dict)

    def body(self) -> dict:
        body = materials.empty_body(self.asset_id)
        for slot, asset_id in self.maps.items():
            body["maps"][slot] = {**body["maps"][slot], "assetId": asset_id}
        body["uv"].update(self.uv)
        body["factors"].update(self.factors)
        return body


@dataclass(frozen=True)
class ImagePack:
    pack_id: str
    title: str
    licence_evidence: str
    licence_verified_on: str
    owner_confirmation: str
    tags: tuple[str, ...]
    files: tuple[ImageFile, ...]
    materials: tuple[MaterialSpec, ...] = ()

    def provenance(self, image: ImageFile) -> dict:
        return {
            "sourceUrl": image.source_url,
            "author": image.author,
            "licenceId": image.licence_id,
            "licenceEvidence": self.licence_evidence,
            "licenceVerifiedOn": self.licence_verified_on,
            "licenceStatus": "confirmed",
            "ownerConfirmation": self.owner_confirmation,
            "confirmationSource": f"Image pack {self.pack_id}",
            "modifications": image.modifications,
            "sourceSha256": image.source_sha256,
        }


@dataclass
class ImagePackReport:
    pack_id: str
    storage: str
    imported: list[dict] = field(default_factory=list)
    skipped: list[dict] = field(default_factory=list)
    published: list[dict] = field(default_factory=list)
    profiles: list[dict] = field(default_factory=list)
    materials: list[dict] = field(default_factory=list)
    unresolved: list[dict] = field(default_factory=list)
    created_definitions: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "pack": self.pack_id,
            "storage": self.storage,
            "imported": self.imported,
            "skipped": self.skipped,
            "published": self.published,
            "profiles": self.profiles,
            "materials": self.materials,
            "unresolved": self.unresolved,
            "createdDefinitions": self.created_definitions,
        }


# --- the environment pilot set (LAI-ENV-07 #279, agreed with LAI 04 on 2026-12-01) ----------------

_SURFACE_PREP = (
    "the 1K colour map, 1024 x 1024, no resize or crop (tiling kept); sRGB WebP q85, "
    "metadata stripped"
)
_NORMAL_PREP = (
    "the 1K NormalGL map (OpenGL, +Y up), 1024 x 1024, no resize; linear data, lossless WebP, "
    "no ICC/EXIF/XMP"
)
_SKY_PREP = (
    "the tonemapped JPG, 8192 x 4096 resized to 2048 x 1024 (LANCZOS), equirectangular kept; "
    "sRGB WebP q85, metadata stripped"
)
_SPRITE_PREP = (
    "drawn at 4x by the generator and LANCZOS-downsampled; RGBA lossless WebP, metadata stripped"
)


ENV_PILOT_OWNER_APPROVAL = (
    "Owner instruction, 2026-12-01 (LAI 07 assignment, Priority 2): advance authorized Asset "
    "Library work for environmental assets with original or verified appropriately licensed files "
    "(ADR-028, D-3). CC0 or original only, no cost. The set and format were agreed with LAI 04 "
    "(Trello #273, 2026-12-01). Not for realm content until the owner decides the art direction."
)

ENV_PILOT_IMAGES = ImagePack(
    pack_id="env-pilot-images",
    title="Environment pilot images (LAI-ENV)",
    licence_evidence=(
        "ambientCG asset pages: 'All assets are released under the Creative Commons CC0 license'; "
        "Poly Haven asset page: 'CC0 1.0 Universal - public domain dedication, no attribution "
        "required' (both checked 2026-12-01, pages saved with the sources). The sprites are "
        "original images drawn by a deterministic Pillow script kept with the sources "
        "(/Coding/asset-sources/env-01/generator/gen_sprites.py). docs/ASSET_LICENCES.md has "
        "every row."
    ),
    licence_verified_on="2026-12-01",
    owner_confirmation=ENV_PILOT_OWNER_APPROVAL,
    tags=("environment", "lai-env", "pilot"),
    files=(
        ImageFile(
            asset_id="tr-beach-sand",
            kind="texture",
            display_name="Beach sand",
            source_url="https://ambientcg.com/view?id=Ground093C",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="947ebef9b25cc90c315d4d3008fe640d61fc95b713ea31053144fedd11dea51c",
            prepared_sha256="9ff3229d6344c79b23a44723149850576f2491e35ec1db4bc6b593f91ac72b1e",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 2.0},
        ),
        ImageFile(
            asset_id="tr-wet-sand",
            kind="texture",
            display_name="Wet sand",
            source_url="https://ambientcg.com/view?id=Ground054",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="77c0b5ac13eead1420887c608b2c28209a1ae5ba70761bf29953aa23cf3dc31b",
            prepared_sha256="b5531f305c344be903b69b0f13c23126511cc203c94482d56cc87102491d6391",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 2.0},
        ),
        ImageFile(
            asset_id="tr-grass",
            kind="texture",
            display_name="Short grass",
            source_url="https://ambientcg.com/view?id=Grass008",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="98e09cd022a0c78f0fdd876519f92fa57ad20bffabbaadbe455fe482a8fffb50",
            prepared_sha256="b2953bbb54aec5098753ed94c67c55c5d17c6a554ebc1c217492d030297ae858",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 2.0},
        ),
        ImageFile(
            asset_id="tr-rock",
            kind="texture",
            display_name="Grey cliff rock",
            source_url="https://ambientcg.com/view?id=Rock050",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="6d0e6458909008a46efe1b2dffe92bfde48880c8f7003aa2174e1153478ab2a1",
            prepared_sha256="4f5c1c82176e4c7d2a8c224a767b9241ba75b10d35ce6a2e7295da743967bd01",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 3.0},
        ),
        ImageFile(
            asset_id="tr2-creek-bank",
            kind="texture",
            display_name="Creek bank mud",
            source_url="https://ambientcg.com/view?id=Ground049A",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="5d2afdae5a5a5657f838ee685caad7bb8877d3545df2213cb90060b99e6fa94e",
            prepared_sha256="977d746b5875a84727727a00409f037433e2775f46a62232e10341bbecac02a3",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 2.0},
        ),
        ImageFile(
            asset_id="tr2-wet-stone",
            kind="texture",
            display_name="Wet river stone",
            source_url="https://ambientcg.com/view?id=Rock058",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="ba46be27557942876629de570ce6d674d92a4bf32f8514fca0ca05510860df53",
            prepared_sha256="44f3d0a7088ea27596a97d22ebb9aa56c42f7ed7a28052a4b38ee22f6300303b",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 1.2},
        ),
        ImageFile(
            asset_id="tr2-log-bark",
            kind="texture",
            display_name="Log bark",
            source_url="https://ambientcg.com/view?id=Bark002",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="2c149035a03f1b56001ba444d5c22ad97a191a1fe3a2b90e1fdaf5a8415ca55a",
            prepared_sha256="250b8bf2b0466fd4fbf8361c89dbfce9a12cc617aa3b7dc5e04ae71c3547264f",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 1.0},
        ),
        ImageFile(
            asset_id="tr2-crate-planks",
            kind="texture",
            display_name="Weathered crate planks",
            source_url="https://ambientcg.com/view?id=Planks031A",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="8c755809d6fbd773103f2a8da1655bfddea4fc68fb3d114a414a828520e1a0e6",
            prepared_sha256="6b3e1ca12ee8bf549453af16419e111504a80c74be0a3a6549312ea9c05eb87d",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 1.0},
        ),
        ImageFile(
            asset_id="tr-dock-planks-albedo",
            kind="texture",
            display_name="Dock planks (colour)",
            source_url="https://ambientcg.com/view?id=Planks033B",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="56e06e212b3f773ae36bc8eae50e127b06beb4ef005e3dc82a84899103a61249",
            prepared_sha256="e17fac1ce0fb291f35365186b7cacb18bfc63053576471fa001f32733c4df101",
            modifications=_SURFACE_PREP,
            profile={"role": "SURFACE", "seamless": True, "metres_per_repeat": 2.0},
        ),
        ImageFile(
            asset_id="tr-dock-planks-normal",
            kind="texture",
            display_name="Dock planks (normal map)",
            source_url="https://ambientcg.com/view?id=Planks033B",
            author="ambientCG (Lennart Demes)",
            licence_id="CC0-1.0",
            source_sha256="054fbd95d28bdc4c64d99075b068b7d67d7c0845b82177906f437df01a20f0db",
            prepared_sha256="e66279048cdb4cff02921a6c3450ebd67ca64ab1683403339c24f6c9b0ffc4a1",
            modifications=_NORMAL_PREP,
            profile={
                "role": "MATERIAL_MAP",
                "data_channel": "NORMAL",
                "normal_convention": "OPENGL",
                "seamless": True,
                "metres_per_repeat": 2.0,
            },
        ),
        ImageFile(
            asset_id="tr-sky-day",
            kind="texture",
            display_name="Day sky with soft clouds",
            source_url="https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky",
            author="Poly Haven: Greg Zaal (original), Jarod Guest (sky edits)",
            licence_id="CC0-1.0",
            source_sha256="2bdd7abe32f1d2f7a626e0a6e45bb808313f29bd41d758eacbdba91560e93f04",
            prepared_sha256="5d81bfa7da8856181897e22ae6d33a96ec9ab4f9190eaddf6f329c720e551257",
            modifications=_SKY_PREP,
            profile={
                "role": "SKY",
                "sky_layout": "EQUIRECTANGULAR",
                "notes": "Poly Haven pure-sky: the lower half is a mirrored sky fill, not ground.",
            },
        ),
        ImageFile(
            asset_id="tr-footprint",
            kind="sprite",
            display_name="Footprint",
            source_url="original:/Coding/asset-sources/env-01/generator/gen_sprites.py",
            author="Learning Adventure Island (original)",
            licence_id="original",
            source_sha256="48911eb8683102643f03765bac93bd0802e0a051683c90aafdf27c2dce3ca597",
            prepared_sha256="f271fdc39fecad4dae55d9e53da8f1410a22c34ddb1e30f9128207e1e9d099bc",
            modifications=_SPRITE_PREP,
            profile={
                "role": "DECAL",
                "alpha_mode": "BLEND",
                "world_width_m": 0.15,
                "decal_depth_m": 0.1,
            },
        ),
        ImageFile(
            asset_id="tr-treasure-x",
            kind="sprite",
            display_name="Treasure X",
            source_url="original:/Coding/asset-sources/env-01/generator/gen_sprites.py",
            author="Learning Adventure Island (original)",
            licence_id="original",
            source_sha256="48911eb8683102643f03765bac93bd0802e0a051683c90aafdf27c2dce3ca597",
            prepared_sha256="9086e5948fbfd651c5c6afc2390d5174ca50a32866abee632cb70dc7cad40439",
            modifications=_SPRITE_PREP,
            profile={
                "role": "DECAL",
                "alpha_mode": "BLEND",
                "world_width_m": 1.0,
                "decal_depth_m": 0.1,
            },
        ),
        ImageFile(
            asset_id="tr-starfish",
            kind="sprite",
            display_name="Starfish",
            source_url="original:/Coding/asset-sources/env-01/generator/gen_sprites.py",
            author="Learning Adventure Island (original)",
            licence_id="original",
            source_sha256="48911eb8683102643f03765bac93bd0802e0a051683c90aafdf27c2dce3ca597",
            prepared_sha256="99acb55095a1b74e8a3e91efc0fc7f9ffa842892b2d79b7e6545768df017fb73",
            modifications=_SPRITE_PREP,
            profile={
                "role": "SPRITE",
                "alpha_mode": "BLEND",
                "world_width_m": 0.3,
                "placement": "GROUND",
            },
        ),
        ImageFile(
            asset_id="tr-distant-island",
            kind="sprite",
            display_name="Distant island",
            source_url="original:/Coding/asset-sources/env-01/generator/gen_sprites.py",
            author="Learning Adventure Island (original)",
            licence_id="original",
            source_sha256="48911eb8683102643f03765bac93bd0802e0a051683c90aafdf27c2dce3ca597",
            prepared_sha256="d76da92c355d6f042f8598f16250ddba4550f3e7742f7ca18d04d59d2ae8f0e9",
            modifications=_SPRITE_PREP,
            profile={
                "role": "BACKDROP",
                "alpha_mode": "BLEND",
                "world_width_m": 40.0,
                "placement": "BILLBOARD_Y",
            },
        ),
        ImageFile(
            asset_id="tr-sparkle",
            kind="sprite",
            display_name="Sparkle",
            source_url="original:/Coding/asset-sources/env-01/generator/gen_sprites.py",
            author="Learning Adventure Island (original)",
            licence_id="original",
            source_sha256="48911eb8683102643f03765bac93bd0802e0a051683c90aafdf27c2dce3ca597",
            prepared_sha256="1c09a554b9e4073efd5ab51a0d51ee3b95ed63fd62ec525de9448e0631761c3c",
            modifications=_SPRITE_PREP,
            profile={
                "role": "PARTICLE",
                "alpha_mode": "BLEND",
                "world_width_m": 0.5,
                "blending": "ADDITIVE",
            },
        ),
        ImageFile(
            asset_id="tr-smoke-puff",
            kind="sprite",
            display_name="Soft puff",
            source_url="original:/Coding/asset-sources/env-01/generator/gen_sprites.py",
            author="Learning Adventure Island (original)",
            licence_id="original",
            source_sha256="48911eb8683102643f03765bac93bd0802e0a051683c90aafdf27c2dce3ca597",
            prepared_sha256="b8bf361d318851dfcbbbc9dac324168641a4ba49d196676473df4382d528e34a",
            modifications=_SPRITE_PREP,
            profile={
                "role": "PARTICLE",
                "alpha_mode": "BLEND",
                "world_width_m": 0.6,
                "blending": "NORMAL",
            },
        ),
    ),
    materials=(
        MaterialSpec(
            "tr-wooden-dock",
            "Wooden dock planks",
            maps={"baseColor": "tr-dock-planks-albedo", "normal": "tr-dock-planks-normal"},
            uv={"metresPerRepeat": 2.0},
        ),
    ),
)

IMAGE_PACKS: dict[str, ImagePack] = {pack.pack_id: pack for pack in (ENV_PILOT_IMAGES,)}


# --- the import ----------------------------------------------------------------------------------


def import_image_pack(
    pack: ImagePack,
    source: Path,
    *,
    dry_run: bool = False,
    publish: bool = False,
    allow_shared_storage: bool = False,
    only: tuple[str, ...] = (),
    user=None,
) -> ImagePackReport:
    """Store each prepared file of `pack` found in the directory `source` (see the module doc)."""
    if dry_run and publish:
        raise PackRefused("--dry-run and --publish cannot be combined.")
    check_environment(dry_run=dry_run, publish=publish, allow_shared_storage=allow_shared_storage)
    report = ImagePackReport(pack_id=pack.pack_id, storage=storage_backend())
    source = Path(source)
    if not source.is_dir():
        raise PackRefused(f"{source} is not a directory.")
    for image in pack.files:
        if only and image.asset_id not in only:
            continue
        _import_one(pack, image, source, report, dry_run=dry_run, publish=publish, user=user)
    for spec in pack.materials:
        if only and spec.asset_id not in only:
            continue
        _material(pack, spec, report, dry_run=dry_run, publish=publish, user=user)
    return report


def _import_one(pack, image, source, report, *, dry_run, publish, user) -> None:
    entry = {"asset": image.asset_id, "kind": image.kind}
    path = source / image.file_name
    if not path.is_file() or path.is_symlink():
        report.unresolved.append({**entry, "reason": "missing_file"})
        return
    if path.stat().st_size > MAX_IMAGE_BYTES:
        report.unresolved.append({**entry, "reason": "too_large"})
        return
    data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if digest != image.prepared_sha256:
        # Never upload bytes other than the ones whose licence and preparation were recorded.
        report.unresolved.append({**entry, "reason": "checksum_mismatch", "sha256": digest})
        return
    asset = _definition(pack, image, report, dry_run=dry_run)
    if asset is None:
        return
    existing = _existing(asset, digest)
    if existing is not None:
        report.skipped.append({**entry, "version": existing.number, "status": existing.status})
        version = existing
    else:
        try:
            with path.open("rb") as handle:
                version = services.upload_version(
                    asset,
                    handle,
                    original_filename=image.file_name,
                    user=user,
                    extra_metadata={"provenance": pack.provenance(image)},
                    notes=f"Image pack {pack.pack_id}: {image.author}, {image.licence_id}.",
                    dry_run=dry_run,
                )
        except services.AssetActionRefused as refused:
            report.unresolved.append({**entry, **refusal_entry(refused)})
            return
        if dry_run:
            report.imported.append({**entry, "sha256": digest, "version": None})
            return
        report.imported.append(
            {**entry, "sha256": digest, "version": version.number, "bytes": version.size_bytes}
        )
    if not _profile(image, asset, version, report):
        return
    if not publish or version.status != VersionStatus.VALIDATED:
        return
    try:
        version = services.publish_version(version, user=user)
    except services.AssetActionRefused as refused:
        report.unresolved.append({**entry, **refusal_entry(refused)})
        return
    report.published.append({**entry, "version": version.number})


def _definition(pack, image, report, *, dry_run) -> ContentAsset | None:
    entry = {"asset": image.asset_id, "kind": image.kind}
    category = KIND_CATEGORY.get(image.kind)
    if category is None:
        report.unresolved.append({**entry, "reason": "unknown_kind"})
        return None
    asset = ContentAsset.objects.filter(asset_id=image.asset_id).first()
    if asset is not None:
        if asset.status != AssetStatus.ACTIVE:
            report.unresolved.append({**entry, "reason": "asset_retired"})
            return None
        if asset.kind != image.kind:
            report.unresolved.append({**entry, "reason": "asset_kind_conflict"})
            return None
        return asset  # an administrator's definition is never edited
    asset = ContentAsset(
        asset_id=image.asset_id,
        kind=image.kind,
        category=category,
        origin=AssetOrigin.DJANGO,
        display_name=image.display_name,
        description=f"{pack.title}: {image.display_name}. {image.author}, {image.licence_id}.",
        tags=list(pack.tags),
        source={"provenance": pack.provenance(image)},
    )
    asset.full_clean()
    if not dry_run:
        asset.save()
    report.created_definitions.append(image.asset_id)
    return asset


def _existing(asset, sha256: str) -> AssetVersion | None:
    if asset.pk is None:
        return None
    return (
        asset.versions.exclude(status=VersionStatus.REJECTED)
        .filter(sha256=sha256)
        .order_by("number")
        .first()
    )


def _profile(image, asset, version, report) -> bool:
    """Save the declared profile as the asset's default, checked against `version`.

    An existing default profile is an administrator's and is kept. Returns False (and reports
    why) when the declared profile does not fit this file, so the file is not published."""
    entry = {"asset": image.asset_id, "kind": image.kind}
    unknown = set(image.profile) - PROFILE_FIELDS
    if unknown:
        report.unresolved.append({**entry, "reason": "profile_invalid", "fields": sorted(unknown)})
        return False
    if asset.image_profiles.filter(version__isnull=True).exists():
        report.profiles.append({**entry, "profile": "kept"})
        return True
    fields = {
        "colour_space": image_profiles.default_colour_space(image.profile["role"]),
        **image.profile,
    }
    # Judge the profile against this file (its size, alpha and shape), then store it as the
    # asset's default so every later version of the file is drawn the same way.
    errors, warnings = image_profiles.profile_problems(
        ImageProfile(asset=asset, version=version, **fields)
    )
    if errors:
        report.unresolved.append(
            {
                **entry,
                "reason": "profile_invalid",
                "problems": {k: list(v) for k, v in errors.items()},
            }
        )
        return False
    row = ImageProfile(asset=asset, **fields)
    row.full_clean()
    row.save()
    report.profiles.append({**entry, "profile": "created", "warnings": list(warnings)})
    return True


def _material(pack, spec, report, *, dry_run, publish, user) -> None:
    entry = {"asset": spec.asset_id, "kind": materials.KIND}
    asset = ContentAsset.objects.filter(asset_id=spec.asset_id).first()
    if asset is not None and asset.kind != materials.KIND:
        report.unresolved.append({**entry, "reason": "asset_kind_conflict"})
        return
    if asset is not None and asset.status != AssetStatus.ACTIVE:
        report.unresolved.append({**entry, "reason": "asset_retired"})
        return
    if dry_run:
        report.materials.append({**entry, "state": "would_create" if asset is None else "exists"})
        return
    if asset is None:
        asset = ContentAsset(
            asset_id=spec.asset_id,
            kind=materials.KIND,
            category=MATERIAL_CATEGORY,
            origin=AssetOrigin.DJANGO,
            display_name=spec.display_name,
            description=f"{pack.title}: {spec.display_name} (material over pack textures).",
            tags=list(pack.tags),
        )
        asset.full_clean()
        asset.save()
        report.created_definitions.append(spec.asset_id)
    row, _ = MaterialDefinition.objects.get_or_create(asset=asset)
    if row.definition:
        report.materials.append({**entry, "state": "kept"})  # an administrator's material
        return
    problems = materials.body_problems(spec.body())
    if problems:
        report.unresolved.append({**entry, "reason": "material_invalid", "problems": problems})
        return
    if user is None:
        # Authoring needs a staff account; staff draft and publish it in Django Admin.
        report.materials.append({**entry, "state": "needs_staff"})
        return
    from apps.catalog import authoring

    draft = authoring.create_draft(row, spec.body(), user=user, note=f"Image pack {pack.pack_id}")
    if not publish:
        report.materials.append({**entry, "state": "drafted", "revision": str(draft.pk)})
        return
    authoring.publish(draft, user=user)
    report.materials.append({**entry, "state": "published", "revision": str(draft.pk)})
