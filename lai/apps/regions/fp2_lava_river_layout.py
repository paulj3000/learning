"""Firepeak 2.0 slice FP2-02, Lava River Crossing: the layout (GitHub #180, Trello #330).

Design: `docs/FIREPEAK_2_VERTICAL_SLICE.md`, `docs/FIREPEAK_2_IMPLEMENTATION_PLAN.md` section 10 and
`docs/FIREPEAK_2_DEPENDENCY_MATRIX.md`. A new Place and 3D Area beside the shipped Firepeak Places
(ADR-073 precedent); `firepeak-volcano` and `firepeak-heart` are not read or changed here.

Seed-owned layout (ADR-033, LAI-0805), versioned by `RIVER_VERSION` like the Heart of Firepeak and
Crocodile Creek: `fp2_lava_river_seed.upgrade_fp2_lava_river` rewrites only the spatial keys.

Uses only what `main` has (every item below is existing engine data, never new physics):

- Glow-flow channels are `gameplay.hazards` of kind LAVA with ER-09 `NEAREST_POINT` recovery to a
  bank post; a recovery never takes the child back before the channel (a checkpoint stands just
  past each one). There is no damage and no timer, and a fall is never graded.
- Steam lifts are `environment.volumes` UPDRAFT forces. The terrace, the vent ledge, the lift and
  the rafts are `gameplay.platforms`; the cooled bridges appear on world-change signals.
- Learning targets are ER-01 `gameplay.targets` (LAND), each with its own answer alias and mark.
- Ember Samples are `PickupCategory.DOUBLOON` pickups (LAI 06, 2026-12-01): "found N of M", never
  scored. Drawn one holder each until the host turns `instancedPickups` on (not on `main`).

Staged, each waiting on an open pull request (dependency matrix section 2):

- Rolling-rock lanes (ER-03): `ROLLER_LANES` is data only and nothing runs it until #185 lands. The
  shelters and the walled walkway are here and unchanged by it.
- PRESS, BOUNCE and BUMP commits (#164, #166): L1 and L3 commit by LAND on the pad, L2 by the panel.
- Pumice Boots are a keepsake only (the ER-04 bridge override is #167).
- Relaxed and Challenge: `platformingBySetting` is authored; runtime wiring is #183, so every child
  plays Standard until it lands.

Coordinates in metres, north is -z. The child starts in the south (z +28) and walks north. The
required route is walking and stairs along the east walkway (x 17 to 23): it crosses no glow-flow
and needs no jump (the jumping standard). Jumps, rafts, steam lifts and stones are optional fun.
"""

from __future__ import annotations

import math

REGION_ID = "fp2-lava-river"
PLACE_SLUG = "fp2-lava-river"
RIVER_VERSION = 1
COURSE_ID = "fp2-lava-river"
FACING_NORTH = math.pi  # forward is (sin yaw, cos yaw): the course runs toward -z
# The design's schematic is about 48 x 40 m with terraces at [3] and ledges at [6]. The accessible
# stairs rise 0.2 m a step and a Place may hold only 64 platforms, so the area is 48 x 64 m and the
# terrace is [1.2], the vent ledge [2.4] (documented in docs/regions/fp2-lava-river.md).
BOUNDS = {"halfExtentX": 24, "halfExtentZ": 32, "wallThickness": 1}

# World change keys at `fp2-lava-river` (kept equal to `firepeak2LavaRiverContent.ts`). Every one is
# recorded by Django when it grades the play (a puzzle, the chest or a pickup); the client never
# posts one (`docs/security/WORLD_CHANGE_INTEGRITY.md`, finding 9).
K = {
    "slab": "FP2_RIVER_SLAB_PLACED",
    "steam": "FP2_RIVER_STEAM_ROUTED",
    "samples": "FP2_RIVER_FOOTBRIDGE_OPEN",
    # L4 and the chest at once: the course's completion record and the reward trigger.
    "safe": "FP2_RIVER_ROUTE_SAFE",
}

BASALT = 0x4A4650
STONE = 0xA7A9AC
ROCK = 0x6E6A7A
EMBER = 0xFF9A3C
COOLED = 0x8C8794
PLATE = 0xD8C7A0
RAFT = 0x8A6A4F
LIFT = 0x3FA7D6

# --- sections ---

# (zone id, label, north z, south z)
SECTIONS = [
    ("south-bank", "the South Bank", 8.0, 32.0),
    ("steam-terraces", "the Steam Terraces", -12.0, 8.0),
    ("rock-slope", "the Rock Slope and Rafts", -22.7, -12.0),
    ("resonator-island", "Resonator Island", -32.0, -22.7),
]

WALK_X = (17.0, 23.0)  # the east walkway: dry ground the whole way, the accessible route

# Glow-flow channels (hazard rects). None reaches the walkway (x 17 to 23): at least 2.5 m clear.
CHANNEL_1 = {"minX": -24.0, "maxX": 14.5, "minZ": 10.5, "maxZ": 15.5}
CHANNEL_2 = {"minX": -24.0, "maxX": 14.5, "minZ": -20.0, "maxZ": -16.5}
CHANNEL_3 = {"minX": 0.0, "maxX": 14.5, "minZ": -29.5, "maxZ": -26.0}
HAZARDS = [
    ("fp2-flow-1", CHANNEL_1, "fp2-cp-start"),
    ("fp2-flow-2", CHANNEL_2, "fp2-cp-slope"),
    ("fp2-flow-3", CHANNEL_3, "fp2-cp-north"),
]
LAVA_BELOW_Y = 0.05

