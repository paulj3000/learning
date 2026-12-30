"""Retiring an asset a published look serves is refused (#246; ADR-097)."""

import pytest

from apps.assets import dependencies as asset_deps
from apps.assets import services as asset_services
from apps.avatars.tests.test_avatars import ready_fox
from apps.characters.dependencies import REFUSAL_CODE, SOURCE, usages
from apps.characters.models import AppearanceDefinition, AppearancePart
from apps.characters.tests.helpers import make

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def make_part(asset, status):
    return make(
        AppearancePart,
        key=f"hat-{status.lower()}",
        display_name="Hat",
        slot="hat",
        kind="MESH",
        asset=asset,
        socket="head",
        status=status,
    )


def test_the_provider_is_registered():
    assert SOURCE in asset_deps.registered_sources()


def test_a_published_part_blocks_retiring_its_asset():
    asset = ready_fox().model_asset
    make_part(asset, "PUBLISHED")
    # the model is also the available avatar's, so use a second asset-free path: look at usages
    from apps.characters.dependencies import usages

    [usage] = usages(asset)
    assert usage.blocks_retirement and usage.code == REFUSAL_CODE
    assert "hat-published" in usage.label and usage.details == {"part": "hat-published"}


@pytest.mark.parametrize("status", ["DRAFT", "IN_REVIEW", "APPROVED"])
def test_a_part_in_progress_is_reported_but_never_blocks(status):
    from apps.characters.dependencies import usages

    asset = ready_fox().model_asset
    make_part(asset, status)
    [usage] = usages(asset)
    assert not usage.blocks_retirement and not usage.historical


def test_an_archived_part_is_historical():
    from apps.characters.dependencies import usages

    asset = ready_fox().model_asset
    make_part(asset, "ARCHIVED")
    [usage] = usages(asset)
    assert usage.historical and not usage.blocks_retirement


def test_a_published_appearances_base_model_blocks_and_a_version_filter_applies():
    from apps.characters.dependencies import usages

    fox = ready_fox()
    asset = fox.model_asset
    make(
        AppearanceDefinition,
        key="fox-base",
        display_name="Fox",
        kind="WHOLE",
        base_asset=asset,
        status="PUBLISHED",
    )
    assert [u.blocks_retirement for u in usages(asset)] == [True]
    assert [u.blocks_retirement for u in usages(asset, asset.default_version)] == [True]


def test_the_asset_library_refuses_retirement_through_the_registry():
    asset = ready_fox().model_asset
    # the available avatar already blocks; remove that by making the avatar a draft first
    from apps.avatars.models import PlayerAvatar

    PlayerAvatar.objects.filter(model_asset=asset).update(status="DRAFT")
    make_part(asset, "PUBLISHED")
    with pytest.raises(asset_services.AssetActionRefused):
        asset_services.retire_asset(asset)


# --- shared clip library (LAI-14) ---------------------------------------------------------------


def _rig_with_library(ref):
    from apps.characters.models import Rig, RigVersion
    from apps.characters.tests.spec_fixtures import humanoid_spec

    spec = humanoid_spec()
    spec["clips"]["library_ref"] = ref
    return RigVersion.objects.create(
        rig=Rig.objects.create(key=f"r-{ref}", display_name="R"), version=1, spec=spec
    )


def test_an_approved_rig_blocks_retiring_its_clip_library():
    from apps.assets.tests.helpers import make_definition

    library = make_definition("shared-clips", kind="character", category="character")
    rig = _rig_with_library("shared-clips")
    rig.approve()
    found = usages(library)
    assert [(u.source, u.blocks_retirement) for u in found] == [("characters", True)]


def test_a_draft_or_archived_rig_does_not_block_its_clip_library():
    from apps.assets.tests.helpers import make_definition

    library = make_definition("shared-clips2", kind="character", category="character")
    rig = _rig_with_library("shared-clips2")
    assert [u.blocks_retirement for u in usages(library)] == [False]
    rig.approve()
    rig.status = "ARCHIVED"
    rig.save()
    assert [(u.blocks_retirement, u.historical) for u in usages(library)] == [(False, True)]
