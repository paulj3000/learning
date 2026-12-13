"""`collision.ensure_default_collision` (ASSET-COLLISION-01): one rule for giving an asset its
default `CollisionProfile`, create-only, shared by the model-pack import and realm seeds.

The model-pack import's own tests (`test_gameplay_prop_packs.py`: created, kept after an
administrator's edit, dry run writes nothing) pin the import's behaviour; the tests here pin the
helper, and that the import's report is unchanged.
"""

from types import SimpleNamespace

import pytest
from django.core.exceptions import ValidationError

from apps.assets import model_packs
from apps.assets.collision import ensure_default_collision
from apps.assets.models import CollisionProfile
from apps.assets.tests.helpers import make_definition, make_version
from apps.catalog.models import AssetOrigin, ContentAsset

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

CYLINDER = {"shape": "CYLINDER", "behavior": "SOLID", "radius": 0.55, "height": 0.45}


def defaults(asset):
    return CollisionProfile.objects.filter(asset=asset, version__isnull=True)


def test_creates_the_default_profile_with_the_fields_and_notes():
    asset = make_definition("campfire", kind="prop", category="prop")
    assert ensure_default_collision(asset, CYLINDER, notes="Default from a test.") == "created"
    (profile,) = defaults(asset)
    assert (profile.shape, profile.behavior, profile.radius, profile.height) == (
        "CYLINDER",
        "SOLID",
        0.55,
        0.45,
    )
    assert profile.notes == "Default from a test."


def test_keeps_an_existing_default_unchanged():
    asset = make_definition("campfire", kind="prop", category="prop")
    CollisionProfile.objects.create(asset=asset, shape="BOX", behavior="SOLID", notes="Staff.")
    assert ensure_default_collision(asset, CYLINDER, notes="Default from a test.") == "kept"
    assert list(defaults(asset).values_list("shape", "notes")) == [("BOX", "Staff.")]


def test_a_version_override_is_not_a_default():
    asset = make_definition("campfire", kind="prop", category="prop")
    version = make_version(asset)
    CollisionProfile.objects.create(asset=asset, version=version, shape="BOX", behavior="SOLID")
    assert ensure_default_collision(asset, CYLINDER, notes="n") == "created"
    assert defaults(asset).count() == 1
    assert CollisionProfile.objects.filter(asset=asset).count() == 2


def test_is_idempotent():
    asset = make_definition("campfire", kind="prop", category="prop")
    assert ensure_default_collision(asset, CYLINDER, notes="n") == "created"
    assert ensure_default_collision(asset, CYLINDER, notes="n") == "kept"
    assert defaults(asset).count() == 1


def test_a_dry_run_reports_created_and_writes_nothing():
    asset = make_definition("campfire", kind="prop", category="prop")
    assert ensure_default_collision(asset, CYLINDER, notes="n", dry_run=True) == "created"
    assert not CollisionProfile.objects.exists()


def test_a_dry_run_of_an_unsaved_definition_reports_created():
    asset = ContentAsset(
        asset_id="campfire", kind="prop", category="prop", origin=AssetOrigin.DJANGO
    )
    assert ensure_default_collision(asset, CYLINDER, notes="n", dry_run=True) == "created"
    assert not CollisionProfile.objects.exists()


def test_a_dry_run_still_reports_kept():
    asset = make_definition("campfire", kind="prop", category="prop")
    CollisionProfile.objects.create(asset=asset, shape="BOX", behavior="SOLID")
    assert ensure_default_collision(asset, CYLINDER, notes="n", dry_run=True) == "kept"


def test_an_invalid_profile_is_refused_and_nothing_is_saved():
    asset = make_definition("campfire", kind="prop", category="prop")
    with pytest.raises(ValidationError):
        ensure_default_collision(asset, {"shape": "NOT-A-SHAPE", "behavior": "SOLID"}, notes="n")
    assert not CollisionProfile.objects.exists()


# --- the model-pack import's report is unchanged ------------------------------------------------


def _report():
    return SimpleNamespace(collision=[])


def _model(collision):
    return SimpleNamespace(asset_id="campfire", collision=collision)


def test_the_pack_import_reports_created_with_the_fields_then_kept():
    asset = make_definition("campfire", kind="prop", category="prop")
    report = _report()
    model_packs._default_collision(asset, _model(CYLINDER), report, dry_run=False)
    assert report.collision == [{"asset": "campfire", "status": "created", **CYLINDER}]
    assert defaults(asset).get().notes == "Default from the campfire import."

    again = _report()
    model_packs._default_collision(asset, _model(CYLINDER), again, dry_run=False)
    assert again.collision == [{"asset": "campfire", "status": "kept"}]


def test_the_pack_import_skips_a_model_without_collision():
    asset = make_definition("campfire", kind="prop", category="prop")
    report = _report()
    model_packs._default_collision(asset, _model(None), report, dry_run=False)
    assert report.collision == []
    assert not CollisionProfile.objects.exists()