# Checkpoints, in the order a child reaches them: (id, label, x, z, key that opens it for resume).
# One just past each channel, one before each optional high route (the vent ledge).
CHECKPOINTS = [
    ("fp2-cp-start", "the south bank", 0.0, 28.0, None),
    ("fp2-cp-bank", "past the first channel", 0.0, 9.2, None),
    ("fp2-cp-ledge", "the foot of the vent ledge", -6.0, 5.2, "slab"),
    ("fp2-cp-slope", "the rock slope", 20.0, -10.5, "slab"),
    ("fp2-cp-north", "past the raft channel", 0.0, -21.2, "steam"),
    ("fp2-cp-island", "Resonator Island", -16.0, -30.8, "samples"),
]
CHECKPOINT_REACH = 1.0  # half side of the square that counts as reaching a checkpoint

# Bank posts for ER-09 NEAREST_POINT recovery: (id, after checkpoint, label, x, z). Ground only.
RECOVERY_POSTS = [
    ("fp2-post-1-south", "fp2-cp-start", "the south bank post", -10.0, 17.0),
    ("fp2-post-1-north", "fp2-cp-start", "the north bank post", -10.0, 9.2),
    ("fp2-post-2-south", "fp2-cp-slope", "the slope post", -10.0, -15.6),
    ("fp2-post-2-north", "fp2-cp-slope", "the far bank post", -10.0, -21.0),
    ("fp2-post-3-south", "fp2-cp-north", "the stone bank post", 8.0, -24.4),
    ("fp2-post-3-north", "fp2-cp-north", "the cooling bank post", 8.0, -30.8),
]

# Gates across the whole area: (collider id, min z, max z, key that opens it). The walkway passes
# through each, so a child on the accessible route is held by the same learning order.
GATES = [
    ("fp2-gate-1", 7.0, 8.0, "slab"),
    ("fp2-gate-2", -12.5, -11.5, "steam"),
    ("fp2-gate-3", -23.2, -22.2, "samples"),
]
# Other solid walls: (id, min x, max x, min z, max z).
WALKWAY_WALL = ("fp2-walkway-wall", 16.6, 17.0, -10.8, -6.5)  # the walled bypass beside the slope
TUBE_WALLS = [
    ("fp2-tube-wall-north", -23.0, -17.0, -10.5, -10.0),
    ("fp2-tube-wall-south", -23.0, -17.0, -6.5, -6.0),
]

# --- rolling-rock lanes (ER-03, ADR-078): data only until #185 ---

# Where the lanes will run on the rock slope, beside the walled walkway. Empty on `main` so
# nothing harmful runs (the matrix fallback); the shelters below stand in the lane's lee already.
ROLLER_LANES: list[dict] = []
SHELTERS = [("fp2-shelter-1", 14.8, -7.4), ("fp2-shelter-2", 14.8, -9.8)]

# --- platform measures ---

STEP = 0.2  # stairs: 0.2 m rises and 0.8 m treads (the controller steps up 0.25 m)
TREAD = 0.8
TERRACE_TOP = 1.2
LEDGE_TOP = 2.4
PLATE_TOP = 0.15
C1_STONES = (("fp2-c1-stone-1", -10.0, 14.2), ("fp2-c1-stone-2", -10.0, 11.8))
STONE_TOP = 0.3
COOL_X = (12.0, 9.4, 6.8, 4.2, 1.6)  # gaps of 1.4 m (Standard): 1.2 m tops, 2.6 m pitch
COOL_Z = -27.75
PLATE_X = (-6.0, 0.0, 6.0)
SLAB_Z = 22.0
# The three slabs are fixed pieces of basalt: 3, 5 and 7 footprints long (0.5 m each), so a child
# compares them by looking. A footprint mark per footprint is drawn on each slab.
FOOTPRINT = 0.5
SLAB_FOOTPRINTS = {"a": 3, "b": 5, "c": 7}
SLAB_COLORS = {"a": 0xC0392B, "b": 0x2E6FD0, "c": 0x2E9E5B}  # red, blue, green
# The three rock samples: pumice (pale, light), obsidian (glossy black), basalt (dark grey).
SAMPLE_COLORS = {"a": 0xD9CDB4, "b": 0x15151A, "c": 0x4A4650}
SAMPLE_Z = -14.5


def _rect(rid, min_x, max_x, min_z, max_z, **extra):
    return {"id": rid, "minX": min_x, "maxX": max_x, "minZ": min_z, "maxZ": max_z, **extra}


def _box(pid, x, z, width, top, depth, y=0.0, **extra):
    """A platform whose bottom is at `y` and whose walkable top is `y + top`."""
    return {
        "id": pid,
        "size": {"width": width, "height": top, "depth": depth},
        "position": {"x": x, "y": y, "z": z},
        **extra,
    }


def _bounds(area: dict) -> dict:
    return {
        "min_x": area["minX"],
        "max_x": area["maxX"],
        "min_z": area["minZ"],
        "max_z": area["maxZ"],
    }


# --- colliders ---


def colliders() -> list[dict]:
    half = BOUNDS["halfExtentX"]
    out = [_rect(gid, -half, half, z0, z1) for gid, z0, z1, _key in GATES]
    wid, x0, x1, z0, z1 = WALKWAY_WALL
    out.append(_rect(wid, x0, x1, z0, z1))
    out += [_rect(tid, x0, x1, z0, z1) for tid, x0, x1, z0, z1 in TUBE_WALLS]
    return out


