"""Asset navigation metadata checks (ASSET-NAV-01; `apps/assets/navigation_metadata.py`)."""

import copy

import pytest

from apps.assets import navigation_metadata as nav
from apps.assets.models import (
    AssetVersion,
    CollisionBehavior,
    CollisionProfile,
    CollisionShape,
    VersionStatus,
)
from apps.assets.tests.helpers import make_definition, make_version

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

# A 4 m wide, 3 m tall, 4 m deep hut, ground-pivoted.
HUT_BOUNDS = {"min": [-2.0, 0.0, -2.0], "max": [2.0, 3.0, 2.0]}
HUT_DIMENSIONS = {"x": 4.0, "y": 3.0, "z": 4.0}

NAVIGATION = {
    "schemaVersion": 1,
    "units": "m",
    "anchors": [
        {
            "id": "door-south",
            "kind": "DOOR",
            "position": [0.0, 0.0, 2.0],
            "facing": 0.0,
            "width": 1.6,
            "height": 2.2,
        }
    ],
    "interactionPoints": [{"id": "counter", "position": [0.0, 1.0, -1.5], "radius": 1.5}],
    "spawnSockets": [{"id": "outside-door", "position": [0.0, 0.0, 3.5], "facing": 3.14159}],
    "walkable": [{"id": "floor", "kind": "FLOOR", "min": [-1.9, -1.9], "max": [1.9, 1.9], "y": 0}],
}


def metadata(**navigation):
    block = copy.deepcopy(NAVIGATION)
    block.update(navigation)
    return {"bounds": copy.deepcopy(HUT_BOUNDS), "navigation": block}


def codes(findings, severity=None):
    return [f.code for f in findings if severity is None or f.severity == severity]


def hut(*, metadata_value=None, status=VersionStatus.PUBLISHED, dimensions=HUT_DIMENSIONS):
    asset = make_definition("hut", kind="prop", category="prop")
    return make_version(
        asset,
        status=status,
        metadata=metadata_value if metadata_value is not None else metadata(),
        dimensions=dimensions,
    )


# --- today's fields ---------------------------------------------------------------------------


def test_a_well_formed_version_has_no_findings():
    assert nav.version_findings(hut()) == []


def test_navigation_metadata_is_optional():
    version = hut(metadata_value={"bounds": HUT_BOUNDS})
    assert nav.version_findings(version) == []


def test_missing_bounds_and_dimensions_are_reported_but_not_an_error():
    findings = nav.validate({}, dimensions=None)
    assert codes(findings) == ["bounds_missing"]
    assert nav.errors(findings) == []


def test_older_versions_fall_back_to_their_dimensions():
    findings = nav.validate({}, dimensions=HUT_DIMENSIONS)
    assert codes(findings) == ["bounds_from_dimensions"]


@pytest.mark.parametrize(
    "bounds, code",
    [
        ({"min": [0, 0], "max": [1, 1, 1]}, "bounds_malformed"),
        ({"min": [0, 0, 0], "max": [1, 1, "1"]}, "bounds_malformed"),
        ({"min": [0, 0, 0], "max": [1, 1, float("nan")]}, "bounds_malformed"),
        ({"min": [0, 0, 0], "max": [1, 1, 1], "centre": [0, 0, 0]}, "bounds_malformed"),
        ([0, 0, 0], "bounds_malformed"),
        ({"min": [1, 0, 0], "max": [0, 1, 1]}, "bounds_inverted"),
        ({"min": [0, 0, 0], "max": [0, 0, 0]}, "bounds_empty"),
        ({"min": [-150, 0, -150], "max": [150, 300, 150]}, "bounds_too_large"),
    ],
)
def test_bounds_sanity(bounds, code):
    findings = nav.validate({"bounds": bounds})
    assert codes(findings, "error") == [code]


def test_bounds_and_dimensions_that_disagree_are_reported():
    findings = nav.validate({"bounds": HUT_BOUNDS}, dimensions={"x": 4, "y": 3, "z": 5})
    assert codes(findings) == ["bounds_dimensions_mismatch"]


def test_a_model_not_standing_on_its_pivot_is_reported():
    findings = nav.validate({"bounds": {"min": [-1, -1, -1], "max": [1, 1, 1]}})
    assert codes(findings) == ["pivot_not_at_base"]


def test_a_flat_model_is_still_measured():
    findings = nav.validate({"bounds": {"min": [-1, 0, -1], "max": [1, 0, 1]}})
    assert findings == []


def test_collision_boxes_outside_the_bounds_are_reported():
    version = hut(metadata_value={"bounds": HUT_BOUNDS})
    CollisionProfile.objects.create(
        asset=version.asset,
        shape=CollisionShape.COMPOUND,
        behavior=CollisionBehavior.SOLID,
        boxes=[{"x": 0, "z": -2, "y": 0, "width": 4, "height": 3, "depth": 0.2}],
    )
    assert codes(nav.version_findings(version)) == ["collision_outside_bounds"]


def test_an_automatic_bounding_box_profile_is_inside_the_bounds():
    version = hut(metadata_value={"bounds": HUT_BOUNDS})
    CollisionProfile.objects.create(asset=version.asset)
    assert nav.version_findings(version) == []


def test_an_unsizeable_profile_is_reported():
    version = hut(metadata_value={}, dimensions=None)
    CollisionProfile.objects.create(asset=version.asset)
    assert codes(nav.version_findings(version)) == ["bounds_missing", "collision_unsized"]


