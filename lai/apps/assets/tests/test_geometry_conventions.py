"""ASSET-VALID-01 (the LAI 13 asset engine audit's validation gap): report-only checks of a
model's scale, orientation and pivot against docs/adventures/asset-standard.md section 5
(1 unit = 1 metre, +Y up, ground-pivoted at the base centre). Every finding is a warning: an
upload never fails for these. Pure validation: no database, no storage."""

import io
from types import SimpleNamespace

import pytest

from apps.assets import validation
from apps.assets.tests.helpers import glb_bytes, gltf_document
from apps.assets.validation import validate_model

CONVENTION_CODES = {
    "scale_suspect",
    "origin_not_at_base",
    "origin_off_centre",
    "orientation_suspect",
}


def model(low, high, *, node=None, kind="prop"):
    """Validates a one-mesh model whose POSITION bounds are `low`..`high` (metres)."""
    document, binary = gltf_document()
    document["accessors"][0]["min"] = list(low)
    document["accessors"][0]["max"] = list(high)
    if node:
        document["nodes"][0].update(node)
    data = glb_bytes(document, binary)
    definition = SimpleNamespace(asset_id="test-model", kind=kind, status="ACTIVE", clips=[])
    return validate_model(io.BytesIO(data), size=len(data), definition=definition)


def conventions(result):
    return {f.code: f for f in result.findings if f.code in CONVENTION_CODES}


def test_a_ground_pivoted_metre_model_has_no_convention_warning():
    result = model((-0.5, 0, -0.25), (0.5, 2, 0.25))
    assert result.passed
    assert conventions(result) == {}


def test_small_offsets_are_within_tolerance():
    # 4 cm below the ground and 4 cm off centre: within the 5 cm floor.
    result = model((-0.46, -0.04, -0.21), (0.54, 1.96, 0.29))
    assert conventions(result) == {}


def test_tolerance_scales_with_the_model():
    # A 20 m wide building 1.5 m off centre is within 10% of its width.
    result = model((-8.5, 0, -10), (11.5, 6, 10))
    assert "origin_off_centre" not in conventions(result)


def test_a_vertically_centred_model_is_flagged_with_the_centre_anchor_note():
    result = model((-0.5, -1, -0.25), (0.5, 1, 0.25))
    finding = conventions(result)["origin_not_at_base"]
    assert finding.severity == "warning"
    assert "CENTRE-anchored" in finding.message
    assert result.passed


def test_a_floating_model_names_its_lowest_point():
    finding = conventions(model((-0.5, 0.8, -0.25), (0.5, 2.8, 0.25)))["origin_not_at_base"]
    assert "y = 0.8 m" in finding.message


@pytest.mark.parametrize(
    ("low", "high", "axes"),
    [
        ((1, 0, -0.25), (2, 1, 0.25), "x"),
        ((-0.5, 0, 3), (0.5, 1, 4), "z"),
        ((1, 0, 3), (2, 1, 4), "x and z"),
    ],
)
def test_an_off_centre_footprint_is_flagged(low, high, axes):
    finding = conventions(model(low, high))["origin_off_centre"]
    assert f"off along {axes})" in finding.message


@pytest.mark.parametrize(
    ("low", "high", "word"),
    [
        ((-75, 0, -75), (75, 180, 75), "centimetres"),  # a 1.8 m figure exported at 100x
        ((-0.005, 0, -0.005), (0.005, 0.01, 0.005), "only"),
    ],
)
def test_a_suspect_scale_is_flagged(low, high, word):
    finding = conventions(model(low, high))["scale_suspect"]
    assert word in finding.message
    assert finding.severity == "warning"


def test_scale_reads_the_world_transform():
    """An FBX export's 100x node scale counts, as the engine would draw it."""
    result = model((-0.5, 0, -0.25), (0.5, 1.8, 0.25), node={"scale": [100, 100, 100]})
    assert "scale_suspect" in conventions(result)


def test_a_character_lying_down_is_flagged():
    # Z-up export: 1.8 m along Z, 0.4 m tall.
    finding = conventions(model((-0.3, 0, -0.9), (0.3, 0.4, 0.9), kind="character"))
    assert "orientation_suspect" in finding


def test_the_lying_down_check_is_for_characters_only():
    result = model((-0.3, 0, -0.9), (0.3, 0.4, 0.9), kind="kit-piece")  # a log, say
    assert "orientation_suspect" not in conventions(result)


def test_a_model_with_no_definition_gets_the_kind_free_checks():
    document, binary = gltf_document()  # centred
    data = glb_bytes(document, binary)
    result = validate_model(io.BytesIO(data), size=len(data))
    assert set(conventions(result)) == {"origin_not_at_base"}


def test_convention_findings_are_never_errors():
    result = model((10, 50, 10), (210, 250, 210), kind="character")
    assert conventions(result)
    assert all(f.severity == "warning" for f in conventions(result).values())
    assert result.passed


def test_the_thresholds_are_the_documented_ones():
    assert validation.SCALE_MAX_METRES == 100.0
    assert validation.PIVOT_TOLERANCE_METRES == 0.05
