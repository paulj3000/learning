"""Asset navigation metadata: checks for what the Navigation Engine reads from a versioned asset
(ASSET-NAV-01; contract in `docs/engineering/asset-engine/navigation-metadata.md`).

Read-only. Nothing here saves, publishes or changes what the resolver sends. Two layers:

- **Today's fields.** `AssetVersion.metadata["bounds"]` (the measured `min`/`max` corners, else
  `AssetVersion.dimensions`, read through `collision.version_bounds`) and the collision profile in
  force (`collision.profile_for` and `collision.runtime_collision`). Checked for sanity: finite,
  ordered, not empty, within `collision.MAX_EXTENT` (a larger box is almost always a centimetre
  export) and consistent with each other.
- **Proposed optional keys.** `AssetVersion.metadata["navigation"]`, schema version 1: door and
  portal anchors, interaction points, spawn sockets and walkable-surface hints, all in model space,
  metres, before a placement's transform. Absent is valid and means "nothing declared". Present, it
  must be well formed and every point must sit inside the measured bounds (spawn sockets may stand
  off the model by `SOCKET_MARGIN` on X and Z).

Findings reuse `validation.Finding` (`code`, `severity` "error" or "warning", `message`, `path`),
the same shape as a version's validation report, so an admin page or audit can show them as-is.
"""

from __future__ import annotations

import math
import re
from types import SimpleNamespace

from . import collision
from .validation import Finding

NAVIGATION_KEY = "navigation"
SCHEMA_VERSION = 1
UNITS = "m"
# How far a point may sit outside the measured bounds and still count as inside: float noise and
# an anchor drawn on a face of the box.
TOLERANCE = 0.05
# Spawn sockets place the child next to the model (a step outside a door), not inside it.
SOCKET_MARGIN = 3.0
# Bounds and dimensions are both measured; they may differ by rounding only.
DIMENSIONS_TOLERANCE = 0.01
# Kit models are ground-pivoted (`collision.version_bounds`); a base further off the pivot is
# reported so the Navigation Engine is not surprised by a floating or sunken model.
PIVOT_TOLERANCE = 0.05
MAX_ENTRIES = 32
MAX_REACH = 5.0  # metres; an interaction radius larger than this is a typo
_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")

ANCHOR_KINDS = ("DOOR", "PORTAL")
WALKABLE_KINDS = ("FLOOR", "PATH", "PLATFORM", "STAIRS")

_TOP_KEYS = {
    "schemaVersion",
    "units",
    "anchors",
    "interactionPoints",
    "spawnSockets",
    "walkable",
}
_ENTRY_KEYS = {
    "anchors": {"id", "kind", "position", "facing", "width", "height"},
    "interactionPoints": {"id", "position", "facing", "radius"},
    "spawnSockets": {"id", "position", "facing"},
    "walkable": {"id", "kind", "min", "max", "y"},
}
_REQUIRED = {
    "anchors": {"id", "kind", "position", "facing"},
    "interactionPoints": {"id", "position"},
    "spawnSockets": {"id", "position", "facing"},
    "walkable": {"id", "min", "max", "y"},
}


def version_findings(version) -> list[Finding]:
    """Every navigation finding for `version`: its bounds, its collision profile in force and its
    optional `navigation` metadata. Read-only; nothing is saved."""
    runtime = None
    profile = None
    if version is not None and version.asset_id:
        profile = collision.profile_for(version.asset, version)
        runtime = collision.runtime_collision(profile, version)
    findings = validate(
        getattr(version, "metadata", None),
        dimensions=getattr(version, "dimensions", None),
        runtime=runtime,
    )
    if profile is not None and runtime is None:
        findings.append(
            Finding(
                "collision_unsized",
                "warning",
                "The collision profile cannot be sized (no measured bounds and no manual sizes); "
                "the client keeps its built-in default collider.",
                "collision",
            )
        )
    return findings


def validate(metadata, *, dimensions=None, runtime: dict | None = None) -> list[Finding]:
    """Findings for one version's metadata, its `dimensions` and, when given, the runtime
    collision answer (`collision.runtime_collision`). Pure: no database access."""
    findings: list[Finding] = []
    metadata = metadata if isinstance(metadata, dict) else {}
    bounds = _check_bounds(findings, metadata, dimensions)
    if runtime and bounds is not None:
        _check_collision(findings, runtime, bounds)
    if NAVIGATION_KEY in metadata:
        _check_navigation(findings, metadata[NAVIGATION_KEY], bounds, runtime)
    return findings


def errors(findings: list[Finding]) -> list[Finding]:
    return [f for f in findings if f.severity == "error"]


# --- today's fields ---------------------------------------------------------------------------


