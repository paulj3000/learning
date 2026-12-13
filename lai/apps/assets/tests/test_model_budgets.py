"""ASSET-BUDGET-01: the automated model budget (2 MiB a file; 10,000 triangles a prop, 15,000 a
character). Advisory only (OD-1): every breach is a warning and no upload is refused; an
allowlisted breach names its card.
Pure validation and committed files: no database, no storage."""

import io
import json
from pathlib import Path
from types import SimpleNamespace

import pytest

from apps.assets import budgets
from apps.assets.budgets import (
    ALLOWLIST,
    allowance_for,
    budget_findings,
    measure_file,
    triangle_count,
)
from apps.assets.tests.helpers import glb_bytes, gltf_document
from apps.assets.validation import validate_model

REPO = Path(__file__).resolve().parents[4]
BUDGET_CODES = {"budget_file_size", "budget_triangles"}


def doc(nodes, meshes, accessors, scene=0, roots=(0,)):
    return {
        "scene": scene,
        "scenes": [{"nodes": list(roots)}],
        "nodes": nodes,
        "meshes": meshes,
        "accessors": accessors,
    }


def validate(asset_id="test-prop", kind="prop"):
    document, binary = gltf_document()
    data = glb_bytes(document, binary)
    definition = SimpleNamespace(asset_id=asset_id, kind=kind, status="ACTIVE", clips=[])
    return validate_model(io.BytesIO(data), size=len(data), definition=definition)


def budget(result):
    return {f.code: f for f in result.findings if f.code in BUDGET_CODES}


# --- counting ------------------------------------------------------------------------------------


def test_the_helper_model_draws_one_triangle():
    document, _ = gltf_document()
    assert triangle_count(document) == 1


def test_indexed_triangles_count_indices_over_three():
    d = doc(
        [{"mesh": 0}],
        [{"primitives": [{"attributes": {"POSITION": 0}, "indices": 1}]}],
        [{"count": 4}, {"count": 6000}],
    )
    assert triangle_count(d) == 2000


def test_an_instanced_mesh_counts_once_per_node():
    d = doc(
        [{"children": [1, 2]}, {"mesh": 0}, {"mesh": 0}],
        [{"primitives": [{"attributes": {"POSITION": 0}}]}],
        [{"count": 300}],
    )
    assert triangle_count(d) == 200


@pytest.mark.parametrize(("mode", "expected"), [(4, 3), (5, 7), (6, 7), (0, 0), (1, 0)])
def test_primitive_modes(mode, expected):
    d = doc(
        [{"mesh": 0}],
        [{"primitives": [{"attributes": {"POSITION": 0}, "mode": mode}]}],
        [{"count": 9}],
    )
    assert triangle_count(d) == expected


def test_only_the_default_scene_counts():
    d = doc(
        [{"mesh": 0}, {"mesh": 0}],
        [{"primitives": [{"attributes": {"POSITION": 0}}]}],
        [{"count": 3}],
    )
    d["scenes"].append({"nodes": [1]})
    assert triangle_count(d) == 1


def test_a_malformed_graph_counts_what_it_can():
    d = doc([{"mesh": 9, "children": [0, 7]}], [], [], roots=(0,))
    # A self-cycle and dangling references: bounded, no exception.
    assert triangle_count(d) == 0


# --- findings ------------------------------------------------------------------------------------


def test_within_budget_has_no_finding():
    assert budget_findings("rock", "prop", 1000, doc([], [], [], roots=())) == []


def test_a_new_breach_only_warns_and_never_refuses_the_upload(monkeypatch):
    """OD-1 (2026-12-12): budgets are advisory thresholds; an upload is never refused for them."""
    monkeypatch.setitem(budgets.TRIANGLE_BUDGETS, "prop", 0)
    monkeypatch.setattr(budgets, "MAX_MODEL_BYTES", 10)
    result = validate()
    found = budget(result)
    assert set(found) == BUDGET_CODES
    assert all(f.severity == "warning" for f in found.values())
    assert (
        "draws 1 triangles; the advisory budget for a prop is 0"
        in found["budget_triangles"].message
    )
    assert all("Advisory only: the upload is not refused." in f.message for f in found.values())
    assert result.passed
    assert not [e for e in result.errors if e.code in BUDGET_CODES]


