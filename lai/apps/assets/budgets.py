"""Automated model budgets (ASSET-BUDGET-01, LAI 13, 2026-12-12).

A model file may be at most `MAX_MODEL_BYTES`. Its default scene may have at most
`TRIANGLE_BUDGETS[kind]` triangles, counting instanced meshes once per instance. Only `prop` and
`character` have a triangle budget today.

**Advisory only (owner decision OD-1, 2026-12-12).** Every breach is a warning, and no upload is
ever refused for a budget. The numbers are advisory thresholds: `docs/adventures/asset-standard.md`
section 15 is unchanged (no project-wide numeric budget is approved), and enforceable budgets
wait for real tablet and mobile testing after release (`ENFORCEMENT_FOLLOW_UP`). An asset on
`ALLOWLIST` (today only the quarantined `npc-pip-pirate`) is a known breach: its warning names the
Trello card that tracks it.

Triangles are counted from accessor `count`s in the glTF JSON. No vertex data is read and nothing
is decoded, so the count is cheap and safe on untrusted files. `measure_file` reads a GLB on disk
through `gltf_prep.read_glb`; `validation.validate_model` passes the document it has already parsed.
"""

import json
from dataclasses import dataclass
from pathlib import Path

from .gltf_prep import read_glb

#: 2 MiB.
MAX_MODEL_BYTES = 2 * 1024 * 1024
TRIANGLE_BUDGETS = {"prop": 10_000, "character": 15_000}
#: Every finding has this severity: budgets warn and never refuse (OD-1).
SEVERITY = "warning"
#: The post-release card for enforceable budgets from real device testing (OD-1).
ENFORCEMENT_FOLLOW_UP = "https://trello.com/c/UDgyarPv"

TRIANGLES = 4
TRIANGLE_STRIP = 5
TRIANGLE_FAN = 6


@dataclass(frozen=True)
class BudgetAllowance:
    """A known breach, tracked on its card until the asset is brought within budget."""

    key: str  # the asset id
    card: str  # the Trello card tracking the fix
    note: str


ALLOWLIST: tuple[BudgetAllowance, ...] = (
    BudgetAllowance(
        key="npc-pip-pirate",
        card="https://trello.com/c/2RIrrml2",
        note="3,307,456 bytes and 73,642 triangles (LAI-LAMBDA-010 baseline, confirmed by LAI 16); "
        "provenance unknown and quarantined (ASSET-LIC-01).",
    ),
)
_ALLOWED = {entry.key: entry for entry in ALLOWLIST}


@dataclass(frozen=True)
class BudgetFinding:
    code: str
    severity: str  # always "warning" (OD-1)
    message: str


def allowance_for(asset_id: str) -> BudgetAllowance | None:
    return _ALLOWED.get(asset_id)


def _primitive_triangles(document: dict, primitive: dict) -> int:
    mode = primitive.get("mode", TRIANGLES)
    if mode not in (TRIANGLES, TRIANGLE_STRIP, TRIANGLE_FAN):
        return 0  # points and lines draw no triangles
    accessors = document.get("accessors") or []
    index = primitive.get("indices")
    if index is None:
        index = (primitive.get("attributes") or {}).get("POSITION")
    if not isinstance(index, int) or not 0 <= index < len(accessors):
        return 0
    count = accessors[index].get("count")
    if not isinstance(count, int) or count < 0:
        return 0
    return count // 3 if mode == TRIANGLES else max(count - 2, 0)


def triangle_count(document: dict) -> int:
    """Triangles the default scene draws (every scene's roots when there is no default)."""
    meshes = document.get("meshes") or []
    nodes = document.get("nodes") or []
    scenes = document.get("scenes") or []
    per_mesh: dict[int, int] = {}

    def mesh_triangles(index: int) -> int:
        if index not in per_mesh:
            mesh = meshes[index] if 0 <= index < len(meshes) else {}
            per_mesh[index] = sum(
                _primitive_triangles(document, primitive)
                for primitive in (mesh.get("primitives") or [])
            )
        return per_mesh[index]

    scene = document.get("scene")
    if isinstance(scene, int) and 0 <= scene < len(scenes):
        roots = list(scenes[scene].get("nodes") or [])
    else:
        roots = [root for entry in scenes for root in (entry.get("nodes") or [])]
    total, stack, visited = 0, list(roots), 0
    while stack:
        index = stack.pop()
        visited += 1
        if not isinstance(index, int) or not 0 <= index < len(nodes) or visited > 1_000_000:
            continue  # validation reports malformed graphs; a cycle cannot run forever
        node = nodes[index]
        if isinstance(node.get("mesh"), int):
            total += mesh_triangles(node["mesh"])
        stack.extend(node.get("children") or [])
    return total


def budget_findings(asset_id: str, kind: str, size: int, document: dict) -> list[BudgetFinding]:
    """The budget breaches of one model, as advisory warnings (OD-1): never an error."""
    breaches = []
    if size > MAX_MODEL_BYTES:
        breaches.append(
            (
                "budget_file_size",
                f"The file is {size:,} bytes; the advisory model budget is "
                f"{MAX_MODEL_BYTES:,} bytes (2 MiB). Consider smaller textures or fewer polygons.",
            )
        )
    limit = TRIANGLE_BUDGETS.get(kind)
    if limit is not None:
        triangles = triangle_count(document)
        if triangles > limit:
            breaches.append(
                (
                    "budget_triangles",
                    f"The model draws {triangles:,} triangles; the advisory budget for a "
                    f"{kind} is {limit:,}. Consider decimating it.",
                )
            )
    allowance = allowance_for(asset_id)
    suffix = (
        f" Known breach, tracked on {allowance.card}."
        if allowance
        else " Advisory only: the upload is not refused."
    )
    return [BudgetFinding(code, SEVERITY, message + suffix) for code, message in breaches]


def measure_file(path: Path) -> tuple[int, dict]:
    """(size in bytes, glTF JSON document) of a model on disk: `.glb` through `read_glb`."""
    data = path.read_bytes()
    if path.suffix.lower() == ".glb":
        document, _binary = read_glb(data)
    else:
        document = json.loads(data.decode("utf-8"))
    return len(data), document