def _check_bounds(findings, metadata, dimensions) -> collision.Bounds | None:
    """Sanity of `metadata.bounds` and `dimensions`; the bounds the Navigation Engine would use,
    or None when they are missing or unusable."""
    raw = metadata.get("bounds")
    if raw is not None and not (
        isinstance(raw, dict)
        and _corner(raw.get("min"))
        and _corner(raw.get("max"))
        and set(raw) <= {"min", "max"}
    ):
        findings.append(
            Finding(
                "bounds_malformed",
                "error",
                'Bounds must be {"min": [x, y, z], "max": [x, y, z]} in metres.',
                "bounds",
            )
        )
        return None
    bounds = collision.version_bounds(SimpleNamespace(metadata=metadata, dimensions=dimensions))
    if bounds is None:
        findings.append(
            Finding(
                "bounds_missing",
                "warning",
                "The version has no measured bounds or dimensions; the Navigation Engine cannot "
                "place anchors or check collision against the model.",
                "bounds",
            )
        )
        return None
    if bounds.source == "dimensions":
        findings.append(
            Finding(
                "bounds_from_dimensions",
                "warning",
                "Only a size was measured (an older upload); the bounds are assumed centred on the "
                "pivot and standing on it.",
                "bounds",
            )
        )
    size = bounds.size
    if any(lo > hi for lo, hi in zip(bounds.low, bounds.high, strict=True)):
        findings.append(
            Finding("bounds_inverted", "error", "A bounds minimum is above its maximum.", "bounds")
        )
        return None
    if not any(extent > 0 for extent in size):
        findings.append(
            Finding("bounds_empty", "error", "The bounds have no size on any axis.", "bounds")
        )
        return None
    if any(abs(v) > collision.MAX_EXTENT for v in (*bounds.low, *bounds.high)):
        findings.append(
            Finding(
                "bounds_too_large",
                "error",
                f"The bounds reach more than {collision.MAX_EXTENT:g} m from the origin; the "
                "model is probably in centimetres, not metres.",
                "bounds",
            )
        )
        return None
    if bounds.source == "bounds" and isinstance(dimensions, dict):
        measured = [dimensions.get(axis) for axis in "xyz"]
        if all(_number(v) for v in measured) and any(
            abs(m - s) > DIMENSIONS_TOLERANCE for m, s in zip(measured, size, strict=True)
        ):
            findings.append(
                Finding(
                    "bounds_dimensions_mismatch",
                    "warning",
                    "The measured bounds and dimensions disagree; the bounds are used.",
                    "dimensions",
                )
            )
    if abs(bounds.low[1]) > PIVOT_TOLERANCE:
        findings.append(
            Finding(
                "pivot_not_at_base",
                "warning",
                f"The model's base is {bounds.low[1]:g} m from its pivot; placements put the pivot "
                "on the ground, so the model floats or sinks.",
                "bounds",
            )
        )
    return bounds


def _check_collision(findings, runtime: dict, bounds: collision.Bounds) -> None:
    for index, box in enumerate(runtime.get("boxes") or []):
        low = (box["minX"], box["minY"], box["minZ"])
        high = (box["maxX"], box["maxY"], box["maxZ"])
        if not (_inside(low, bounds) and _inside(high, bounds)):
            findings.append(
                Finding(
                    "collision_outside_bounds",
                    "warning",
                    f"Collision box {index + 1} reaches outside the measured bounds.",
                    f"collision.boxes[{index}]",
                )
            )


# --- proposed optional keys (`metadata["navigation"]`, schema version 1) ------------------------


def _check_navigation(findings, raw, bounds, runtime) -> None:
    def error(code, message, path=NAVIGATION_KEY):
        findings.append(Finding(code, "error", message, path))

    if not isinstance(raw, dict):
        error("navigation_malformed", "Navigation metadata must be an object.")
        return
    version = raw.get("schemaVersion")
    if version != SCHEMA_VERSION or isinstance(version, bool):
        error(
            "navigation_schema_version",
            f"schemaVersion must be {SCHEMA_VERSION}.",
            f"{NAVIGATION_KEY}.schemaVersion",
        )
        return
    if raw.get("units") != UNITS:
        error(
            "navigation_units",
            f'units must be "{UNITS}": every position and size is in metres.',
            f"{NAVIGATION_KEY}.units",
        )
    unknown = sorted(str(k) for k in set(raw) - _TOP_KEYS)
    if unknown:
        error("navigation_unknown_key", f"Unknown navigation keys: {', '.join(unknown)}.")
    if bounds is None:
        error(
            "navigation_unmeasured",
            "Navigation points need measured bounds to be checked; re-validate the model.",
        )
    seen: set[str] = set()
    for name in ("anchors", "interactionPoints", "spawnSockets", "walkable"):
        entries = raw.get(name, [])
        path = f"{NAVIGATION_KEY}.{name}"
        if not isinstance(entries, list):
            error("navigation_malformed", f"{name} must be a list.", path)
            continue
        if len(entries) > MAX_ENTRIES:
            error("navigation_too_many", f"At most {MAX_ENTRIES} {name}.", path)
            continue
        for index, entry in enumerate(entries):
            _check_entry(findings, name, entry, f"{path}[{index}]", bounds, seen)
    if raw.get("walkable") and runtime and runtime.get("behavior") == "DECORATIVE":
        findings.append(
            Finding(
                "walkable_on_decorative",
                "warning",
                "Walkable hints on a Decorative asset: the child can walk through it but never "
                "stands on it. Use Walkable or Jumpable collision.",
                f"{NAVIGATION_KEY}.walkable",
            )
        )


