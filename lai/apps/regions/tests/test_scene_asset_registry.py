"""Every asset a served realm places resolves to a registry entry or a declared fallback (LAI-16).

`docs/assets/ASSET-ADOPTION-REPORT.md` sections 2 and 3. A served region's scene and placement
snapshots name assets by id. For each one, the child's client asks Django for the published
version and falls back to the bundled catalogue (`react/.../assets/manifest.ts`, exported as
`content/exported/assets.json`). An id neither side knows is an authoring error. It draws a
placeholder in region play, and `getAssetManifestEntry` throws in a bundled region.

An id resolves when one of these declares it:

- the bundled catalogue (the content export, kept in sync by `npm run content:check`);
- a model pack (`apps.assets.model_packs.PACKS`);
- one of the per-realm stand-in tables, which seed `ContentAsset` rows awaiting a model.

The declared fallback is an empty id that carries `placeholder_width`, `placeholder_height` and
`placeholder_depth`, so the client draws a sized box (`treasure_cove_stages.json`).

Pure: reads source and JSON only, no database.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from django.conf import settings

from apps.assets.model_packs import PACKS
from apps.npcs import firepeak_content
from apps.regions import (
    crocodile_creek_layout,
    firepeak_heart_layout,
    firepeak_seed,
    north_pole_assets,
    north_pole_layout,
)
from apps.regions.dependencies import (
    DEFAULT_GROUND_ASSET_ID,
    DEFAULT_GROUND_PATH,
    _draws_default_ground,
    scene_asset_ids,
)

REGIONS_DIR = Path(firepeak_seed.__file__).resolve().parent
PLACEHOLDER_KEYS = ("placeholder_width", "placeholder_height", "placeholder_depth")

#: Every scene or placement snapshot a served realm ships, by a readable name.
SCENE_FILES = (
    "crocodile_creek_scene.json",
    "firepeak_heart_scene.json",
    "north_pole_scene.json",
    "pirates_leap_bridge.json",
    "pirates_leap_course.json",
    "treasure_cove_layout.json",
    "treasure_cove_stages.json",
)
SCENE_BUILDERS = {
    "firepeak_seed._scene()": firepeak_seed._scene,
    "crocodile_creek_layout.scene()": crocodile_creek_layout.scene,
    "firepeak_heart_layout.scene()": firepeak_heart_layout.scene,
    "north_pole_layout.scene()": north_pole_layout.scene,
}


def _bundled_ids() -> set[str]:
    exported = json.loads((Path(settings.CONTENT_DIR) / "exported" / "assets.json").read_text())
    return {entry["id"] for entry in exported["assets"]}


def _pack_ids() -> set[str]:
    return {model.asset_id for pack in PACKS.values() for model in pack.models}


def _stand_in_ids() -> set[str]:
    return (
        {row[0] for row in firepeak_seed.FIREPEAK_ASSETS}
        | set(firepeak_heart_layout.ASSET_DEFS)
        | set(firepeak_content.model_asset_rows())
        | set(crocodile_creek_layout.ASSET_DEFS)
        | set(north_pole_assets.ASSETS_BY_ID)
    )


def _registry() -> set[str]:
    return _bundled_ids() | _pack_ids() | _stand_in_ids()


def _scenes() -> dict[str, object]:
    scenes: dict[str, object] = {
        name: json.loads((REGIONS_DIR / name).read_text()) for name in SCENE_FILES
    }
    scenes.update({name: build() for name, build in SCENE_BUILDERS.items()})
    return scenes


def _placement_ids(node, path: str = "") -> list[tuple[str, str, dict]]:
    """(id, path, owner) for every snake_case `asset_id` (placement snapshots), empty included."""
    found: list[tuple[str, str, dict]] = []
    if isinstance(node, dict):
        for key, value in node.items():
            here = f"{path}.{key}" if path else key
            if key == "asset_id" and isinstance(value, str):
                found.append((value, here, node))
            else:
                found.extend(_placement_ids(value, here))
    elif isinstance(node, list):
        for index, value in enumerate(node):
            found.extend(_placement_ids(value, f"{path}[{index}]"))
    return found


def test_every_scene_source_is_read():
    scenes = _scenes()
    assert len(scenes) == len(SCENE_FILES) + len(SCENE_BUILDERS)
    named = sum(len(scene_asset_ids(scene)) for scene in scenes.values())
    named += sum(len(_placement_ids(scene)) for scene in scenes.values())
    assert named > 100, "the walker found too few ids; did a scene's shape change?"


def _unknown_ids(scene, known: set[str]) -> dict[str, str]:
    """{id: first path} for every id `scene` names that `known` does not declare."""
    named = dict(scene_asset_ids(scene))
    for asset_id, path, _owner in _placement_ids(scene):
        if asset_id:
            named.setdefault(asset_id, []).append(path)
    # A region scene (a builder's result, or a snapshot's `scene`) with no `groundAssetId` tiles
    # the default ground (`regionManifest.ts`), although its JSON never names it.
    region = scene.get("scene", scene) if isinstance(scene, dict) else None
    if isinstance(region, dict) and "bounds" in region and _draws_default_ground(region):
        named.setdefault(DEFAULT_GROUND_ASSET_ID, []).append(DEFAULT_GROUND_PATH)
    return {asset_id: paths[0] for asset_id, paths in named.items() if asset_id not in known}


@pytest.mark.parametrize("name", [*SCENE_FILES, *SCENE_BUILDERS])
def test_every_scene_asset_id_resolves_to_a_registry_entry(name):
    unknown = _unknown_ids(_scenes()[name], _registry())
    assert unknown == {}, f"{name}: ids no registry declares (id: first path): {unknown}"


@pytest.mark.parametrize("name", [*SCENE_FILES, *SCENE_BUILDERS])
def test_an_empty_placement_id_is_a_declared_placeholder(name):
    missing = [
        path
        for asset_id, path, owner in _placement_ids(_scenes()[name])
        if not asset_id and not all(key in owner for key in PLACEHOLDER_KEYS)
    ]
    assert missing == [], f"{name}: empty asset_id without placeholder sizes at {missing}"


def test_the_registry_checker_rejects_an_unknown_id():
    """The guard is not vacuous: unknown ids are reported, in either key style."""
    scene = {
        "bounds": {"minX": 0, "maxX": 1, "minZ": 0, "maxZ": 1},
        "props": [{"assetId": "lai16-unknown-prop"}, {"assetId": "rock"}],
        "placements": [{"asset_id": "lai16-unknown-placement"}],
    }
    assert _unknown_ids(scene, _registry()) == {
        "lai16-unknown-prop": "props[0].assetId",
        "lai16-unknown-placement": "placements[0].asset_id",
    }
    assert _unknown_ids(scene, set()).get(DEFAULT_GROUND_ASSET_ID) == DEFAULT_GROUND_PATH
    assert _unknown_ids({"scene": scene}, set()).get(DEFAULT_GROUND_ASSET_ID) == DEFAULT_GROUND_PATH


def test_the_bundled_export_matches_the_bundled_files():
    """Each exported id names a file that ships in `react/public` (the fallback really exists)."""
    public = Path(settings.BASE_DIR).parent / "react" / "public"
    exported = json.loads((Path(settings.CONTENT_DIR) / "exported" / "assets.json").read_text())
    missing = [e["id"] for e in exported["assets"] if not (public / e["url"].lstrip("/")).is_file()]
    assert missing == []
