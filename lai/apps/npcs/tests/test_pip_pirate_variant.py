"""The owner's pirate as Pirate Pip's second variant (2026-11-07): `add_pip_pirate_variant` uploads
the GLB through the Asset Library services (validated, published), adds the `pirate` variant
without touching `classic` or the shared `npc-pip` asset, is rerunnable, places the pirate in
Treasure Cove only when asked, and the runtime then serves the pirate's model and clip map.

The asset is quarantined until the owner supplies its provenance (D-LIC-2, 2026-12-07;
`test_pip_pirate_quarantine.py` proves nothing ships it). These tests keep the command's
behaviour for the day it is confirmed: each runs with the quarantine lifted."""

from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from apps.assets.models import VersionStatus
from apps.catalog.models import AssetOrigin, ContentAsset
from apps.npcs import pip_content as pip
from apps.npcs.management.commands.add_pip_pirate_variant import repo_root
from apps.npcs.models import NpcModelVariant, NpcPlacement

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


@pytest.fixture(autouse=True)
def provenance_confirmed(monkeypatch):
    """As if the owner had confirmed the pirate's source and licence."""
    from apps.assets import licences

    monkeypatch.setattr(licences, "QUARANTINED", {})


@pytest.fixture(autouse=True)
def pirate_provenance(monkeypatch):
    """D-H1: the command uploads the pirate with no provenance (none is recorded), so it can
    never be published. These tests simulate the owner having supplied it with a stand-in
    record; quarantine still refuses wherever it applies."""
    from apps.assets.tests.helpers import STAND_IN_PROVENANCE, with_provenance
    from apps.npcs.management.commands import add_pip_pirate_variant as command

    monkeypatch.setattr(
        command, "upload_version", with_provenance(command.upload_version, STAND_IN_PROVENANCE)
    )


def run(command: str, *args) -> str:
    out = StringIO()
    call_command(command, *args, stdout=out)
    return out.getvalue()


def area(child) -> str:
    return f"/api/v1/children/{child.pk}/regions/{pip.AREA_ID}/npcs/"


def test_the_bundled_file_is_in_the_repository():
    path = repo_root() / pip.PIRATE_MODEL_FILE
    assert path.is_file() and path.read_bytes()[:4] == b"glTF"


def test_needs_pip_first(treasure):
    with pytest.raises(CommandError, match="seed_npc_pip"):
        run("add_pip_pirate_variant")


def test_uploads_publishes_and_adds_the_variant_without_touching_classic(treasure):
    run("seed_npc_pip")
    classic_before = NpcModelVariant.objects.get(variant_key=pip.VARIANT_KEY)
    shared_before = ContentAsset.objects.get(asset_id=pip.MODEL_ASSET_ID).versions.count()

    out = run("add_pip_pirate_variant")
    assert "Asset npc-pip-pirate: created." in out
    assert "Model: uploaded; published version 1, clips Idle, Walk, Wave, Point." in out
    assert "Variant pirate: created." in out and "Validation: no problems." in out

    asset = ContentAsset.objects.get(asset_id=pip.PIRATE_ASSET_ID)
    assert asset.origin == AssetOrigin.DJANGO and asset.kind == "character"
    version = asset.default_version
    assert version.status == VersionStatus.PUBLISHED
    assert version.clips == list(pip.PIRATE_CLIPS)
    # No generic Mixamo take names and nothing outside the clip vocabulary.
    codes = {finding["code"] for finding in version.validation_report}
    assert not codes & {"generic_clip_name", "unknown_clip"}

    pirate = NpcModelVariant.objects.get(variant_key=pip.PIRATE_VARIANT_KEY)
    assert pirate.model_asset == asset and not pirate.is_default
    assert pirate.animation_map == pip.PIRATE_ANIMATION_MAP and pirate.scale == pip.PIRATE_SCALE
    classic = NpcModelVariant.objects.get(variant_key=pip.VARIANT_KEY)
    assert classic.is_default and classic.model_asset_id == classic_before.model_asset_id
    assert ContentAsset.objects.get(asset_id=pip.MODEL_ASSET_ID).versions.count() == shared_before
    # Not placed unless asked.
    assert NpcPlacement.objects.get(placement_key=pip.PLACEMENT_KEY).variant == classic