def _check_entry(findings, name, entry, path, bounds, seen) -> None:
    def error(code, message, where=path):
        findings.append(Finding(code, "error", message, where))

    if not isinstance(entry, dict):
        error("navigation_malformed", "Each entry must be an object.")
        return
    unknown = sorted(str(k) for k in set(entry) - _ENTRY_KEYS[name])
    if unknown:
        error("navigation_unknown_key", f"Unknown keys: {', '.join(unknown)}.")
    missing = sorted(_REQUIRED[name] - set(entry))
    if missing:
        error("navigation_missing_key", f"Missing keys: {', '.join(missing)}.")
        return
    ident = entry["id"]
    if not isinstance(ident, str) or not _ID.match(ident):
        error(
            "navigation_id", "id must be a lowercase slug of at most 40 characters.", f"{path}.id"
        )
    elif ident in seen:
        error("navigation_duplicate_id", f'The id "{ident}" is used twice.', f"{path}.id")
    else:
        seen.add(ident)
    if "facing" in entry and not _number(entry["facing"]):
        error("navigation_facing", "facing must be a yaw in radians.", f"{path}.facing")
    elif "facing" in entry and abs(entry["facing"]) > 2 * math.pi:
        error("navigation_facing", "facing must be within one turn (radians).", f"{path}.facing")

    if name == "anchors":
        if entry["kind"] not in ANCHOR_KINDS:
            error("navigation_kind", f"kind must be one of {', '.join(ANCHOR_KINDS)}.")
        for size in ("width", "height"):
            if size in entry and not _size(entry[size], collision.MAX_EXTENT):
                error("navigation_size", f"{size} must be a positive size in metres.")
    if name == "interactionPoints" and "radius" in entry and not _size(entry["radius"], MAX_REACH):
        error("navigation_size", f"radius must be more than 0 and at most {MAX_REACH:g} m.")
    if name == "walkable":
        _check_walkable(findings, entry, path, bounds)
        return

    position = entry["position"]
    if not _corner(position):
        error("navigation_position", "position must be [x, y, z] in metres.", f"{path}.position")
        return
    if bounds is None:
        return
    margin = SOCKET_MARGIN if name == "spawnSockets" else 0.0
    if not _inside(position, bounds, margin):
        where = "beside" if margin else "inside"
        error(
            "navigation_outside_bounds",
            f"position must be {where} the model's measured bounds.",
            f"{path}.position",
        )


def _check_walkable(findings, entry, path, bounds) -> None:
    def error(code, message, where=path):
        findings.append(Finding(code, "error", message, where))

    if "kind" in entry and entry["kind"] not in WALKABLE_KINDS:
        error("navigation_kind", f"kind must be one of {', '.join(WALKABLE_KINDS)}.")
    low, high, y = entry["min"], entry["max"], entry["y"]
    if not (_pair(low) and _pair(high) and _number(y)):
        error(
            "navigation_position",
            "min and max must be [x, z] and y a number, in metres.",
        )
        return
    if low[0] >= high[0] or low[1] >= high[1]:
        error("navigation_inverted", "min must be below max on X and Z.")
        return
    if bounds is None:
        return
    for corner in ((low[0], y, low[1]), (high[0], y, high[1])):
        if not _inside(corner, bounds):
            error(
                "navigation_outside_bounds",
                "The walkable surface must lie inside the model's measured bounds.",
            )
            return


# --- helpers ---------------------------------------------------------------------------------


def _inside(point, bounds: collision.Bounds, margin: float = 0.0) -> bool:
    for axis, value in enumerate(point):
        extra = TOLERANCE + (margin if axis != 1 else 0.0)
        if not bounds.low[axis] - extra <= value <= bounds.high[axis] + extra:
            return False
    return True


def _number(value) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool) and math.isfinite(value)


def _size(value, limit: float) -> bool:
    return _number(value) and 0 < value <= limit


def _corner(value) -> bool:
    return isinstance(value, list | tuple) and len(value) == 3 and all(_number(v) for v in value)


def _pair(value) -> bool:
    return isinstance(value, list | tuple) and len(value) == 2 and all(_number(v) for v in value)