def test_no_budget_finding_is_ever_an_error(monkeypatch):
    monkeypatch.setitem(budgets.TRIANGLE_BUDGETS, "prop", 0)
    monkeypatch.setitem(budgets.TRIANGLE_BUDGETS, "character", 0)
    monkeypatch.setattr(budgets, "MAX_MODEL_BYTES", 0)
    document = doc([], [], [], roots=())
    for asset_id, kind in [
        ("rock", "prop"),
        ("npc-x", "character"),
        ("npc-pip-pirate", "character"),
    ]:
        findings = budget_findings(asset_id, kind, 10**9, document)
        assert findings and {f.severity for f in findings} == {"warning"}
    assert budgets.SEVERITY == "warning"


def test_the_enforcement_follow_up_is_a_trello_card():
    assert budgets.ENFORCEMENT_FOLLOW_UP.startswith("https://trello.com/c/")


def test_an_allowlisted_breach_warns_with_its_card(monkeypatch):
    monkeypatch.setitem(budgets.TRIANGLE_BUDGETS, "character", 0)
    monkeypatch.setattr(budgets, "MAX_MODEL_BYTES", 10)
    result = validate(asset_id="npc-pip-pirate", kind="character")
    found = budget(result)
    assert set(found) == BUDGET_CODES
    assert all(f.severity == "warning" for f in found.values())
    assert all("https://trello.com/c/2RIrrml2" in f.message for f in found.values())


def test_kinds_without_a_triangle_budget_check_size_only(monkeypatch):
    monkeypatch.setattr(budgets, "MAX_MODEL_BYTES", 10)
    assert set(budget(validate(kind="kit-piece"))) == {"budget_file_size"}


def test_no_definition_means_no_budget_check(monkeypatch):
    """The processor parity corpus validates without a definition; budgets are per asset."""
    monkeypatch.setattr(budgets, "MAX_MODEL_BYTES", 10)
    document, binary = gltf_document()
    data = glb_bytes(document, binary)
    assert budget(validate_model(io.BytesIO(data), size=len(data))) == {}


def test_the_budget_numbers():
    assert budgets.MAX_MODEL_BYTES == 2 * 1024 * 1024
    assert budgets.TRIANGLE_BUDGETS == {"prop": 10_000, "character": 15_000}


# --- the allowlist and the committed models -------------------------------------------------------


def test_every_allowance_has_a_card_and_a_note():
    keys = [entry.key for entry in ALLOWLIST]
    assert len(keys) == len(set(keys))
    for entry in ALLOWLIST:
        assert entry.card.startswith("https://trello.com/c/")
        assert entry.note


#: Committed models outside the bundled manifest, by file stem.
CONTENT_MODEL_KINDS = {"npc-pip-pirate": "character"}


def committed_models():
    """(asset id, kind, path) of every committed model file."""
    exported = json.loads((REPO / "content/exported/assets.json").read_text())["assets"]
    by_url = {asset["url"]: asset for asset in exported}
    models = []
    for path in sorted((REPO / "react/public/models").glob("*.gl[tb]*")):
        asset = by_url.get(f"/models/{path.name}")
        if asset:  # generated files the manifest no longer names are not served as assets
            models.append((asset["id"], asset["kind"], path))
    for path in sorted((REPO / "content/models").glob("*.glb")):
        assert path.stem in CONTENT_MODEL_KINDS, f"add {path.name}'s kind to CONTENT_MODEL_KINDS"
        models.append((path.stem, CONTENT_MODEL_KINDS[path.stem], path))
    return models


def test_only_allowlisted_committed_models_breach_and_every_allowance_still_does():
    breaching = set()
    for asset_id, kind, path in committed_models():
        size, document = measure_file(path)
        findings = budget_findings(asset_id, kind, size, document)
        unexpected = [f.code for f in findings] if allowance_for(asset_id) is None else []
        assert not unexpected, f"{asset_id} ({path.name}) breaches the model budget: {unexpected}"
        if findings:
            breaching.add(asset_id)
    stale = sorted({entry.key for entry in ALLOWLIST} - breaching)
    assert not stale, f"allowlisted but now within budget; remove and close the card: {stale}"


def test_the_pirate_measures_as_the_baseline():
    size, document = measure_file(REPO / "content/models/npc-pip-pirate.glb")
    assert size == 3_307_456
    assert triangle_count(document) == 73_642