def _all_solids() -> list[tuple[str, float, float, float, float]]:
    return [(c["id"], c["minX"], c["maxX"], c["minZ"], c["maxZ"]) for c in colliders()]


# --- platforms (authored once, run on the engine bridge) ---


def _stairs(prefix, x, z_start, direction, tops, width=4.0):
    """Steps going north from `z_start` (direction -1) with the given tops, one per tread."""
    return [
        _box(
            f"{prefix}-{index + 1}",
            x,
            round(z_start + direction * TREAD * (index + 0.5), 3),
            width,
            top,
            TREAD,
            color=STONE,
        )
        for index, top in enumerate(tops)
    ]


UP_TOPS = [round(STEP * n, 3) for n in range(1, 6)]  # 0.2 .. 1.0, then the terrace at 1.2
DOWN_TOPS = list(reversed(UP_TOPS))
WEST_TOPS = [round(TERRACE_TOP + STEP * n, 3) for n in range(1, 6)]  # 1.4 .. 2.2, ledge at 2.4
TERRACE = {"x": 9.5, "z": -1.25, "width": 27.0, "depth": 8.5}
LEDGE = {"x": -14.0, "z": -1.25, "width": 12.0, "depth": 8.5}


def platforms() -> list[dict]:
    out: list[dict] = []
    # S1: the slab plates (L1: stepping on a plate is a LAND), the intro stones over the first
    # channel (optional), and the slab the crane lowers across it once L1 is solved.
    for letter, x in zip("abc", PLATE_X, strict=True):
        out.append(_box(f"fp2-slab-pad-{letter}", x, SLAB_Z, 1.4, PLATE_TOP, 1.4, color=PLATE))
    for pid, x, z in C1_STONES:
        out.append(_box(pid, x, z, 1.2, STONE_TOP, 1.2, color=STONE))
    out.append(
        _box(
            "fp2-slab-bridge",
            0.0,
            13.0,
            2.4,
            0.2,
            6.0,
            color=COOLED,
            activation={
                "trigger": "SIGNAL",
                "source": f"world:{K['slab']}",
                "hiddenUntilActive": True,
            },
        )
    )
    # S2: stairs up the east walkway to the terrace (required), the terrace, a steam lift (optional
    # ride), stairs west to the vent ledge (optional), and the stone platform that rises (L2).
    out += _stairs("fp2-stairs-up", 20.0, 7.0, -1, UP_TOPS)
    out.append(
        _box(
            "fp2-terrace",
            TERRACE["x"],
            TERRACE["z"],
            TERRACE["width"],
            TERRACE_TOP,
            TERRACE["depth"],
            color=BASALT,
        )
    )
    out.append(
        _box(
            "fp2-steam-lift",
            10.0,
            4.4,
            2.4,
            0.2,
            2.4,
            color=LIFT,
            motion={"path": [{"x": 0.0, "y": 1.0, "z": 0.0}], "speed": 0.8, "pauseSeconds": 3},
        )
    )
    for index, top in enumerate(WEST_TOPS):
        out.append(
            _box(
                f"fp2-ledge-step-{index + 1}",
                round(-4.0 - TREAD * (index + 0.5), 3),
                TERRACE["z"],
                TREAD,
                top,
                3.0,
                color=STONE,
            )
        )
    out.append(
        _box(
            "fp2-vent-ledge",
            LEDGE["x"],
            LEDGE["z"],
            LEDGE["width"],
            LEDGE_TOP,
            LEDGE["depth"],
            color=BASALT,
        )
    )
    out.append(
        _box(
            "fp2-steam-platform",
            1.0,
            1.0,
            2.4,
            2.0,
            2.4,
            color=ROCK,
            activation={
                "trigger": "SIGNAL",
                "source": f"world:{K['steam']}",
                "hiddenUntilActive": True,
            },
        )
    )
    out += _stairs("fp2-stairs-down", 20.0, -5.5, -1, DOWN_TOPS)
    # S3: the sample pads (L3: stepping on a pad is a LAND), two rafts across the second channel
    # (optional rides, never part of a guided path) and the footbridge that opens after L3.
    for letter, x in zip("abc", PLATE_X, strict=True):
        out.append(_box(f"fp2-sample-pad-{letter}", x, SAMPLE_Z, 1.4, PLATE_TOP, 1.4, color=PLATE))
    out.append(
        _box(
            "fp2-raft-1",
            -16.0,
            -17.4,
            2.4,
            0.4,
            2.4,
            y=-0.2,
            color=RAFT,
            motion={"path": [{"x": 0.0, "y": 0.0, "z": -1.4}], "speed": 1.0, "pauseSeconds": 2},
        )
    )
    out.append(
        _box(
            "fp2-raft-2",
            -10.0,
            -19.0,
            2.4,
            0.4,
            2.4,
            y=-0.2,
            color=RAFT,
            motion={"path": [{"x": 0.0, "y": 0.0, "z": 1.4}], "speed": 1.0, "pauseSeconds": 2},
        )
    )
    out.append(
        _box(
            "fp2-footbridge",
            6.0,
            -18.25,
            2.4,
            0.2,
            4.5,
            color=COOLED,
            activation={
                "trigger": "SIGNAL",
                "source": f"world:{K['samples']}",
                "hiddenUntilActive": True,
            },
        )
    )
    # S4: the cooling stones (L4: landing on a stone chooses its post), Resonator Island, and the
    # bridge the stones cool into.
    for letter, x in zip("abcde", COOL_X, strict=True):
        out.append(_box(f"fp2-cool-stone-{letter}", x, COOL_Z, 1.2, STONE_TOP, 1.2, color=ROCK))
    out.append(_box("fp2-island", -6.25, -28.0, 11.5, 0.2, 4.0, color=BASALT))
    out.append(
        _box(
            "fp2-cool-bridge",
            6.9,
            COOL_Z,
            13.6,
            0.35,
            2.0,
            color=COOLED,
            activation={
                "trigger": "SIGNAL",
                "source": f"world:{K['safe']}",
                "hiddenUntilActive": True,
            },
        )
    )
    return out