def test_a_rerun_changes_nothing(treasure):
    run("seed_npc_pip")
    run("add_pip_pirate_variant")
    again = run("add_pip_pirate_variant")
    assert "Asset npc-pip-pirate: exists." in again and "Model: unchanged" in again
    assert "Variant pirate: exists." in again
    assert ContentAsset.objects.get(asset_id=pip.PIRATE_ASSET_ID).versions.count() == 1


def test_a_file_that_fails_validation_is_refused(treasure, tmp_path):
    run("seed_npc_pip")
    bad = tmp_path / "pirate.glb"
    bad.write_bytes(b"not a model")
    with pytest.raises(CommandError, match="Model refused: invalid_file"):
        run("add_pip_pirate_variant", "--file", str(bad))
    assert not NpcModelVariant.objects.filter(variant_key=pip.PIRATE_VARIANT_KEY).exists()


def test_in_the_cove_the_runtime_serves_the_pirate(treasure, api):
    run("seed_npc_pip", "--publish")
    out = run("add_pip_pirate_variant", "--use-in-cove", "--publish")
    assert "Treasure Cove placement: now uses the pirate." in out
    assert "Publish: NPC release 2 is ACTIVE." in out

    body = api(treasure.families.a).get(area(treasure.families.a1)).json()
    [placement] = body["placements"]
    assert placement["variant"] == pip.PIRATE_VARIANT_KEY
    variants = {v["variantKey"]: v for v in body["characters"][pip.NPC_ID]["variants"]}
    assert set(variants) == {pip.VARIANT_KEY, pip.PIRATE_VARIANT_KEY}
    pirate = variants[pip.PIRATE_VARIANT_KEY]
    assert pirate["model"]["assetId"] == pip.PIRATE_ASSET_ID
    assert pirate["animationMap"] == pip.PIRATE_ANIMATION_MAP and pirate["scale"] == 1.25

    again = run("add_pip_pirate_variant", "--use-in-cove", "--publish")
    assert "already uses the pirate" in again and "Publish: unchanged" in again


# --- asynchronous model validation on (ADR-064) ---------------------------------------------------


@pytest.fixture
def queued(settings):
    """The flag on with the SQS backend (fake client): an upload stays a DRAFT with a queued job."""
    from apps.assets.tests.admin_jobs import use_fake_sqs
    from apps.jobs import services as jobs

    settings.LAI_ASSET_ASYNC_VALIDATION = "on"
    use_fake_sqs(settings)
    yield
    jobs.set_aws_clients()


def test_flag_on_a_queued_draft_stops_cleanly_and_a_rerun_publishes_after_it_passes(
    treasure, queued
):
    from apps.assets import processing
    from apps.assets.tests.admin_jobs import completed

    run("seed_npc_pip")
    out = run("add_pip_pirate_variant", "--use-in-cove", "--publish")
    assert "Model: queued for background validation; rerun this command after it passes." in out
    asset = ContentAsset.objects.get(asset_id=pip.PIRATE_ASSET_ID)
    [version] = asset.versions.all()
    assert version.status == VersionStatus.DRAFT and asset.default_version is None
    # No half state: no variant, the placement untouched, no NPC release published.
    assert not NpcModelVariant.objects.filter(variant_key=pip.PIRATE_VARIANT_KEY).exists()
    assert NpcPlacement.objects.get(placement_key=pip.PLACEMENT_KEY).variant.variant_key == (
        pip.VARIANT_KEY
    )
    assert "Publish:" not in out

    # A rerun while it is still queued says the same and makes no second version or job.
    again = run("add_pip_pirate_variant")
    assert "queued for background validation" in again
    assert asset.versions.count() == 1
    [job] = processing.validation_jobs(version)

    # The background validator passes it; the rerun then publishes and adds the variant.
    processing.apply(completed(job))
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED
    done = run("add_pip_pirate_variant")
    assert "Model: existing; published version 1" in done and "Variant pirate: created." in done
    version.refresh_from_db()
    assert version.status == VersionStatus.PUBLISHED


def test_flag_on_with_inline_jobs_validates_and_publishes_in_one_run(treasure, settings):
    settings.LAI_ASSET_ASYNC_VALIDATION = "on"
    run("seed_npc_pip")
    out = run("add_pip_pirate_variant")
    assert "Model: uploaded; published version 1" in out and "Variant pirate: created." in out
