"""ASSET-PARITY-01 (item 11 of the LAI 13 asset engine audit): one source of truth for bundled
assets, checked end to end at unit-test time.

The TypeScript registry (`react/src/features/island-map/three/assets/manifest.ts`,
`ASSET_MANIFEST`) is the source. `npm run content:export` writes it to the committed
`content/exported/assets.json`, and `manage.py load_content` turns that into `catalog.ContentAsset`
rows, which the Django resolver, collision profiles and dependency tracking read (LAI-CORE-T246,
T247). `content:check` holds the TypeScript and the export together, but only at merge readiness.
These tests catch drift during development, without Node:

1. the committed export names exactly the TypeScript registry's ids, with the same urls;
2. every exported asset imports to a `ContentAsset` with the same kind, file, clips and LOD;
3. every bundled file the registry names exists under `react/public`;
4. provenance (ASSET-SOT-01, schema 5): each entry's optional `licence`, `attribution` and
   `version` reach the export and `ContentAsset` unchanged, every licence is one Django permits,
   and the third-party entries are exactly the ledger's shipped models
   (`docs/ASSET_LICENCES.md`).

Read only: the import runs in the test database; nothing else is written.
"""

import json
import re
from pathlib import Path

import pytest

from apps.assets.licences import PERMITTED
from apps.catalog import importer
from apps.catalog.importer import import_content
from apps.catalog.models import AssetOrigin, ContentAsset

REPO = Path(__file__).resolve().parents[4]
MANIFEST_TS = REPO / "react/src/features/island-map/three/assets/manifest.ts"
PUBLIC = REPO / "react/public"
LEDGER = REPO / "docs/ASSET_LICENCES.md"
PROVENANCE = ("licence", "attribution", "version")


def _typescript_registry() -> dict[str, str]:
    """`{id: url}` for every `ASSET_MANIFEST` entry, read from the source text.

    An entry is an object with `id: '...'` followed by `url: '...'`; comments are skipped so a
    documented example never counts."""
    source = MANIFEST_TS.read_text()
    body = source.split("export const ASSET_MANIFEST", 1)[1].split("] as const", 1)[0]
    body = re.sub(r"/\*.*?\*/", "", body, flags=re.DOTALL)
    body = re.sub(r"//[^\n]*", "", body)
    pairs = re.findall(r"\bid:\s*'([^']+)',\s*url:\s*'([^']+)'", body)
    registry = dict(pairs)
    assert len(registry) == len(pairs), "duplicate id in ASSET_MANIFEST"
    return registry


def _manifest_body() -> str:
    source = MANIFEST_TS.read_text()
    body = source.split("export const ASSET_MANIFEST", 1)[1].split("] as const", 1)[0]
    body = re.sub(r"/\*.*?\*/", "", body, flags=re.DOTALL)
    return re.sub(r"//[^\n]*", "", body)


def _typescript_provenance() -> dict[str, dict[str, str]]:
    """`{id: {field: value}}` of the provenance fields each entry declares (absent ones left
    out). An entry runs from its `id:` to the next entry's."""
    body = _manifest_body()
    starts = [m for m in re.finditer(r"\bid:\s*'([^']+)'", body)]
    result = {}
    for here, after in zip(starts, [*starts[1:], None], strict=True):
        entry = body[here.end() : after.start() if after else len(body)]
        result[here.group(1)] = {
            field: m.group(1)
            for field in PROVENANCE
            if (m := re.search(rf"\b{field}:\s*'([^']*)'", entry))
        }
    return result


def _ledger_shipped_models() -> set[str]:
    """The served urls of the ledger's "Models — shipped to users" table."""
    section = LEDGER.read_text().split("## Models — shipped to users", 1)[1].split("\n## ", 1)[0]
    return {
        "/" + path.removeprefix("react/public/")
        for path in re.findall(r"^\| `(react/public/models/[^`]+)`", section, flags=re.MULTILINE)
    }


def _exported_assets() -> list[dict]:
    return json.loads((importer.DEFAULT_EXPORT_DIR / "assets.json").read_text())["assets"]


def test_the_registry_parser_reads_the_whole_manifest():
    registry = _typescript_registry()
    # Spot checks across the file: the first entry, a Kenney import and a LOD twin.
    assert registry["ground-tile"] == "/models/ground-tile.gltf"
    assert registry["rock"] == "/models/kenney-rock-small.glb"
    assert "foliage-tree-lod1" in registry
    assert len(registry) == MANIFEST_TS.read_text().count("url: '/")


