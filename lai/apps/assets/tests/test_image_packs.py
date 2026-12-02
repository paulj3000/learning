"""Licensed environment image packs delivered through the Asset Library (LAI-ENV, ADR-074)."""

import hashlib

import pytest
from django.core.management import CommandError, call_command

from apps.assets import image_packs
from apps.assets.image_packs import ImageFile, ImagePack, MaterialSpec, import_image_pack
from apps.assets.licences import PERMITTED
from apps.assets.model_packs import PackRefused
from apps.assets.models import AssetVersion, ImageProfile, MaterialDefinition
from apps.catalog.models import ContentAsset

from .test_environment_assets import staff_user, webp_lossless

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

SAND = webp_lossless(16, 16)
NORMAL = webp_lossless(16, 16)[:-1] + b"\x01"  # different bytes, same facts
STAR = webp_lossless(16, 16, alpha=True)


def _image(asset_id, kind, data, profile, licence="CC0-1.0"):
    return ImageFile(
        asset_id=asset_id,
        kind=kind,
        display_name=asset_id,
        source_url="https://ambientcg.com/view?id=Test001",
        author="test",
        licence_id=licence,
        source_sha256="0" * 64,
        prepared_sha256=hashlib.sha256(data).hexdigest(),
        modifications="none",
        profile=profile,
    )


PACK = ImagePack(
    pack_id="test-images",
    title="Test images",
    licence_evidence="Each page shows CC0.",
    licence_verified_on="2026-12-01",
    owner_confirmation="test",
    tags=("test",),
    files=(
        _image(
            "test-sand",
            "texture",
            SAND,
            {"role": "SURFACE", "seamless": True, "metres_per_repeat": 2.0},
        ),
        _image(
            "test-sand-normal",
            "texture",
            NORMAL,
            {"role": "MATERIAL_MAP", "data_channel": "NORMAL", "normal_convention": "OPENGL"},
        ),
        _image(
            "test-star",
            "sprite",
            STAR,
            {
                "role": "SPRITE",
                "alpha_mode": "BLEND",
                "world_width_m": 0.3,
                "placement": "GROUND",
            },
            licence="original",
        ),
    ),
    materials=(
        MaterialSpec(
            "test-sand-material",
            "Test sand",
            maps={"baseColor": "test-sand", "normal": "test-sand-normal"},
            uv={"metresPerRepeat": 2.0},
        ),
    ),
)


@pytest.fixture
def source(tmp_path):
    (tmp_path / "test-sand.webp").write_bytes(SAND)
    (tmp_path / "test-sand-normal.webp").write_bytes(NORMAL)
    (tmp_path / "test-star.webp").write_bytes(STAR)
    return tmp_path


@pytest.fixture
def local_dev(settings):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    return settings


def test_imports_profiles_and_publishes_locally(source, local_dev):
    report = import_image_pack(PACK, source, publish=True)
    assert report.unresolved == []
    assert [i["asset"] for i in report.published] == ["test-sand", "test-sand-normal", "test-star"]
    sand = ContentAsset.objects.get(asset_id="test-sand")
    assert sand.kind == "texture" and sand.category == "texture"
    assert ContentAsset.objects.get(asset_id="test-star").category == "image"
    version = AssetVersion.objects.get(asset__asset_id="test-sand")
    assert version.status == "PUBLISHED" and sand.default_version_id == version.pk
    provenance = version.metadata["provenance"]
    assert provenance["licenceStatus"] == "confirmed" and provenance["licenceId"] in PERMITTED
    profile = ImageProfile.objects.get(asset=sand, version__isnull=True)
    assert profile.role == "SURFACE" and profile.metres_per_repeat == 2.0
    normal = ImageProfile.objects.get(asset__asset_id="test-sand-normal")
    assert normal.colour_space == "LINEAR" and normal.normal_convention == "OPENGL"
    # No staff account: the material is defined but waits for staff to author it.
    assert report.materials == [
        {"asset": "test-sand-material", "kind": "material", "state": "needs_staff"}
    ]
    assert MaterialDefinition.objects.get(asset__asset_id="test-sand-material").definition == {}


def test_a_staff_account_publishes_the_material(source, local_dev):
    user = staff_user()
    report = import_image_pack(PACK, source, publish=True, user=user)
    assert report.materials[0]["state"] == "published"
    body = MaterialDefinition.objects.get(asset__asset_id="test-sand-material").definition
    assert body["maps"]["baseColor"]["assetId"] == "test-sand"
    assert body["maps"]["normal"]["assetId"] == "test-sand-normal"
    assert body["uv"]["metresPerRepeat"] == 2.0
    # Re-running keeps the published material.
    again = import_image_pack(PACK, source, publish=True, user=user)
    assert again.materials[0]["state"] == "kept" and again.imported == []


