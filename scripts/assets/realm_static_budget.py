#!/usr/bin/env python3
"""Static, device-free per-realm budget report for Learning Adventure Island.

What it measures, per realm (no browser, no device, no network, no Django, no database):

- the asset ids the realm's scene names, from data that is static in the repository:
  * source-controlled realms: `content/derived/scene-asset-index.json` (the Vitest snapshot of
    the TypeScript location manifests, `runtime/sceneAssetIndex.test.ts`);
  * Django-served Areas: the committed scene snapshots in `lai/apps/regions/*.json` and the
    asset id literals in the matching `*_seed.py` files, with the same key rules as
    `lai/apps/regions/dependencies.py` (`assetId`, `...AssetId`, `assetIds`, `...AssetIds`) plus
    the `asset` and `asset_id` keys the seeds turn into placement rows, and the default ground
    (`ground-tile`) for a scene that names no `groundAssetId`;
- which ids resolve to a bundled file (`content/exported/assets.json`, the export of
  `react/src/features/island-map/three/assets/manifest.ts`, id -> `/models/...` url);
- per model file: bytes on disk (plus any sibling `.bin` or image a `.gltf` names), triangles
  in the default scene with instanced meshes counted once per node instance
  (`lai/apps/assets/budgets.py` `triangle_count`, imported, not copied), the advisory OD-1 budget
  findings (`budgets.budget_findings`, imported), animation clip and skin counts;
- embedded textures: count, dimensions, and an ESTIMATE of GPU memory as
  width * height * 4 bytes (RGBA8) * 1.33 for the mip chain. It is an estimate: KTX2/Basis
  textures upload as compressed GPU formats and use 4 to 8 times less; procedural textures the
  runtime draws at run time (`renderQuality.ts` textureSize 64/128/256) are not in any file and
  are not counted;
- audio files in the repository (none are expected: realm audio resolves through the Django
  Asset Library at run time, so it is reported as not measurable statically);
- download size: the unique bundled model files (and their sidecars) a realm names.

Ids that do not resolve to a bundled file are listed as `library_only`: the Django resolver
serves them from the Asset Library (S3 in a deployed environment), so their bytes are not in the
repository and cannot be measured here. For Django-served Areas the bundled files are what the
resolver falls back to, so their numbers are the fallback, not necessarily what is published.

Triangle totals are per unique model (each model counted once). A scene that places a model N
times draws it N times (or once as an instanced mesh with N instances); the on-device
`renderer.info.render.triangles` reading is the authority for drawn triangles.

Standard library only, plus two pure modules from the repository imported by path:
`apps.assets.budgets` (which imports `apps.assets.gltf_prep`) and `apps.assets.png_tools`.
Neither imports Django. Read-only: nothing in the repository is written.

Usage:
    .venv/bin/python scripts/assets/realm_static_budget.py --json out.json --md out.md

`--repo` defaults to the checkout holding this script.
"""

from __future__ import annotations

import argparse
import base64
import json
import re
import struct
import sys
from dataclasses import dataclass, field
from pathlib import Path

DEFAULT_REPO = Path(__file__).resolve().parents[2]
MIP_FACTOR = 4 / 3  # a full mip chain adds about one third (1.33)
RGBA_BYTES = 4
AUDIO_EXTENSIONS = {".mp3", ".wav", ".ogg", ".m4a", ".opus", ".aac", ".flac", ".webm"}
AUDIO_SCAN_DIRS = ("react/public", "content", "lai/apps/assets/static")
DEFAULT_GROUND_ASSET_ID = "ground-tile"  # regionManifest.ts / regions/dependencies.py

# Asset id literals in seed modules: "assetId": "x", "asset_id": "x", "asset": "x",
# "groundAssetId": "x" (any ...AssetId), and NAME_MODEL = "x" constants.
_SEED_ID = re.compile(r'"(?:assetId|asset_id|asset|\w+AssetId)"\s*:\s*"([a-z0-9][a-z0-9-]*)"')
_SEED_CONST = re.compile(r'^\s*[A-Z_]*MODEL\s*=\s*"([a-z0-9][a-z0-9-]*)"', re.MULTILINE)