# The walking route depends on these static platforms; every other platform is optional fun.
REQUIRED_PLATFORMS = {
    *(f"fp2-slab-pad-{n}" for n in "abc"),
    *(f"fp2-stairs-up-{n}" for n in range(1, len(UP_TOPS) + 1)),
    "fp2-terrace",
    *(f"fp2-stairs-down-{n}" for n in range(1, len(DOWN_TOPS) + 1)),
    *(f"fp2-sample-pad-{n}" for n in "abc"),
}


def _zone(zid, min_x, max_x, min_z, max_z, message):
    return {"rect": _rect(zid, min_x, max_x, min_z, max_z), "enterMessage": message}


ZONE_MESSAGES = {
    "south-bank": (
        "The Lava River! Tam will show you the way. Walk the east path, or hop the stones."
    ),
    "steam-terraces": "The Steam Terraces. Climb the steps and turn the valve wheels.",
    "rock-slope": "The Rock Slope. Step on the rock that fits the clue. Rafts are just for fun.",
    "resonator-island": "Resonator Island. Land on the stones in order and cool the river.",
}

HALF_X = BOUNDS["halfExtentX"]


def zones() -> list[dict]:
    return [
        _zone(f"fp2-zone-{sid}", -HALF_X, HALF_X, north, south, ZONE_MESSAGES[sid])
        for sid, _label, north, south in SECTIONS
    ]


RECOVERY_LEAD = "Whoa, too toasty! Back to the bank."


def platforming() -> dict:
    """The live part (`scene["platforming"]`): section zones and the recovery line only."""
    return {"platforms": [], "pressurePlates": [], "zones": zones(), "recoveryLead": RECOVERY_LEAD}


def authored_course() -> dict:
    """Everything spatial in the live platforming shape, checked as a whole by
    `platforming.layout_problems` (`fp2_lava_river_seed.course_problems`)."""
    return {
        "platforms": platforms(),
        "pressurePlates": [],
        "checkpoints": [
            {"id": cid, "label": label, "x": x, "z": z, "yaw": round(FACING_NORTH, 3)}
            for cid, label, x, z, _key in CHECKPOINTS
        ],
        "hazards": [
            {"id": hid, "rect": _rect(f"{hid}:area", **_bounds(area))} for hid, area, _cp in HAZARDS
        ],
        "zones": zones(),
        "recoveryLead": RECOVERY_LEAD,
    }


# --- engine bridge ---


def _engine_platform(p: dict) -> dict:
    spec = {
        "id": p["id"],
        "position": dict(p["position"]),
        "size": {"x": p["size"]["width"], "y": p["size"]["height"], "z": p["size"]["depth"]},
        "route": "REQUIRED" if p["id"] in REQUIRED_PLATFORMS else "OPTIONAL",
    }
    if "color" in p:
        spec["color"] = p["color"]
    if "motion" in p:
        motion = p["motion"]
        spec["moving"] = {
            "path": [dict(point) for point in motion["path"]],
            "mode": motion.get("mode", "PING_PONG"),
            "speed": motion["speed"],
            "pauseSeconds": motion.get("pauseSeconds", 1),
        }
    activation = p.get("activation") or {}
    if activation.get("trigger") == "SIGNAL":
        spec["appearSignalId"] = activation["source"]
    return spec


def _square(x: float, z: float, half: float = 1.0) -> dict:
    return {
        "minX": round(x - half, 3),
        "maxX": round(x + half, 3),
        "minZ": round(z - half, 3),
        "maxZ": round(z + half, 3),
    }


def _top_area(platform: dict) -> dict:
    x, z = platform["position"]["x"], platform["position"]["z"]
    return _square(x, z, min(platform["size"]["width"], platform["size"]["depth"]) / 2)


def _checkpoint(cid, label, x, z, key) -> dict:
    out = {
        "id": cid,
        "courseId": COURSE_ID,
        "position": {"x": x, "y": 0.0, "z": z},
        "yaw": round(FACING_NORTH, 3),
        "label": label,
        "halfSize": CHECKPOINT_REACH,
    }
    if key:
        out["requiresSignalId"] = f"world:{K[key]}"
    return out


