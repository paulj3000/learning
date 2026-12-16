"""Tests for realm_static_budget.py: synthetic GLBs in a temporary repo tree, no database.

The script and this test sit side by side; the repository (for `apps.assets.budgets` and
`tests/processing/glb_builder.py`) is `LAI_REPO` or the default worktree path.
"""

from __future__ import annotations

import base64
import copy
import importlib.util
import json
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
HERE = REPO / "scripts/assets"
sys.path.insert(0, str(REPO / "tests/processing"))
sys.path.insert(0, str(REPO / "lai"))

from glb_builder import glb, jpeg, png, static_model, webp  # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "realm_static_budget", HERE / "realm_static_budget.py"
)
assert _spec and _spec.loader
rsb = importlib.util.module_from_spec(_spec)
sys.modules["realm_static_budget"] = rsb
_spec.loader.exec_module(rsb)


def _two_instance_glb() -> bytes:
    """static_model's quad (2 triangles) placed by two nodes: 4 triangles drawn."""
    document, binary = static_model(texture=png(256, 128))
    document = copy.deepcopy(document)
    document["nodes"].append({"mesh": 0, "name": "floor-2", "translation": [2, 1, 0]})
    document["scenes"][0]["nodes"] = [0, 1]
    return glb(document, binary)


def _gltf_with_data_uri_texture() -> bytes:
    """A .gltf whose image is a data URI (the bundled generator's style), one quad."""
    document, binary = static_model()
    document = copy.deepcopy(document)
    image = png(32, 32)
    document["images"] = [
        {
            "uri": "data:image/png;base64," + base64.b64encode(image).decode(),
            "mimeType": "image/png",
        }
    ]
    document["buffers"] = [
        {
            "byteLength": len(binary),
            "uri": "data:application/octet-stream;base64," + base64.b64encode(binary).decode(),
        }
    ]
    return json.dumps(document).encode()


@pytest.fixture()
def repo(tmp_path: Path) -> Path:
    models = tmp_path / "react/public/models"
    models.mkdir(parents=True)
    (models / "floor.glb").write_bytes(_two_instance_glb())
    (models / "tile.gltf").write_bytes(_gltf_with_data_uri_texture())
    (models / "orphan.glb").write_bytes(glb(*static_model()))
    exported = tmp_path / "content/exported"
    exported.mkdir(parents=True)
    (exported / "assets.json").write_text(
        json.dumps(
            {
                "assets": [
                    {"id": "floor", "kind": "prop", "url": "/models/floor.glb", "clips": []},
                    {
                        "id": "ground-tile",
                        "kind": "kit-piece",
                        "url": "/models/tile.gltf",
                        "clips": [],
                    },
                ]
            }
        )
    )
    derived = tmp_path / "content/derived"
    derived.mkdir(parents=True)
    (derived / "scene-asset-index.json").write_text(
        json.dumps(
            {
                "regions": [
                    {"regionSlug": "harbor", "assetIds": ["floor", "ground-tile"]},
                ]
            }
        )
    )
    regions = tmp_path / "lai/apps/regions"
    regions.mkdir(parents=True)
    (regions / "area_scene.json").write_text(
        json.dumps(
            {
                "placements": [{"asset_id": "floor"}, {"asset_id": ""}],
                "scene": {
                    "layout": {"props": [{"assetId": "library-only-palm"}]},
                    "extension": {"assetIds": ["floor"]},
                },
            }
        )
    )
    (regions / "area_seed.py").write_text(
        'CAMPFIRE_MODEL = "camp-model"\nspec = {"asset": "seed-only"}\n'
    )
    return tmp_path


REALMS = (
    rsb.Realm("harbor", "Harbor", "source manifest", index_slug="harbor"),
    rsb.Realm(
        "area",
        "Area",
        "Django Area",
        scene_files=("lai/apps/regions/area_scene.json",),
        seed_files=("lai/apps/regions/area_seed.py",),
        default_ground=True,
    ),
)


def test_source_realm_counts_instances_textures_and_bytes(repo: Path) -> None:
    report = rsb.build_report(repo, REALMS, lai_dir=REPO / "lai")
    harbor = report["realms"][0]
    assert harbor["asset_ids"] == ["floor", "ground-tile"]
    assert harbor["library_only_asset_ids"] == []
    assert harbor["bundled_model_files"] == 2
    # floor.glb: one quad drawn by two nodes (4) + tile.gltf: one quad (2)
    assert harbor["triangles_unique_models"] == 6
    assert harbor["max_model_triangles"] == 4
    assert harbor["texture_count"] == 2
    assert harbor["largest_texture"] == "256x128"
    expected_gpu = round(256 * 128 * 4 * 4 / 3) + round(32 * 32 * 4 * 4 / 3)
    assert harbor["texture_gpu_bytes_estimate"] == expected_gpu
    on_disk = sum(
        (repo / "react/public/models" / n).stat().st_size for n in ("floor.glb", "tile.gltf")
    )
    assert harbor["download_bytes"] == on_disk
    assert harbor["budget_warnings"] == []


def test_django_area_reads_scene_seed_and_default_ground(repo: Path) -> None:
    report = rsb.build_report(repo, REALMS, lai_dir=REPO / "lai")
    area = report["realms"][1]
    assert area["asset_ids"] == [
        "camp-model",
        "floor",
        "ground-tile",
        "library-only-palm",
        "seed-only",
    ]
    assert area["library_only_asset_ids"] == ["camp-model", "library-only-palm", "seed-only"]
    assert area["bundled_model_files"] == 2
    assert report["unreferenced_bundled_models"] == ["/models/orphan.glb"]
    assert report["audio_files_in_repo"] == []


def test_budget_breach_is_reported_as_advisory_warning(repo: Path, monkeypatch) -> None:
    budgets, _ = rsb._import_repo_modules(REPO / "lai")
    monkeypatch.setitem(budgets.TRIANGLE_BUDGETS, "prop", 3)
    report = rsb.build_report(repo, REALMS, lai_dir=REPO / "lai")
    assert report["realms"][0]["budget_warnings"] == ["floor: budget_triangles"]


def test_markdown_table_has_one_row_per_realm(repo: Path) -> None:
    markdown = rsb.to_markdown(rsb.build_report(repo, REALMS, lai_dir=REPO / "lai"))
    rows = [
        line
        for line in markdown.splitlines()
        if line.startswith("| Harbor") or line.startswith("| Area")
    ]
    assert len(rows) == 2
    assert "ESTIMATE" in markdown
    assert chr(0x2014) not in markdown  # no em dashes


def test_image_sniffers() -> None:
    _, png_tools = rsb._import_repo_modules(REPO / "lai")
    assert rsb.image_dimensions(png(64, 32), png_tools) == (64, 32)
    assert rsb.image_dimensions(jpeg(40, 20), png_tools) == (40, 20)
    assert rsb.image_dimensions(webp(16, 8), png_tools) == (16, 8)
    ktx2 = (
        rsb.KTX2_IDENTIFIER + b"\0" * 8 + (128).to_bytes(4, "little") + (64).to_bytes(4, "little")
    )
    assert rsb.image_dimensions(ktx2, png_tools) == (128, 64)
    assert rsb.image_dimensions(b"not an image", png_tools) is None
    assert rsb.estimated_gpu_bytes(1024, 1024) == round(1024 * 1024 * 4 * 4 / 3)