@dataclass(frozen=True)
class Realm:
    """One place a child can enter, and where its asset ids are recorded in the repository."""

    id: str  # the region id in `/island/:childId/explore/:regionId`
    name: str
    served_by: str  # "source manifest" or "Django Area"
    index_slug: str | None = None  # scene-asset-index.json regionSlug (source manifests)
    scene_files: tuple[str, ...] = ()  # JSON snapshots, relative to the repo
    seed_files: tuple[str, ...] = ()  # seed modules scanned for id literals
    default_ground: bool = False  # the scene names no groundAssetId, so ground-tile is tiled
    notes: str = ""


R = "lai/apps/regions/"
REALMS: tuple[Realm, ...] = (
    Realm("welcome-harbor", "Welcome Harbor (3D hub)", "source manifest", "welcome-harbor"),
    Realm(
        "pirate-builder-bay", "Pirate Builder Bay (scene)", "source manifest", "pirate-builder-bay"
    ),
    Realm("wonderwild-forest", "Wonderwild Forest", "source manifest", "wonderwild-forest"),
    Realm("storykeeper-castle", "Storykeeper Castle", "source manifest", "storykeeper-castle"),
    Realm("castle-writing-room", "The Writing Room", "source manifest", "castle-writing-room"),
    Realm(
        "clockwork-harbor",
        "Clockwork Harbor",
        "source manifest",
        "clockwork-harbor",
        notes="No in-app link (ASSET_REALM_MANIFESTS Q2).",
    ),
    Realm("dragons-sanctuary", "Dragon's Sanctuary", "source manifest", "dragons-sanctuary"),
    Realm("fossil-ridge-camp", "Fossil Ridge Camp", "source manifest", "fossil-ridge-camp"),
    Realm("bolts-workshop", "Bolt's Workshop", "source manifest", "bolts-workshop"),
    Realm(
        "treasure-rush-cove",
        "Treasure Cove (Treasure Rush: Pip's Treasure, Pirate's Leap)",
        "Django Area",
        scene_files=(
            R + "treasure_cove_layout.json",
            R + "pirates_leap_bridge.json",
            R + "pirates_leap_course.json",
        ),
        seed_files=(
            R + "treasure_rush_seed.py",
            R + "pips_treasure_seed.py",
            R + "pirates_leap_seed.py",
            R + "treasure_cove_layout.py",
        ),
        default_ground=True,
    ),
    Realm(
        "crocodile-creek",
        "Crocodile Creek (Treasure Rush 2)",
        "Django Area",
        scene_files=(R + "crocodile_creek_scene.json",),
        seed_files=(R + "crocodile_creek_seed.py", R + "crocodile_creek_layout.py"),
    ),
    Realm(
        "firepeak-heart",
        "Heart of Firepeak",
        "Django Area",
        scene_files=(R + "firepeak_heart_scene.json",),
        seed_files=(R + "firepeak_heart_seed.py", R + "firepeak_heart_layout.py"),
    ),
    Realm(
        "firepeak-volcano", "Firepeak Volcano", "Django Area", seed_files=(R + "firepeak_seed.py",)
    ),
    Realm(
        "north-pole-village",
        "North Pole village (The Missing Christmas Star)",
        "Django Area",
        scene_files=(R + "north_pole_scene.json",),
        seed_files=(R + "north_pole_seed.py", R + "north_pole_layout.py"),
        default_ground=True,
    ),
)


def _import_repo_modules(lai_dir: Path):
    """`apps.assets.budgets` and `apps.assets.png_tools` from the repository (Django-free)."""
    if str(lai_dir) not in sys.path:
        sys.path.insert(0, str(lai_dir))
    from apps.assets import budgets, png_tools  # noqa: PLC0415

    return budgets, png_tools


# ---------------------------------------------------------------- image dimension sniffing
# png_tools.dimensions covers PNG. JPEG, WebP and KTX2 are sniffed here because the repository's
# other readers (`validation_media.py`) import Django settings.