def test_the_committed_export_matches_the_typescript_registry():
    """A manifest change without `npm run content:export` (or the reverse) fails here."""
    registry = _typescript_registry()
    exported = {asset["id"]: asset["url"] for asset in _exported_assets()}
    missing = sorted(set(registry) - set(exported))
    extra = sorted(set(exported) - set(registry))
    assert not missing, f"in manifest.ts but not exported (run content:export): {missing}"
    assert not extra, f"exported but no longer in manifest.ts (run content:export): {extra}"
    moved = sorted(i for i in registry if registry[i] != exported[i])
    assert not moved, f"url differs between manifest.ts and the export: {moved}"


def test_every_bundled_file_exists():
    missing = sorted(
        f"{asset_id}: {url}"
        for asset_id, url in _typescript_registry().items()
        if not (PUBLIC / url.lstrip("/")).is_file()
    )
    assert not missing, f"bundled files missing under react/public: {missing}"


def test_provenance_matches_between_manifest_and_export():
    declared = _typescript_provenance()
    assert set(declared) == set(_typescript_registry())
    exported = {
        asset["id"]: {f: asset[f] for f in PROVENANCE if f in asset} for asset in _exported_assets()
    }
    drift = sorted(i for i in declared if declared[i] != exported.get(i))
    assert not drift, f"provenance differs between manifest.ts and the export: {drift}"


def test_every_declared_licence_is_permitted():
    licences = {p["licence"] for p in _typescript_provenance().values() if "licence" in p}
    assert licences <= PERMITTED, licences - PERMITTED


def test_the_third_party_entries_are_the_ledgers_shipped_models():
    """An entry with no licence is original (the ledger's rule); every file the ledger lists as
    shipped must declare its licence and a credit, and nothing else may claim third-party."""
    registry = _typescript_registry()
    third_party = {
        registry[i]
        for i, p in _typescript_provenance().items()
        if p.get("licence") not in (None, "original")
    }
    assert third_party == _ledger_shipped_models()
    uncredited = sorted(
        i
        for i, p in _typescript_provenance().items()
        if registry[i] in third_party and not p.get("attribution")
    )
    assert not uncredited, uncredited


def test_the_provenance_parser_reads_declared_fields():
    provenance = _typescript_provenance()
    assert provenance["rock"] == {
        "licence": "CC0-1.0",
        "attribution": "Kenney, Fantasy Town Kit 2.0",
    }
    assert provenance["ground-tile"] == {}
    assert provenance["foliage-tree"]["licence"] == "CC0-1.0"  # an entry with a nested lod


@pytest.mark.postgres
@pytest.mark.django_db
def test_every_exported_asset_imports_with_the_same_facts():
    """The importer's field mapping, on the real committed export: Django serves what the
    engine bundles."""
    import_content()
    exported = _exported_assets()
    rows = {
        row.asset_id: row
        for row in ContentAsset.objects.filter(
            asset_id__in=[a["id"] for a in exported]
        ).select_related("low_detail")
    }
    assert set(rows) == {asset["id"] for asset in exported}
    problems = []
    for asset in exported:
        row = rows[asset["id"]]
        lod = asset.get("lod") or {}
        expected = {
            "origin": AssetOrigin.EXPORT,
            "kind": asset["kind"],
            "bundled_path": asset["url"],
            "clips": list(asset["clips"]),
            "low_detail": lod.get("lowDetailId"),
            "lod_distance_meters": lod.get("distanceMeters"),
            "licence": asset.get("licence", ""),
            "attribution": asset.get("attribution", ""),
            "manifest_version": asset.get("version", ""),
        }
        actual = {
            "origin": row.origin,
            "kind": row.kind,
            "bundled_path": row.bundled_path,
            "clips": list(row.clips),
            "low_detail": row.low_detail.asset_id if row.low_detail else None,
            "lod_distance_meters": row.lod_distance_meters,
            "licence": row.licence,
            "attribution": row.attribution,
            "manifest_version": row.manifest_version,
        }
        if actual != expected:
            problems.append((asset["id"], expected, actual))
    assert not problems, problems