def jump_challenges() -> list[dict]:
    """Each jump with its walking route. Both emit the same claim and earn nothing."""
    by_id = {p["id"]: p for p in platforms()}
    cps = {cid: (x, z) for cid, _label, x, z, _key in CHECKPOINTS}
    at = lambda cid: _square(*cps[cid])  # noqa: E731
    walk = _square(20.0, 9.2, 1.5)
    return [
        {
            "challengeId": "fp2-channel-1",
            "optional": False,
            "routes": [
                {
                    "routeId": "fp2-channel-1-stones",
                    "kind": "JUMP",
                    "start": at("fp2-cp-start"),
                    "goal": _top_area(by_id["fp2-c1-stone-2"]),
                },
                {
                    "routeId": "fp2-channel-1-walkway",
                    "kind": "ACCESSIBLE",
                    "start": at("fp2-cp-start"),
                    "goal": walk,
                },
            ],
        },
        {
            "challengeId": "fp2-terrace-climb",
            "optional": False,
            "routes": [
                {
                    "routeId": "fp2-terrace-steam",
                    "kind": "JUMP",
                    "start": at("fp2-cp-bank"),
                    "goal": _square(9.5, 1.0, 1.5),
                },
                {
                    "routeId": "fp2-terrace-stairs",
                    "kind": "ACCESSIBLE",
                    "start": at("fp2-cp-bank"),
                    "goal": _top_area(by_id[f"fp2-stairs-up-{len(UP_TOPS)}"]),
                },
            ],
        },
        {
            "challengeId": "fp2-cooling-stones",
            "optional": False,
            "routes": [
                {
                    "routeId": "fp2-stones-jump",
                    "kind": "JUMP",
                    "start": at("fp2-cp-north"),
                    "goal": _top_area(by_id["fp2-cool-stone-e"]),
                },
                {
                    "routeId": "fp2-stones-walkway",
                    "kind": "ACCESSIBLE",
                    "start": at("fp2-cp-north"),
                    "goal": _square(20.0, -30.8, 1.5),
                },
            ],
        },
    ]


def targets() -> list[dict]:
    """ER-01 targets: landing on a pad or stone chooses its answer alias (never reused)."""
    out = []
    for letter in "abc":
        out.append(
            {"entityId": SLAB_IDS[letter], "platformId": f"fp2-slab-pad-{letter}", "via": ["LAND"]}
        )
    for letter in "abc":
        out.append(
            {
                "entityId": SAMPLE_IDS[letter],
                "platformId": f"fp2-sample-pad-{letter}",
                "via": ["LAND"],
            }
        )
    for letter in "abcde":
        out.append(
            {
                "entityId": POST_IDS[letter],
                "platformId": f"fp2-cool-stone-{letter}",
                "via": ["LAND"],
            }
        )
    return out


# UPDRAFT steam lifts: the force is under the engine's gravity, so it lengthens a jump from the
# ground in front of the terrace and never lifts a standing child. Optional.
STEAM_VENTS = [("fp2-vent-1", 6.0, 4.6), ("fp2-vent-2", 13.5, 4.6)]
STEAM_STRENGTH = 12.0


def _steam_forces() -> list[dict]:
    return [
        {
            "id": vid,
            "kind": "UPDRAFT",
            "box": {
                "min": {"x": x - 0.8, "y": 0.0, "z": z - 0.8},
                "max": {"x": x + 0.8, "y": 3.5, "z": z + 0.8},
            },
            "direction": {"x": 0.0, "y": 1.0, "z": 0.0},
            "strength": STEAM_STRENGTH,
            "maxAcceleration": STEAM_STRENGTH,
            "rampInSeconds": 0.3,
            "neverPushIntoHazard": True,
        }
        for vid, x, z in STEAM_VENTS
    ]


def _recovery_points() -> list[dict]:
    return [
        {
            "id": pid,
            "afterCheckpointId": after,
            "position": {"x": x, "y": 0.0, "z": z},
            "yaw": round(FACING_NORTH, 3),
            "label": label,
        }
        for pid, after, label, x, z in RECOVERY_POSTS
    ]


def engine_bridge() -> dict:
    goal = {"id": "fp2-goal-chest", "courseId": COURSE_ID, "rect": _square(*CHEST_SPOT, 1.5)}
    return {
        "allowEnginePlatforms": True,
        "capabilities": [
            {
                "id": "gameplay.checkpoints",
                "config": {
                    "checkpoints": [_checkpoint(*row) for row in CHECKPOINTS],
                    "goals": [goal],
                },
            },
            {
                "id": "gameplay.hazards",
                "config": {
                    "hazards": [
                        {
                            "id": hid,
                            "kind": "LAVA",
                            "rect": {
                                "minX": area["minX"],
                                "maxX": area["maxX"],
                                "minZ": area["minZ"],
                                "maxZ": area["maxZ"],
                            },
                            "belowY": LAVA_BELOW_Y,
                            "checkpointId": cp,
                            "messageKey": "hazard.lava.tooHot",
                        }
                        for hid, area, cp in HAZARDS
                    ],
                    "recovery": "NEAREST_POINT",
                    "recoveryPoints": _recovery_points(),
                },
            },
            {"id": "gameplay.jumpChallenges", "config": {"challenges": jump_challenges()}},
            {
                "id": "gameplay.platforms",
                "config": {"platforms": [_engine_platform(p) for p in platforms()]},
            },
            {"id": "gameplay.targets", "config": {"targets": targets()}},
            {
                "id": "environment.volumes",
                "config": {
                    "surfaces": [],
                    "forces": _steam_forces(),
                    "hazardRects": [dict(area) for _hid, area, _cp in HAZARDS],
                },
            },
        ],
    }


# --- settings (ER-06): data now, runtime wiring in #183 ---

# The slice's settings table (docs/FIREPEAK_2_VERTICAL_SLICE.md section 9) as far as
# `platformingBySetting` can express it on `main`: the landing dwell and the raft speed. Stone gaps,
# rock telegraphs and steam height have no per-setting field yet; they stay at Standard and are
# listed in the region doc. Motor parameters only: no variant touches a question or an answer.
PLATFORMING_BY_SETTING = {
    "RELAXED": {"commitDwellSeconds": 0.8, "platformSpeedScale": 0.7},
    "STANDARD": {"commitDwellSeconds": 0.5, "platformSpeedScale": 1.0},
    "CHALLENGE": {"commitDwellSeconds": 0.4, "platformSpeedScale": 1.3},
}