def _jpeg_dimensions(data: bytes) -> tuple[int, int] | None:
    if not data.startswith(b"\xff\xd8"):
        return None
    offset = 2
    while offset + 9 < len(data):
        if data[offset] != 0xFF:
            offset += 1
            continue
        marker = data[offset + 1]
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            offset += 2
            continue
        (length,) = struct.unpack(">H", data[offset + 2 : offset + 4])
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            height, width = struct.unpack(">HH", data[offset + 5 : offset + 9])
            return width, height
        offset += 2 + length
    return None


def _webp_dimensions(data: bytes) -> tuple[int, int] | None:
    if len(data) < 30 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return None
    kind = data[12:16]
    if kind == b"VP8X":
        width = 1 + int.from_bytes(data[24:27], "little")
        height = 1 + int.from_bytes(data[27:30], "little")
        return width, height
    if kind == b"VP8L":
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if kind == b"VP8 ":
        width, height = struct.unpack("<HH", data[26:30])
        return width & 0x3FFF, height & 0x3FFF
    return None


KTX2_IDENTIFIER = b"\xabKTX 20\xbb\r\n\x1a\n"


def _ktx2_dimensions(data: bytes) -> tuple[int, int] | None:
    if not data.startswith(KTX2_IDENTIFIER) or len(data) < 28:
        return None
    width, height = struct.unpack_from("<II", data, 20)
    return width, max(height, 1)


def image_dimensions(data: bytes, png_tools) -> tuple[int, int] | None:
    return (
        png_tools.dimensions(data)
        or _jpeg_dimensions(data)
        or _webp_dimensions(data)
        or _ktx2_dimensions(data)
    )


def estimated_gpu_bytes(width: int, height: int) -> int:
    """RGBA8 with a full mip chain: w * h * 4 * 1.33. An ESTIMATE, not a measurement."""
    return round(width * height * RGBA_BYTES * MIP_FACTOR)


# ---------------------------------------------------------------- model measurement


@dataclass
class ModelReport:
    asset_ids: list[str]
    url: str
    file: str
    kind: str
    exists: bool
    bytes: int = 0
    sidecar_bytes: int = 0
    triangles: int = 0
    mesh_nodes: int = 0
    animations: int = 0
    skins: int = 0
    textures: list[dict] = field(default_factory=list)
    extensions: list[str] = field(default_factory=list)
    budget_warnings: list[str] = field(default_factory=list)
    error: str = ""

    @property
    def download_bytes(self) -> int:
        return self.bytes + self.sidecar_bytes

    @property
    def texture_gpu_bytes(self) -> int:
        return sum(t["estimated_gpu_bytes"] for t in self.textures)


def _image_bytes(document: dict, binary: bytes, image: dict, base: Path) -> tuple[bytes, int]:
    """(image bytes, sidecar bytes on disk) for one glTF image entry."""
    uri = image.get("uri")
    if isinstance(uri, str):
        if uri.startswith("data:"):
            return base64.b64decode(uri.split(",", 1)[1]), 0
        path = base / uri
        if path.is_file():
            data = path.read_bytes()
            return data, len(data)
        return b"", 0
    view_index = image.get("bufferView")
    views = document.get("bufferViews") or []
    if isinstance(view_index, int) and 0 <= view_index < len(views):
        view = views[view_index]
        start = int(view.get("byteOffset", 0))
        return binary[start : start + int(view.get("byteLength", 0))], 0
    return b"", 0