def test_a_rerun_stores_nothing_new_and_keeps_profiles(source, local_dev):
    import_image_pack(PACK, source, publish=True)
    ImageProfile.objects.filter(asset__asset_id="test-sand").update(metres_per_repeat=3.0)
    again = import_image_pack(PACK, source, publish=True)
    assert again.imported == [] and len(again.skipped) == 3
    assert {p["profile"] for p in again.profiles} == {"kept"}
    assert ImageProfile.objects.get(asset__asset_id="test-sand").metres_per_repeat == 3.0
    assert AssetVersion.objects.count() == 3


def test_different_bytes_are_never_uploaded(source, local_dev):
    (source / "test-sand.webp").write_bytes(webp_lossless(32, 32))
    report = import_image_pack(PACK, source, publish=True)
    assert ("test-sand", "checksum_mismatch") in [
        (u["asset"], u["reason"]) for u in report.unresolved
    ]
    assert not ContentAsset.objects.filter(asset_id="test-sand").exists()


def test_a_profile_that_does_not_fit_the_file_stops_publication(source, local_dev):
    # A blended sprite needs an alpha channel; the sand has none.
    bad = ImagePack(
        **{
            **PACK.__dict__,
            "files": (
                _image(
                    "test-sand",
                    "sprite",
                    SAND,
                    {
                        "role": "SPRITE",
                        "alpha_mode": "BLEND",
                        "world_width_m": 0.3,
                        "placement": "GROUND",
                    },
                ),
            ),
            "materials": (),
        }
    )
    report = import_image_pack(bad, source, publish=True)
    assert [(u["asset"], u["reason"]) for u in report.unresolved] == [
        ("test-sand", "profile_invalid")
    ]
    assert report.published == []
    assert not ImageProfile.objects.filter(asset__asset_id="test-sand").exists()


def test_a_dry_run_writes_nothing(source, local_dev):
    report = import_image_pack(PACK, source, dry_run=True)
    assert len(report.imported) == 3
    assert report.materials[0]["state"] == "would_create"
    assert ContentAsset.objects.count() == 0 and AssetVersion.objects.count() == 0


def test_an_existing_definition_of_another_kind_is_not_touched(source, local_dev):
    ContentAsset.objects.create(
        asset_id="test-sand", kind="prop", category="prop", display_name="x", origin="DJANGO"
    )
    report = import_image_pack(PACK, source)
    assert ("test-sand", "asset_kind_conflict") in [
        (u["asset"], u["reason"]) for u in report.unresolved
    ]


@pytest.mark.parametrize(
    ("changes", "message"),
    [({"DEBUG": False}, "DEBUG is off"), ({"LAI_ASSET_STORAGE": "s3"}, "publish shared")],
)
def test_publishing_is_refused_outside_local_development(source, settings, changes, message):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    for key, value in changes.items():
        setattr(settings, key, value)
    with pytest.raises(PackRefused, match=message):
        import_image_pack(PACK, source, publish=True)
    assert AssetVersion.objects.count() == 0


def test_shared_storage_needs_the_explicit_flag(source, settings):
    settings.LAI_ASSET_STORAGE = "s3"
    with pytest.raises(PackRefused, match="allow-shared-storage"):
        import_image_pack(PACK, source)


def test_the_command_reports_and_fails_on_unresolved_files(source, local_dev, monkeypatch):
    from apps.assets.management.commands import import_image_pack as command

    monkeypatch.setattr(command, "IMAGE_PACKS", {"test-images": PACK})
    with pytest.raises(CommandError, match="Not in test-images: nope"):
        call_command("import_image_pack", pack="test-images", source=str(source), only=["nope"])
    with pytest.raises(CommandError, match="No staff account"):
        call_command("import_image_pack", pack="test-images", source=str(source), staff="ghost")
    (source / "test-star.webp").write_bytes(webp_lossless(8, 8, alpha=True))
    with pytest.raises(CommandError, match="1 item\\(s\\) unresolved"):
        call_command("import_image_pack", pack="test-images", source=str(source))
    assert AssetVersion.objects.filter(asset__asset_id="test-sand").exists()


def test_declared_packs_are_licensed_and_consistent():
    for pack in image_packs.IMAGE_PACKS.values():
        ids = [f.asset_id for f in pack.files]
        assert len(set(ids)) == len(ids)
        for image in pack.files:
            assert image.licence_id in PERMITTED
            assert image.kind in image_packs.KIND_CATEGORY
            assert set(image.profile) <= image_packs.PROFILE_FIELDS
            assert len(image.prepared_sha256) == 64
        for spec in pack.materials:
            assert set(spec.maps.values()) <= set(ids)
