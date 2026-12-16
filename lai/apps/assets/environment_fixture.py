"""A small environmental fixture for local and browser acceptance tests (LAI-ENV, ADR-074).

`manage.py seed_environment_fixture` stores, through the real Asset Library path, the images and
materials an `env-assets/1` browser spec asserts on (LAI 04, #227):

- `e2e-env-checker`: texture, SURFACE, seamless, 1 m per repeat, published.
- `e2e-env-flat-normal`: texture, MATERIAL_MAP NORMAL (OpenGL, linear), published.
- `e2e-env-checker-material`: baseColor -> the checker, normal -> the flat normal, 2 m per
  repeat, roughness 0.8, published.
- `e2e-env-missing-material`: baseColor -> `e2e-env-unpublished`; it resolves, its map does not.
- `e2e-env-unpublished`: texture, uploaded and profiled, never published.
- `e2e-env-sky`: texture, SKY, equirectangular (2:1), published (Wave D, #233).
- `e2e-env-spark`: sprite, PARTICLE, additive, 0.5 m, published (Wave D, #233).

The images are generated here (an original checker and a flat normal, 64 px), so no binary is
committed. Each goes through `services.upload_version` (validation), then its default
`ImageProfile`, then `services.publish_version` (so the D-3 licence gate runs on a profiled
image). Materials are drafted and published through `catalog.authoring` by a dedicated staff
account holding only the two content permissions. Re-running changes nothing. It refuses outside
local development: never S3, never a remote database (`model_packs.local_publication_problems`).
"""

from __future__ import annotations

import io
import struct
import zlib
from dataclasses import dataclass, field

from django.contrib.auth.models import Permission
from django.db import transaction

from apps.assets import image_profiles, materials, services
from apps.assets.model_packs import PackRefused, local_publication_problems
from apps.assets.models import ImageProfile, MaterialDefinition, VersionStatus
from apps.catalog.models import AssetOrigin, ContentAsset
from apps.users.models import ADMIN_ONLY_SUB_PREFIX, ParentAccount

STAFF_USERNAME = "e2e-env-author"
STAFF_PERMISSIONS = ("catalog.edit_content_draft", "catalog.publish_content")
SIZE = 64
TAGS = ["e2e", "test-fixture"]
PROVENANCE = {
    "licenceId": "original",
    "licenceStatus": "confirmed",
    "author": "Learning Adventure Island (generated test fixture)",
    # D-H1: how it was made (the `original` evidence). The declaration in this reviewed module is
    # what `services.confirm_licence_declared` records (`PACK_ID`); local development only.
    "creationRecord": "Generated in code by apps/assets/environment_fixture.py; no source file.",
}
#: The code declaration `licence_audit.declared_approval` knows this fixture by (D-H1).
PACK_ID = "environment-fixture"

CHECKER = "e2e-env-checker"
FLAT_NORMAL = "e2e-env-flat-normal"
UNPUBLISHED = "e2e-env-unpublished"
MATERIAL = "e2e-env-checker-material"
MISSING_MATERIAL = "e2e-env-missing-material"
SKY = "e2e-env-sky"
SPARK = "e2e-env-spark"
KIND_CATEGORY = {"texture": "texture", "sprite": "image", "material": "texture"}