def measure_model(
    path: Path, asset_ids: list[str], url: str, kind: str, budgets, png_tools, gltf_prep
) -> ModelReport:
    report = ModelReport(
        asset_ids=sorted(asset_ids),
        url=url,
        file="react/public/" + url.lstrip("/"),
        kind=kind,
        exists=path.is_file(),
    )
    if not report.exists:
        report.error = "file missing"
        return report
    data = path.read_bytes()
    report.bytes = len(data)
    try:
        if path.suffix.lower() == ".glb":
            document, binary = gltf_prep.read_glb(data)
        else:
            document, binary = json.loads(data.decode("utf-8")), b""
            for buffer in document.get("buffers") or []:
                uri = buffer.get("uri")
                if isinstance(uri, str) and not uri.startswith("data:"):
                    sidecar = path.parent / uri
                    if sidecar.is_file():
                        report.sidecar_bytes += sidecar.stat().st_size
    except Exception as exc:  # noqa: BLE001 - a malformed file is reported, not fatal
        report.error = f"unreadable: {exc}"
        return report
    report.triangles = budgets.triangle_count(document)
    report.mesh_nodes = sum(
        1 for n in document.get("nodes") or [] if isinstance(n.get("mesh"), int)
    )
    report.animations = len(document.get("animations") or [])
    report.skins = len(document.get("skins") or [])
    report.extensions = sorted(document.get("extensionsUsed") or [])
    for index, image in enumerate(document.get("images") or []):
        image_data, sidecar = _image_bytes(document, binary, image, path.parent)
        report.sidecar_bytes += sidecar
        dims = image_dimensions(image_data, png_tools) if image_data else None
        width, height = dims if dims else (0, 0)
        report.textures.append(
            {
                "index": index,
                "mime": image.get("mimeType") or "",
                "width": width,
                "height": height,
                "encoded_bytes": len(image_data),
                "estimated_gpu_bytes": estimated_gpu_bytes(width, height),
            }
        )
    for asset_id in report.asset_ids:
        for finding in budgets.budget_findings(asset_id, kind, report.bytes, document):
            report.budget_warnings.append(f"{asset_id}: {finding.code}")
    return report


# ---------------------------------------------------------------- realm asset ids


def _walk_scene_ids(node, found: set[str]) -> None:
    if isinstance(node, dict):
        for key, value in node.items():
            if not isinstance(key, str):
                continue
            is_id = key in ("assetId", "asset", "asset_id") or key.endswith("AssetId")
            is_list = key == "assetIds" or key.endswith("AssetIds")
            if is_id and isinstance(value, str):
                if value:
                    found.add(value)
            elif is_list and isinstance(value, list):
                found.update(v for v in value if isinstance(v, str) and v)
            else:
                _walk_scene_ids(value, found)
    elif isinstance(node, list):
        for value in node:
            _walk_scene_ids(value, found)


def _has_ground(node) -> bool:
    if isinstance(node, dict):
        ground = node.get("groundAssetId")
        if isinstance(ground, str) and ground:
            return True
        return any(_has_ground(v) for v in node.values())
    if isinstance(node, list):
        return any(_has_ground(v) for v in node)
    return False


def realm_asset_ids(
    repo: Path, realm: Realm, scene_index: dict[str, list[str]]
) -> tuple[list[str], list[str]]:
    """(sorted asset ids, data sources read)."""
    found: set[str] = set()
    sources: list[str] = []
    if realm.index_slug is not None:
        found.update(scene_index.get(realm.index_slug, []))
        sources.append(f"content/derived/scene-asset-index.json#{realm.index_slug}")
    grounded = False
    for relative in realm.scene_files:
        path = repo / relative
        if path.is_file():
            document = json.loads(path.read_text(encoding="utf-8"))
            _walk_scene_ids(document, found)
            grounded = grounded or _has_ground(document)
            sources.append(relative)
    for relative in realm.seed_files:
        path = repo / relative
        if path.is_file():
            text = path.read_text(encoding="utf-8")
            found.update(_SEED_ID.findall(text))
            found.update(_SEED_CONST.findall(text))
            grounded = grounded or "groundAssetId" in text
            sources.append(relative)
    if realm.default_ground and not grounded:
        found.add(DEFAULT_GROUND_ASSET_ID)
    return sorted(found), sources


# ---------------------------------------------------------------- report


def _audio_files(repo: Path) -> list[dict]:
    files = []
    for relative in AUDIO_SCAN_DIRS:
        root = repo / relative
        if root.is_dir():
            for path in sorted(root.rglob("*")):
                if path.is_file() and path.suffix.lower() in AUDIO_EXTENSIONS:
                    files.append(
                        {"file": str(path.relative_to(repo)), "bytes": path.stat().st_size}
                    )
    return files