# --- what the child sees (effects, stand-ins, lights) ---

# asset id -> (runtime kind, category, display name). Django-created ContentAsset rows with no
# version: the game draws a stand-in until LAI 07 publishes a model. The `firepeak-*` ids are the
# shipped ones, reused (their rows are created only when missing).
ASSET_DEFS = {
    "fp2-tam": ("character", "npc", "Tam Okafor"),
    "fp2-mira-sol": ("character", "npc", "Dr. Mira Sol"),
    "firepeak-professor-basalt": ("character", "npc", "Professor Basalt"),
    "fp2-slab": ("prop", "prop", "Basalt slab"),
    "fp2-footprint": ("prop", "scenery", "Footprint mark"),
    "fp2-slab-crane": ("prop", "scenery", "Slab crane"),
    "fp2-valve-wheel": ("prop", "prop", "Overhead valve wheel"),
    "fp2-open-lever": ("prop", "prop", "Open lever"),
    "fp2-sample-pad": ("prop", "prop", "Rock sample"),
    "fp2-cooling-post": ("prop", "prop", "Cooling post"),
    "fp2-answer-mark": ("prop", "prop", "Answer mark"),
    "fp2-resonator": ("prop", "scenery", "River resonator"),
    "fp2-research-hut": ("prop", "scenery", "Research hut"),
    "fp2-wall": ("prop", "scenery", "Basalt wall"),
    "fp2-shelter": ("prop", "scenery", "Rock shelter"),
    "fp2-ember-sample": ("collectible", "collectible", "Ember Sample"),
    "fp2-geode": ("collectible", "collectible", "Crystal geode"),
}

STAND_IN_FOR = {
    "fp2-tam": ("FIGURE", 0x2F8F6E),
    "fp2-mira-sol": ("FIGURE", 0x9B6FD0),
    "firepeak-professor-basalt": ("FIGURE", 0x6E8B9C),
    "fp2-slab": ("BOX", 0x6E6A7A),
    "fp2-footprint": ("MARKER", 0xFFFFFF),
    "fp2-slab-crane": ("GEAR", 0xB87333),
    "fp2-valve-wheel": ("VALVE", 0xB33A3A),
    "fp2-open-lever": ("SWITCH", 0xF2C94C),
    "fp2-sample-pad": ("ROCK", 0x4A4650),
    "fp2-cooling-post": ("MARKER", 0xC58B4F),
    "fp2-answer-mark": ("MARKER", 0xE8E2D0),
    "fp2-resonator": ("CRYSTAL", 0x7FE7FF),
    "fp2-research-hut": ("HOUSE", 0x8A6A4F),
    "fp2-wall": ("BOX", BASALT),
    "fp2-shelter": ("ARCH", 0x8C8794),
    "fp2-ember-sample": ("CRYSTAL", EMBER),
    "fp2-geode": ("CRYSTAL", 0xB58CFF),
}


def lights() -> list[dict]:
    return [
        {
            "id": "fp2-glow-south",
            "x": 0,
            "y": 1.5,
            "z": 13,
            "color": 0xFF6A1A,
            "intensity": 2.4,
            "distance": 22,
        },
        {
            "id": "fp2-glow-raft",
            "x": -8,
            "y": 1.5,
            "z": -18,
            "color": 0xFF6A1A,
            "intensity": 2.4,
            "distance": 22,
        },
        {
            "id": "fp2-glow-resonator",
            "x": -6,
            "y": 2.5,
            "z": -28,
            "color": 0x7FE7FF,
            "intensity": 2.6,
            "distance": 16,
        },
    ]


def effects() -> dict:
    wall_stand_ins = [
        {
            "entityId": f"{gid}-model",
            "shape": "BOX",
            "color": BASALT,
            "hiddenWhenChangeKey": K[key],
        }
        for gid, _z0, _z1, key in GATES
    ] + [
        {"entityId": f"{wid}-model", "shape": "BOX", "color": BASALT}
        for wid, *_rest in (WALKWAY_WALL, *TUBE_WALLS)
    ]
    plain = [
        {
            "entityId": p["entity_id"],
            "shape": STAND_IN_FOR[p["asset"]][0],
            "color": STAND_IN_FOR[p["asset"]][1],
        }
        for p in placements()
        if p["asset"] in STAND_IN_FOR and p["asset"] != "fp2-wall"
    ]
    # The slabs and the rock samples look different from each other: a child compares them by
    # looking, never by reading a label (learning design L1 and L3).
    colors = {
        **{SLAB_IDS[n]: c for n, c in SLAB_COLORS.items()},
        **{SAMPLE_IDS[n]: c for n, c in SAMPLE_COLORS.items()},
    }
    for stand_in in plain:
        if stand_in["entityId"] in colors:
            stand_in["color"] = colors[stand_in["entityId"]]
    return {
        "lava": [
            {
                "id": hid,
                "minX": area["minX"],
                "maxX": area["maxX"],
                "minZ": area["minZ"],
                "maxZ": area["maxZ"],
                # Drawn only: the engine hazard is what recovers the child.
                "visualOnly": True,
                "safe": [],
            }
            for hid, area, _cp in HAZARDS
        ],
        "steam": [{"id": f"{vid}-plume", "x": x, "z": z, "height": 3} for vid, x, z in STEAM_VENTS],
        "lights": lights(),
        "openings": [{"colliderId": gid, "whenChangeKey": K[key]} for gid, _z0, _z1, key in GATES],
        "standIns": [*wall_stand_ins, *plain],
    }


