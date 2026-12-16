"""ASSET-LIC-03 (OD-9 audit, manager request 2026-12-12): the CC-BY `feather` is quarantined.

`feather` is CC-BY-4.0, which ADR-028 bars, its licence was never confirmed, and the owner chose to
replace it (D-LIC-1). Until now it was held only by convention: an operator could still publish
it with `--licence-confirmed` (since removed). On `licences.QUARANTINED`, no path can publish a
version, so the Pirate's Leap Parrot Feather is never "deliverable" and the game keeps drawing
its procedural feather.
Nothing is deleted.
"""

import io

import pytest

from apps.assets import licences
from apps.assets.licence_audit import declared_pack_rows
from apps.assets.models import VersionStatus
from apps.assets.services import (
    AssetActionRefused,
    publish_refusal,
    publish_version,
    upload_version,
)
from apps.assets.tests.helpers import glb_bytes
from apps.catalog.models import ContentAsset
from apps.game_sessions.play_state import _deliverable

CC_BY_CONFIRMED = {
    "provenance": {
        "licenceId": "CC-BY-4.0",
        "licenceStatus": "confirmed",
        "author": "dudecon",
        "sourceUrl": "https://sketchfab.com/3d-models/light-princess-feather-lowpoly-"
        "d423b5a3e60c43faa21953c9b14e105b",
    }
}


def test_the_feather_is_quarantined_and_the_pirate_still_is():
    assert "CC-BY-4.0" in licences.quarantine_reason("feather")
    assert licences.quarantine_reason("npc-pip-pirate")


def test_the_declared_feather_pack_now_reports_quarantined():
    rows = {r["asset_id"]: r for r in declared_pack_rows()}
    assert rows["feather"]["reason"] == "quarantined"
    assert rows["feather"]["pack"] == "dudecon-light-princess-feather"  # the declaration is kept


@pytest.mark.postgres
@pytest.mark.django_db
def test_no_path_publishes_it_even_with_a_confirmed_licence_and_it_is_never_deliverable():
    """The gate is in `publish_version`, which the Admin, commands and pack imports all use."""
    asset = ContentAsset.objects.create(
        asset_id="feather",
        kind="prop",
        category="prop",
        display_name="Feather",
        origin="DJANGO",
    )
    data = glb_bytes()
    version = upload_version(
        asset, io.BytesIO(data), original_filename="feather.glb", extra_metadata=CC_BY_CONFIRMED
    )
    assert version.status == VersionStatus.VALIDATED

    assert publish_refusal(version).code == "provenance_required"  # what the Admin shows
    with pytest.raises(AssetActionRefused) as refused:
        publish_version(version)
    assert refused.value.code == "provenance_required"

    version.refresh_from_db()
    asset.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED
    assert asset.default_version is None
    # The region catalog therefore never offers the model: the client draws its procedural
    # feather (`pickupLook`, `regionPlayScene` FEATHER_NAME), exactly as before.
    assert _deliverable(asset) is False


@pytest.mark.postgres
@pytest.mark.django_db
def test_an_unrelated_cc0_model_still_publishes():
    asset = ContentAsset.objects.create(
        asset_id="prop-not-quarantined",
        kind="prop",
        category="prop",
        display_name="Prop",
        origin="DJANGO",
    )
    cc0 = {  # D-H1: confirmed, permitted and with its OD-7 evidence (synthetic values)
        "provenance": {
            "licenceId": "CC0-1.0",
            "licenceStatus": "confirmed",
            "author": "LAI tests",
            "sourceUrl": "https://example.org/lai-tests/prop",
            "obtainedOn": "2026-01-01",
            "licenceEvidenceArchive": "docs/assets/licence-evidence/kenney-castle-kit/License.txt",
        }
    }
    data = glb_bytes()
    version = upload_version(
        asset, io.BytesIO(data), original_filename="prop.glb", extra_metadata=cc0
    )
    published = publish_version(version)
    assert published.status == VersionStatus.PUBLISHED