def build_report(
    repo: Path, realms: tuple[Realm, ...] = REALMS, lai_dir: Path | None = None
) -> dict:
    lai_dir = lai_dir or repo / "lai"
    budgets, png_tools = _import_repo_modules(lai_dir)
    from apps.assets import gltf_prep  # noqa: PLC0415 - path set up above

    catalogue_path = repo / "content/exported/assets.json"
    catalogue = json.loads(catalogue_path.read_text(encoding="utf-8"))["assets"]
    by_id = {entry["id"]: entry for entry in catalogue}
    index_path = repo / "content/derived/scene-asset-index.json"
    scene_index = (
        {r["regionSlug"]: r["assetIds"] for r in json.loads(index_path.read_text())["regions"]}
        if index_path.is_file()
        else {}
    )
    public = repo / "react/public"

    model_cache: dict[str, ModelReport] = {}
    realm_reports = []
    referenced_urls: set[str] = set()
    for realm in realms:
        ids, sources = realm_asset_ids(repo, realm, scene_index)
        bundled: dict[str, list[str]] = {}
        library_only = []
        for asset_id in ids:
            entry = by_id.get(asset_id)
            if entry and isinstance(entry.get("url"), str):
                bundled.setdefault(entry["url"], []).append(asset_id)
            else:
                library_only.append(asset_id)
        models = []
        for url, url_ids in sorted(bundled.items()):
            referenced_urls.add(url)
            key = url
            if key not in model_cache:
                kind = by_id[url_ids[0]].get("kind", "")
                all_ids = [e["id"] for e in catalogue if e.get("url") == url]
                model_cache[key] = measure_model(
                    public / url.lstrip("/"), all_ids, url, kind, budgets, png_tools, gltf_prep
                )
            models.append(model_cache[key])
        texture_count = sum(len(m.textures) for m in models)
        largest = max(
            ((t["width"], t["height"]) for m in models for t in m.textures),
            key=lambda wh: wh[0] * wh[1],
            default=(0, 0),
        )
        realm_reports.append(
            {
                "realm_id": realm.id,
                "name": realm.name,
                "served_by": realm.served_by,
                "route": f"/island/:childId/explore/{realm.id}",
                "sources": sources,
                "notes": realm.notes,
                "asset_ids": ids,
                "library_only_asset_ids": library_only,
                "bundled_model_files": len(models),
                "bundled_model_bytes": sum(m.bytes for m in models),
                "download_bytes": sum(m.download_bytes for m in models),
                "triangles_unique_models": sum(m.triangles for m in models),
                "max_model_triangles": max((m.triangles for m in models), default=0),
                "texture_count": texture_count,
                "largest_texture": f"{largest[0]}x{largest[1]}" if texture_count else "",
                "texture_gpu_bytes_estimate": sum(m.texture_gpu_bytes for m in models),
                "animated_models": sum(1 for m in models if m.animations),
                "skinned_models": sum(1 for m in models if m.skins),
                "audio_files_in_repo": 0,
                "audio_bytes_in_repo": 0,
                "budget_warnings": sorted({w for m in models for w in m.budget_warnings}),
                "models": [m.url for m in models],
            }
        )
    unreferenced = sorted(
        "/models/" + p.name
        for p in (public / "models").glob("*")
        if p.suffix.lower() in (".glb", ".gltf") and "/models/" + p.name not in referenced_urls
    )
    audio = _audio_files(repo)
    return {
        "generated_by": "realm_static_budget.py",
        "baseline": "repository checkout (paths below are relative to it)",
        "method": {
            "triangles": "apps.assets.budgets.triangle_count: default scene, each mesh node "
            "counted per instance within the file; unique models per realm, not "
            "multiplied by scene placements",
            "texture_gpu_bytes_estimate": "width*height*4 (RGBA8)*1.33 (mip chain); ESTIMATE; "
            "KTX2 compressed textures use less; runtime procedural "
            "textures not counted",
            "download_bytes": "unique bundled model files plus .gltf sidecars; library-only ids "
            "and audio are served by Django at run time and not in the repo",
            "budget_warnings": "apps.assets.budgets.budget_findings, advisory only (OD-1)",
        },
        "realms": realm_reports,
        "models": {
            url: {
                "asset_ids": m.asset_ids,
                "kind": m.kind,
                "bytes": m.bytes,
                "sidecar_bytes": m.sidecar_bytes,
                "triangles": m.triangles,
                "mesh_nodes": m.mesh_nodes,
                "animations": m.animations,
                "skins": m.skins,
                "textures": m.textures,
                "extensions": m.extensions,
                "budget_warnings": m.budget_warnings,
                "error": m.error,
            }
            for url, m in sorted(model_cache.items())
        },
        "unreferenced_bundled_models": unreferenced,
        "audio_files_in_repo": audio,
        "audio_bytes_in_repo": sum(a["bytes"] for a in audio),
    }