# --- placements ---

SLAB_IDS = {letter: f"fp2-slab-{letter}" for letter in "abc"}
SAMPLE_IDS = {letter: f"fp2-sample-{letter}" for letter in "abc"}
POST_IDS = {letter: f"fp2-post-{letter}" for letter in "abcde"}
WHEEL_IDS = {letter: f"fp2-wheel-{letter}" for letter in "abc"}
LEVER_ID = "fp2-open-lever"
SLAB_MARK_IDS = {letter: f"fp2-slab-{letter}-mark" for letter in "abc"}
SAMPLE_MARK_IDS = {letter: f"fp2-sample-{letter}-mark" for letter in "abc"}
COOL_MARK_IDS = {letter: f"fp2-cool-{letter}-mark" for letter in "abcde"}
CHEST_SPOT = (16.0, -30.5)
POST_Z = -30.6

# Ember Samples, 20 (design section 6): (entity number, x, z, elevation).
EMBER_SPOTS = [
    # 5 on the stepping-stone line and the banks of the first channel
    (-10.0, 14.2, 0.7),
    (-10.0, 11.8, 0.7),
    (-10.0, 17.6, 0.3),
    (-14.0, 9.2, 0.3),
    (-6.0, 9.2, 0.3),
    # 4 on the terrace
    (-2.0, 1.0, 1.5),
    (6.0, -4.0, 1.5),
    (12.0, -4.0, 1.5),
    (16.0, 1.0, 1.5),
    # 3 on the vent ledge
    (-12.0, -1.0, 2.7),
    (-15.0, -1.0, 2.7),
    (-18.0, -1.0, 2.7),
    # 4 in the lava tube (an open nook on the west bank)
    (-21.0, -8.7, 0.3),
    (-19.0, -8.7, 0.3),
    (-21.0, -7.3, 0.3),
    (-19.0, -7.3, 0.3),
    # 4 on the rafts' line
    (-16.0, -17.6, 0.8),
    (-16.0, -19.2, 0.8),
    (-10.0, -17.6, 0.8),
    (-10.0, -19.2, 0.8),
]
GEODE = ("fp2-river-geode", -22.0, -7.9, 0.3)

NPC_PLACEMENTS = [
    # entity, npc id, asset, label, x, z, elevation, yaw
    ("fp2-tam", "tam-okafor", "fp2-tam", "Tam Okafor", -3.0, 25.0, 0.0, 3.14),
    (
        "fp2-basalt",
        "professor-basalt",
        "firepeak-professor-basalt",
        "Professor Basalt",
        4.0,
        25.0,
        0.0,
        3.14,
    ),
    ("fp2-mira-sol", "dr-mira-sol", "fp2-mira-sol", "Dr. Mira Sol", 3.0, -3.5, TERRACE_TOP, 0.6),
]


def _obj(entity, asset, label, x, z, size, elevation=0.0, kind="PROP", rotation_y=0.0, **extra):
    return {
        "entity_id": entity,
        "kind": kind,
        "asset": asset,
        "label": label,
        "x": x,
        "z": z,
        "elevation": elevation,
        "rotation_y": rotation_y,
        "size": size,
        **extra,
    }


