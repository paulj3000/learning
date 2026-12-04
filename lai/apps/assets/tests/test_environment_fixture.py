"""The environmental browser-acceptance fixture (`seed_environment_fixture`, LAI-ENV, #227)."""

import json
from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from apps.assets import environment_fixture as fixture
from apps.assets.models import AssetVersion, ImageProfile, MaterialDefinition, VersionStatus
from apps.assets.resolver import parse_references, resolve

pytestmark = pytest.mark.django_db


@pytest.fixture
def local_dev(settings):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    return settings


def entries(*ids):
    return {entry["id"]: entry for entry in resolve(parse_references(",".join(ids)))}


def test_the_images_are_generated_valid_pngs():
    for make in (fixture.checker_png, fixture.flat_normal_png, fixture.grey_png, fixture.spark_png):
        data = make()
        assert data.startswith(b"\x89PNG\r\n\x1a\n")
        assert data[16:24] == (64).to_bytes(4, "big") * 2
    assert fixture.sky_png()[16:24] == (128).to_bytes(4, "big") + (64).to_bytes(4, "big")


def test_seed_uses_the_real_path_and_publishes_what_the_spec_needs(local_dev):
    report = fixture.seed()
    status = {item["asset"]: item["status"] for item in report.images}
    assert status == {
        fixture.CHECKER: VersionStatus.PUBLISHED,
        fixture.FLAT_NORMAL: VersionStatus.PUBLISHED,
        fixture.UNPUBLISHED: VersionStatus.VALIDATED,
        fixture.SKY: VersionStatus.PUBLISHED,
        fixture.SPARK: VersionStatus.PUBLISHED,
    }
    # Uploaded by the staff account with provenance the licence gate accepted.
    checker = AssetVersion.objects.get(asset__asset_id=fixture.CHECKER)
    assert checker.metadata["provenance"]["licenceId"] == "original"
    assert checker.uploaded_by.admin_username == fixture.STAFF_USERNAME
    assert ImageProfile.objects.get(asset__asset_id=fixture.FLAT_NORMAL).colour_space == "LINEAR"
    assert {item["state"] for item in report.materials} == {"published"}
    assert MaterialDefinition.objects.get(asset__asset_id=fixture.MATERIAL).definition


def test_the_resolver_returns_the_values_the_spec_asserts(local_dev):
    fixture.seed()
    found = entries(fixture.CHECKER, fixture.MATERIAL, fixture.MISSING_MATERIAL)
    surface = found[fixture.CHECKER]["render"]
    assert surface["role"] == "SURFACE" and surface["colourSpace"] == "srgb"
    assert surface["sampling"]["metresPerRepeat"] == 1.0
    assert found[fixture.MATERIAL]["status"] == "resolved"
    assert found[fixture.MISSING_MATERIAL]["status"] == "resolved"
    material = found[fixture.MATERIAL]["material"]
    assert material["uv"]["metresPerRepeat"] == 2.0
    assert material["factors"]["roughness"] == 0.8
    assert material["factors"]["baseColor"] == 0xFFFFFF
    assert set(material["maps"]) == {"baseColor", "normal"}
    # The missing material resolves; its one map is not deliverable.
    missing = found[fixture.MISSING_MATERIAL]["material"]
    assert missing["maps"]["baseColor"]["status"] == "unavailable"


def test_the_unpublished_texture_does_not_resolve(local_dev):
    fixture.seed()
    assert entries(fixture.UNPUBLISHED)[fixture.UNPUBLISHED]["status"] == "unavailable"


def test_seeding_again_changes_nothing(local_dev):
    fixture.seed()
    before = sorted(AssetVersion.objects.values_list("pk", "status"))
    again = fixture.seed()
    assert sorted(AssetVersion.objects.values_list("pk", "status")) == before
    assert {item["state"] for item in again.materials} == {"kept"}
    assert not any(item["stored"] for item in again.images)


@pytest.mark.parametrize(
    "overrides, reason",
    [({"DEBUG": False}, "DEBUG is off"), ({"LAI_ASSET_STORAGE": "s3"}, "publish shared")],
)
def test_it_refuses_outside_local_development(settings, overrides, reason):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    for name, value in overrides.items():
        setattr(settings, name, value)
    with pytest.raises(CommandError, match=reason):
        call_command("seed_environment_fixture")
    assert not AssetVersion.objects.exists()


def test_the_command_reports_json(local_dev):
    out = StringIO()
    call_command("seed_environment_fixture", "--json", stdout=out)
    report = json.loads(out.getvalue())
    assert len(report["images"]) == 5 and len(report["materials"]) == 2


def test_the_sky_and_spark_resolve_for_wave_d(local_dev):
    fixture.seed()
    found = entries(fixture.SKY, fixture.SPARK)
    sky = found[fixture.SKY]
    assert sky["status"] == "resolved" and sky["render"]["role"] == "SKY"
    assert sky["render"]["sky"]["layout"] == "EQUIRECTANGULAR"
    assert sky["render"]["colourSpace"] == "srgb"
    spark = found[fixture.SPARK]
    assert spark["status"] == "resolved" and spark["kind"] == "sprite"
    assert spark["render"]["role"] == "PARTICLE"
    assert spark["render"]["particle"]["blending"] == "ADDITIVE"