def test_the_version_override_profile_is_the_one_checked():
    version = hut(metadata_value=metadata(walkable=NAVIGATION["walkable"]))
    CollisionProfile.objects.create(asset=version.asset, behavior=CollisionBehavior.SOLID)
    CollisionProfile.objects.create(
        asset=version.asset, version=version, behavior=CollisionBehavior.DECORATIVE
    )
    assert codes(nav.version_findings(version)) == ["walkable_on_decorative"]


# --- proposed optional keys --------------------------------------------------------------------


@pytest.mark.parametrize(
    "change, code",
    [
        ({"schemaVersion": 2}, "navigation_schema_version"),
        ({"schemaVersion": True}, "navigation_schema_version"),
        ({"units": "cm"}, "navigation_units"),
        ({"doors": []}, "navigation_unknown_key"),
        ({"anchors": {}}, "navigation_malformed"),
        ({"anchors": [{"id": "a"}] * 33}, "navigation_too_many"),
    ],
)
def test_the_navigation_block_is_versioned_and_closed(change, code):
    findings = nav.validate(metadata(**change))
    assert code in codes(findings, "error")


def test_navigation_must_be_an_object():
    findings = nav.validate({"bounds": HUT_BOUNDS, "navigation": []})
    assert codes(findings, "error") == ["navigation_malformed"]


def anchor(**fields):
    entry = copy.deepcopy(NAVIGATION["anchors"][0])
    entry.update(fields)
    return {"anchors": [{k: v for k, v in entry.items() if v is not None}]}


@pytest.mark.parametrize(
    "change, code",
    [
        (anchor(kind="WINDOW"), "navigation_kind"),
        (anchor(position=[0, 0]), "navigation_position"),
        (anchor(position=[0, 0, 2.2]), "navigation_outside_bounds"),
        (anchor(position=[0, 3.5, 0]), "navigation_outside_bounds"),
        (anchor(facing="north"), "navigation_facing"),
        (anchor(facing=10.0), "navigation_facing"),
        (anchor(facing=None), "navigation_missing_key"),
        (anchor(width=0), "navigation_size"),
        (anchor(height=-1), "navigation_size"),
        (anchor(id="Door South"), "navigation_id"),
        (anchor(colour="red"), "navigation_unknown_key"),
    ],
)
def test_anchor_checks(change, code):
    assert codes(nav.validate(metadata(**change)), "error") == [code]


def test_an_anchor_on_a_face_of_the_bounds_is_inside():
    assert nav.validate(metadata(**anchor(position=[2.04, 0, 2.04]))) == []


def test_portal_anchors_are_allowed():
    assert nav.validate(metadata(**anchor(kind="PORTAL"))) == []


def test_ids_are_unique_across_every_list():
    change = {"spawnSockets": [{"id": "door-south", "position": [0, 0, 3], "facing": 0}]}
    assert codes(nav.validate(metadata(**change)), "error") == ["navigation_duplicate_id"]


@pytest.mark.parametrize(
    "point, code",
    [
        ({"id": "p", "position": [0, 1, 5]}, "navigation_outside_bounds"),
        ({"id": "p", "position": [0, 1, 0], "radius": 0}, "navigation_size"),
        ({"id": "p", "position": [0, 1, 0], "radius": 9}, "navigation_size"),
        ({"position": [0, 1, 0]}, "navigation_missing_key"),
    ],
)
def test_interaction_point_checks(point, code):
    findings = nav.validate(metadata(interactionPoints=[point]))
    assert codes(findings, "error") == [code]


@pytest.mark.parametrize(
    "position, ok",
    [
        ([0, 0, 5.0], True),  # a step outside the door
        ([0, 0, 5.1], False),  # beyond the socket margin
        ([4.9, 0, -4.9], True),
        ([0, -1, 3], False),  # below the base: no standing off vertically
    ],
)
def test_spawn_sockets_may_stand_beside_the_model(position, ok):
    socket = {"id": "s", "position": position, "facing": 0}
    findings = nav.validate(metadata(spawnSockets=[socket]))
    assert (codes(findings, "error") == []) is ok


@pytest.mark.parametrize(
    "surface, code",
    [
        ({"id": "w", "min": [-1, -1], "max": [1, 1], "y": 0, "kind": "LAVA"}, "navigation_kind"),
        ({"id": "w", "min": [-1, -1, 0], "max": [1, 1], "y": 0}, "navigation_position"),
        ({"id": "w", "min": [1, -1], "max": [-1, 1], "y": 0}, "navigation_inverted"),
        ({"id": "w", "min": [-3, -1], "max": [1, 1], "y": 0}, "navigation_outside_bounds"),
        ({"id": "w", "min": [-1, -1], "max": [1, 1], "y": 4}, "navigation_outside_bounds"),
        ({"id": "w", "min": [-1, -1], "max": [1, 1]}, "navigation_missing_key"),
    ],
)
def test_walkable_hint_checks(surface, code):
    findings = nav.validate(metadata(walkable=[surface]))
    assert codes(findings, "error") == [code]


def test_navigation_without_bounds_is_an_error():
    findings = nav.validate({"navigation": copy.deepcopy(NAVIGATION)})
    assert "navigation_unmeasured" in codes(findings, "error")


def test_checking_a_version_changes_nothing():
    version = hut()
    before = AssetVersion.objects.values().get(pk=version.pk)
    nav.version_findings(version)
    assert AssetVersion.objects.values().get(pk=version.pk) == before
    assert not CollisionProfile.objects.exists()


def test_findings_use_the_validation_report_shape():
    findings = nav.validate(metadata(units="cm"))
    assert findings[0].as_dict() == {
        "code": "navigation_units",
        "severity": "error",
        "message": 'units must be "m": every position and size is in metres.',
        "path": "navigation.units",
    }