def placements() -> list[dict]:
    out: list[dict] = []
    for entity, npc, asset, label, x, z, elevation, yaw in NPC_PLACEMENTS:
        out.append(
            _obj(entity, asset, label, x, z, (0.6, 1.7, 0.6), elevation, "NPC", yaw, npc=npc)
        )
    # L1: the three slabs on their plates, the crane above the first channel.
    for letter, x in zip("abc", PLATE_X, strict=True):
        out.append(
            _obj(
                SLAB_IDS[letter],
                "fp2-slab",
                f"Slab {letter.upper()}",
                x,
                SLAB_Z,
                (SLAB_FOOTPRINTS[letter] * FOOTPRINT, 0.3, 0.5),
                PLATE_TOP,
            )
        )
        # One footprint mark per footprint of the slab's length, drawn on its top.
        count = SLAB_FOOTPRINTS[letter]
        for n in range(count):
            out.append(
                _obj(
                    f"fp2-slab-{letter}-foot-{n + 1}",
                    "fp2-footprint",
                    "Footprint",
                    round(x + (n - (count - 1) / 2) * FOOTPRINT, 3),
                    SLAB_Z,
                    (0.3, 0.02, 0.4),
                    PLATE_TOP + 0.3,
                    kind="SCENERY",
                )
            )
        out.append(
            _obj(
                SLAB_MARK_IDS[letter],
                "fp2-answer-mark",
                f"Plate {letter.upper()}",
                x,
                SLAB_Z + 0.9,
                (0.6, 0.02, 0.6),
                PLATE_TOP,
                kind="SCENERY",
            )
        )
    out.append(
        _obj(
            "fp2-slab-crane",
            "fp2-slab-crane",
            "Slab crane",
            0.0,
            18.5,
            (1.0, 3.0, 1.0),
            kind="SCENERY",
        )
    )
    # L2: the overhead valve wheels and the Open lever on the terrace.
    for letter, x in zip("abc", (4.0, 9.0, 14.0), strict=True):
        out.append(
            _obj(
                WHEEL_IDS[letter],
                "fp2-valve-wheel",
                f"Valve wheel {letter.upper()}",
                x,
                -2.0,
                (0.8, 1.0, 0.4),
                TERRACE_TOP,
            )
        )
    out.append(
        _obj(LEVER_ID, "fp2-open-lever", "Open lever", 19.5, -2.0, (0.4, 1.2, 0.4), TERRACE_TOP)
    )
    # L3: the three rock samples on their pads.
    for letter, x in zip("abc", PLATE_X, strict=True):
        out.append(
            _obj(
                SAMPLE_IDS[letter],
                "fp2-sample-pad",
                f"Rock sample {letter.upper()}",
                x,
                SAMPLE_Z,
                (0.9, 0.7, 0.9),
                PLATE_TOP,
            )
        )
        out.append(
            _obj(
                SAMPLE_MARK_IDS[letter],
                "fp2-answer-mark",
                f"Pad {letter.upper()}",
                x,
                SAMPLE_Z + 0.9,
                (0.6, 0.02, 0.6),
                PLATE_TOP,
                kind="SCENERY",
            )
        )
    # L4: a post on the north bank beside each stone (the accessible answer), a mark on each stone.
    for letter, x in zip("abcde", COOL_X, strict=True):
        out.append(
            _obj(
                POST_IDS[letter],
                "fp2-cooling-post",
                f"Post {letter.upper()}",
                x,
                POST_Z,
                (0.4, 1.2, 0.4),
            )
        )
        out.append(
            _obj(
                COOL_MARK_IDS[letter],
                "fp2-answer-mark",
                f"Stone {letter.upper()}",
                x,
                COOL_Z,
                (0.8, 0.02, 0.8),
                STONE_TOP,
                kind="SCENERY",
            )
        )
    # Scenery: the resonator, the hut, the shelters.
    out.append(
        _obj(
            "fp2-resonator",
            "fp2-resonator",
            "River resonator",
            -6.0,
            -28.0,
            (1.2, 2.0, 1.2),
            0.2,
            kind="SCENERY",
        )
    )
    out.append(
        _obj(
            "fp2-research-hut",
            "fp2-research-hut",
            "Research hut",
            -20.0,
            -30.0,
            (3.0, 2.4, 2.4),
            kind="SCENERY",
        )
    )
    for sid, x, z in SHELTERS:
        out.append(_obj(sid, "fp2-shelter", "Rock shelter", x, z, (1.6, 1.6, 1.0), kind="SCENERY"))
    # Every solid has a drawn stand-in (Crocodile Creek's invisible-wall lessons, #190, #191).
    for gid, z0, z1, _key in GATES:
        out.append(
            _obj(
                f"{gid}-model",
                "fp2-wall",
                "Basalt wall",
                0.0,
                (z0 + z1) / 2,
                (2 * HALF_X, 1.8, z1 - z0),
                kind="SCENERY",
            )
        )
    for wid, x0, x1, z0, z1 in (WALKWAY_WALL, *TUBE_WALLS):
        out.append(
            _obj(
                f"{wid}-model",
                "fp2-wall",
                "Basalt wall",
                (x0 + x1) / 2,
                (z0 + z1) / 2,
                (x1 - x0, 1.8, z1 - z0),
                kind="SCENERY",
            )
        )
    # Ember Samples (exploration collectibles, never scored) and the geode.
    for index, (x, z, elevation) in enumerate(EMBER_SPOTS, start=1):
        out.append(
            _obj(
                f"fp2-river-sample-{index:02d}",
                "fp2-ember-sample",
                "Ember Sample",
                x,
                z,
                (0.4, 0.5, 0.4),
                elevation,
                "COLLECTIBLE",
                pickup_key=f"FP2_RIVER_SAMPLE_{index:02d}",
                pickup_category="DOUBLOON",
            )
        )
    gid, gx, gz, gelev = GEODE
    out.append(
        _obj(
            gid,
            "fp2-geode",
            "Crystal geode",
            gx,
            gz,
            (0.5, 0.5, 0.5),
            gelev,
            "COLLECTIBLE",
            pickup_key="FP2_RIVER_GEODE",
            pickup_rule="fp2-rule-river-geode",
        )
    )
    return out


CHEST = {
    "entity_id": "fp2-river-chest",
    "label": "The expedition chest",
    "x": CHEST_SPOT[0],
    "z": CHEST_SPOT[1],
    "clue": "The expedition chest opens by itself when you cool the river stones in order.",
}


def answer_marks() -> dict:
    """`scene["answerMarks"]`: each answer entity's own mark (never shared across stages)."""
    return {
        **{SLAB_IDS[n]: [SLAB_MARK_IDS[n]] for n in "abc"},
        **{SAMPLE_IDS[n]: [SAMPLE_MARK_IDS[n]] for n in "abc"},
        **{POST_IDS[n]: [COOL_MARK_IDS[n]] for n in "abcde"},
    }


def scene() -> dict:
    """The whole `WorldRegion.scene` the seed writes."""
    fx = effects()
    return {
        "fp2LavaRiverVersion": RIVER_VERSION,
        "bounds": dict(BOUNDS),
        "environment": {"backgroundColor": 0x3B2A33},
        "groundAssetId": "ground-tile-stone",
        "copy": {
            "loading": "Heading to the Lava River with Tam.",
            "instructions": "Cross the river step by step and tune the resonator to cool it.",
            "altNavLabel": "Go back to the island",
        },
        "colliders": colliders(),
        "effects": fx,
        "platforming": platforming(),
        "platformingBySetting": PLATFORMING_BY_SETTING,
        "engineBridge": engine_bridge(),
        "answerMarks": answer_marks(),
    }