def _kib(value: int) -> str:
    return f"{value / 1024:,.1f}"


def _mib(value: int) -> str:
    return f"{value / (1024 * 1024):,.2f}"


def to_markdown(report: dict) -> str:
    lines = [
        "| Realm (region id) | Served by | Asset ids | Bundled model files | Library-only ids "
        "(not in repo) | Download, bundled models (KiB) | Triangles, unique models | Largest "
        "model (triangles) | Embedded textures | Largest texture | Texture GPU memory "
        "ESTIMATE (MiB) | Animated / skinned models | Audio in repo | OD-1 advisory warnings |",
        "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for r in report["realms"]:
        lines.append(
            f"| {r['name']} (`{r['realm_id']}`) | {r['served_by']} | {len(r['asset_ids'])} | "
            f"{r['bundled_model_files']} | {len(r['library_only_asset_ids'])} | "
            f"{_kib(r['download_bytes'])} | {r['triangles_unique_models']:,} | "
            f"{r['max_model_triangles']:,} | {r['texture_count']} | "
            f"{r['largest_texture'] or 'none'} | {_mib(r['texture_gpu_bytes_estimate'])} | "
            f"{r['animated_models']} / {r['skinned_models']} | none | "
            f"{len(r['budget_warnings'])} |"
        )
    lines += [
        "",
        "Method: " + "; ".join(f"{k}: {v}" for k, v in report["method"].items()) + ".",
        "",
        f"Audio files found in the repository: {len(report['audio_files_in_repo'])} "
        f"({report['audio_bytes_in_repo']:,} bytes). Realm audio resolves through the Django "
        "Asset Library at run time and is not measurable statically.",
        "",
        "Bundled models not found in this script's data sources (`react/public/models` files "
        "that `content/derived/scene-asset-index.json` and the Django scene data do not name). "
        "NOT evidence of disuse: region code can place models directly (for example "
        "`wonderwildHiveRegion.ts`, `storykeeperCastleRegion.ts`), so the realms that do so may "
        "be under-counted: "
        + (", ".join(f"`{u}`" for u in report["unreferenced_bundled_models"]) or "none")
        + ".",
        "",
        "### Library-only asset ids per Django Area (bytes not in the repository)",
        "",
    ]
    for r in report["realms"]:
        if r["library_only_asset_ids"]:
            lines.append(
                f"- `{r['realm_id']}` ({len(r['library_only_asset_ids'])}): "
                + ", ".join(f"`{i}`" for i in r["library_only_asset_ids"])
            )
    lines += [
        "",
        "### Heaviest bundled models",
        "",
        "| Model | Asset ids | Kind | Bytes | Triangles | Textures | Clips | OD-1 |",
        "|---|---|---|---|---|---|---|---|",
    ]
    heavy = sorted(report["models"].items(), key=lambda kv: -kv[1]["triangles"])[:15]
    for url, m in heavy:
        textures = ", ".join(f"{t['width']}x{t['height']}" for t in m["textures"]) or "none"
        lines.append(
            f"| `{url}` | {', '.join(m['asset_ids'])} | {m['kind']} | {m['bytes']:,} | "
            f"{m['triangles']:,} | {textures} | {m['animations']} | "
            f"{', '.join(m['budget_warnings']) or 'none'} |"
        )
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--repo", type=Path, default=DEFAULT_REPO)
    parser.add_argument("--json", type=Path, help="write the JSON report here")
    parser.add_argument("--md", type=Path, help="write the Markdown table here")
    args = parser.parse_args(argv)
    report = build_report(args.repo.resolve())
    text = json.dumps(report, indent=1, sort_keys=False) + "\n"
    if args.json:
        args.json.write_text(text, encoding="utf-8")
    markdown = to_markdown(report)
    if args.md:
        args.md.write_text(markdown, encoding="utf-8")
    if not args.json and not args.md:
        sys.stdout.write(markdown)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