def _png(rows: list[bytes]) -> bytes:
    """An 8-bit RGB PNG from equal rows of 3 bytes per pixel."""

    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    header = struct.pack(">IIBBBBB", len(rows[0]) // 3, len(rows), 8, 2, 0, 0, 0)
    raw = b"".join(b"\x00" + row for row in rows)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def checker_png() -> bytes:
    """Eight by eight squares, warm sand and teal: unmistakable when it renders."""
    light, dark = bytes((0xE8, 0xD3, 0xA2)), bytes((0x2A, 0x7F, 0x86))
    square = SIZE // 8
    return _png(
        [
            b"".join(light if (x // square + y // square) % 2 == 0 else dark for x in range(SIZE))
            for y in range(SIZE)
        ]
    )


def flat_normal_png() -> bytes:
    """A flat tangent-space normal map: every pixel (128, 128, 255)."""
    return _png([bytes((128, 128, 255)) * SIZE for _ in range(SIZE)])


def grey_png() -> bytes:
    return _png([bytes((0x80, 0x80, 0x80)) * SIZE for _ in range(SIZE)])


def sky_png() -> bytes:
    """A 2:1 equirectangular sky, 128 x 64: deep blue at the zenith to pale at the horizon."""
    width, height = SIZE * 2, SIZE
    rows = []
    for y in range(height):
        t = y / (height - 1)
        pixel = bytes(round(a + (b - a) * t) for a, b in ((0x1E, 0xC8), (0x5A, 0xE6), (0xB4, 0xF5)))
        rows.append(pixel * width)
    return _png(rows)


def spark_png() -> bytes:
    """A soft white dot on black, for additive blending (black adds nothing)."""
    centre, radius = (SIZE - 1) / 2, SIZE / 2
    rows = []
    for y in range(SIZE):
        row = bytearray()
        for x in range(SIZE):
            d = ((x - centre) ** 2 + (y - centre) ** 2) ** 0.5 / radius
            v = round(255 * max(0.0, 1.0 - d) ** 2)
            row += bytes((v, v, v))
        rows.append(bytes(row))
    return _png(rows)


@dataclass(frozen=True)
class FixtureImage:
    asset_id: str
    display_name: str
    data: object  # () -> bytes
    profile: dict
    publish: bool = True
    kind: str = "texture"


IMAGES = (
    FixtureImage(
        CHECKER,
        "E2E checker surface",
        checker_png,
        {"role": "SURFACE", "seamless": True, "metres_per_repeat": 1.0},
    ),
    FixtureImage(
        FLAT_NORMAL,
        "E2E flat normal map",
        flat_normal_png,
        {
            "role": "MATERIAL_MAP",
            "data_channel": "NORMAL",
            "normal_convention": "OPENGL",
            "seamless": True,
        },
    ),
    FixtureImage(
        UNPUBLISHED,
        "E2E never-published surface",
        grey_png,
        {"role": "SURFACE", "seamless": True, "metres_per_repeat": 1.0},
        publish=False,
    ),
    FixtureImage(
        SKY,
        "E2E equirectangular sky",
        sky_png,
        {"role": "SKY", "sky_layout": "EQUIRECTANGULAR"},
    ),
    FixtureImage(
        SPARK,
        "E2E additive spark",
        spark_png,
        {"role": "PARTICLE", "blending": "ADDITIVE", "world_width_m": 0.5},
        kind="sprite",
    ),
)

#: The assets this module declares (`licence_audit.declared_approval`).
ASSET_IDS = frozenset(image.asset_id for image in IMAGES)


def material_bodies() -> dict[str, dict]:
    checker = materials.empty_body(MATERIAL)
    checker["maps"]["baseColor"] = {"assetId": CHECKER}
    checker["maps"]["normal"] = {"assetId": FLAT_NORMAL}
    checker["uv"]["metresPerRepeat"] = 2.0
    checker["factors"]["roughness"] = 0.8
    checker["factors"]["baseColor"] = 0xFFFFFF
    missing = materials.empty_body(MISSING_MATERIAL)
    missing["maps"]["baseColor"] = {"assetId": UNPUBLISHED}
    return {MATERIAL: checker, MISSING_MATERIAL: missing}


@dataclass
class FixtureReport:
    images: list[dict] = field(default_factory=list)
    materials: list[dict] = field(default_factory=list)


def seed() -> FixtureReport:
    """Store the fixture; safe to repeat. Raises PackRefused outside local development."""
    problems = local_publication_problems()
    if problems:
        raise PackRefused("Refusing to seed the environment fixture: " + "; ".join(problems) + ".")
    report = FixtureReport()
    with transaction.atomic():
        user = _staff()
        for image in IMAGES:
            report.images.append(_image(image, user))
        for asset_id, body in material_bodies().items():
            report.materials.append(_material(asset_id, body, user))
    return report


def _staff() -> ParentAccount:
    account, _ = ParentAccount.objects.get_or_create(
        cognito_sub=f"{ADMIN_ONLY_SUB_PREFIX}{STAFF_USERNAME}",
        defaults={"admin_username": STAFF_USERNAME, "is_staff": True},
    )
    for name in STAFF_PERMISSIONS:
        app, codename = name.split(".")
        account.user_permissions.add(
            Permission.objects.get(content_type__app_label=app, codename=codename)
        )
    return ParentAccount.objects.get(pk=account.pk)  # fresh permission cache


def _definition(asset_id: str, kind: str, display_name: str) -> ContentAsset:
    asset = ContentAsset.objects.filter(asset_id=asset_id).first()
    if asset is not None:
        if asset.kind != kind:
            raise PackRefused(f"{asset_id} exists with kind {asset.kind!r}, not {kind!r}.")
        return asset
    asset = ContentAsset(
        asset_id=asset_id,
        kind=kind,
        category=KIND_CATEGORY[kind],
        origin=AssetOrigin.DJANGO,
        display_name=display_name,
        description="Generated test fixture for environmental browser acceptance (LAI-ENV).",
        tags=TAGS,
        source={"provenance": PROVENANCE},
    )
    asset.full_clean()
    asset.save()
    return asset


def _image(image: FixtureImage, user) -> dict:
    asset = _definition(image.asset_id, image.kind, image.display_name)
    data = image.data()
    version = asset.versions.exclude(status=VersionStatus.REJECTED).order_by("number").first()
    stored = version is None
    if stored:
        version = services.upload_version(
            asset,
            io.BytesIO(data),
            original_filename=f"{image.asset_id}.png",
            user=user,
            extra_metadata={"provenance": PROVENANCE},
            notes="Environmental test fixture (generated).",
        )
    if not asset.image_profiles.filter(version__isnull=True).exists():
        fields = {
            "colour_space": image_profiles.default_colour_space(image.profile["role"]),
            **image.profile,
        }
        # Judge it against this file (size, alpha, a sky's 2:1 shape) as staff upload would.
        errors, _warnings = image_profiles.profile_problems(
            ImageProfile(asset=asset, version=version, **fields)
        )
        if errors:
            raise PackRefused(f"{image.asset_id}: profile does not fit the file: {errors}.")
        row = ImageProfile(asset=asset, **fields)
        row.full_clean()
        row.save()
    if image.publish and version.status == VersionStatus.VALIDATED:
        # D-H1: generated here and declared in this module, so its licence is confirmed by the
        # declaration (code-only; Django Admin cannot reach it).
        version = services.confirm_licence_declared(version)
        version = services.publish_version(version, user=user)
    return {
        "asset": image.asset_id,
        "version": version.number,
        "status": version.status,
        "stored": stored,
    }


def _material(asset_id: str, body: dict, user) -> dict:
    from apps.catalog import authoring

    asset = _definition(asset_id, materials.KIND, asset_id.replace("-", " ").capitalize())
    row, _ = MaterialDefinition.objects.get_or_create(asset=asset)
    if row.definition:
        return {"asset": asset_id, "state": "kept"}
    draft = authoring.create_draft(row, body, user=user, note="Environmental test fixture")
    authoring.publish(draft, user=user)
    return {"asset": asset_id, "state": "published"}
