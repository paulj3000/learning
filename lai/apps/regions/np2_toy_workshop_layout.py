"""North Pole 2.0, The Great Toy Workshop: the vertical slice's layout (NP2-02, GitHub #169).

Design: `docs/NORTH_POLE_2_VERTICAL_SLICE.md` and `docs/NORTH_POLE_2_LEVEL_SCHEMATICS.md`. Its own
Place and 3D Area on the realm `north-pole` (the Crocodile Creek precedent, ADR-073), so the shipped
`north-pole-village` Area is not read or changed.

Seed-owned layout (ADR-033, LAI-0805), versioned by `LAYOUT_VERSION` like the Creek:
`np2_toy_workshop_seed.upgrade_np2_toy_workshop` rewrites only the spatial keys.

Everything here runs on the engine bridge with engine components that exist on `main`: CONVEYOR
force volumes, moving, spinning and bounce platforms, a lift, signal platforms, checkpoints, a
static hazard with NEAREST_POINT recovery, and `gameplay.targets` (LAND). Nothing needs a commit
method or a scene field that `main` cannot honour (implementation plan, section 10):

- L1 answers by LANDING on a counter pad (or the action button on its marker).
- L2 (sort the toys) is a CHOOSE_ANSWER at the three chutes, by the action button. The design's
  SORT_ITEMS needs a client sort panel that is not on `main` (see the region doc).
- L3 answers by LANDING on the press pads in order (BOUNCE is staged to #166).
- L4 answers by the action button on a press button under each part block (BUMP is staged to
  #164 and #166).

Staged, each waiting on its dependency (the region doc lists them): breakable crates (ER-02 bridge
views, #185), Spring Boots (ER-04 bridge, #167), the BOUNCE and BUMP commits (#166, #164), PRESS
plates, moving toy props on the belts (NP-N3), the platforming setting reaching the engine at
runtime (#183), the touch pickup (#181) and the HUD's "found N of M" (#184).

Required route: walking, floor and stairs only. Moving, spinning, bouncing and appearing platforms
are optional fun (the jumping standard, rule 3). The gallery and the loft are thin decks above open
floor, so a checkpoint on the floor is always a valid place to be put back.

Coordinates: metres; north is -z. The child starts in the south (z +18) and walks north. Levels:
floor 0 m, gallery deck 3 m, loft deck 6 m.
"""

from __future__ import annotations

import math

REGION_ID = "np2-toy-workshop"
PLACE_SLUG = "np2-toy-workshop"
WORLD_SLUG = "north-pole"
LAYOUT_VERSION = 1
COURSE_ID = "np2-toy-workshop"
FACING_NORTH = math.pi  # forward is (sin yaw, cos yaw): the course runs toward -z

BOUNDS = {"halfExtentX": 22, "halfExtentZ": 18, "wallThickness": 1}

# World change keys at `np2-toy-workshop` (kept equal to `np2ToyWorkshopContent.ts`). Every one is
# recorded by region play only: an Area puzzle, a chest or a pickup. Never by the generic route.
K = {
    "counted": "NP2_WORKSHOP_COUNTED",  # L1: the shutter to the sorting floor lifts
    "sorted": "NP2_WORKSHOP_SORTED",  # L2: the crane lowers the ramp to the gallery
    "pattern": "NP2_WORKSHOP_PATTERN_STAMPED",  # L3: the gate to the loft ramp opens
    # L4 and the chest. Recording it is also the course's completion record.
    "running": "NP2_WORKSHOP_RUNNING",
    "token": "NP2_WORKSHOP_TOKEN_FOUND",
}

# Gift bows are DOUBLOON pickups (LAI 06, NP2-L1): "found N of M", never scored or spent.
BOW_KEY_PREFIX = "NP2_WORKSHOP_BOW_"
BOW_COUNT = 20


def bow_key(n: int) -> str:
    return f"{BOW_KEY_PREFIX}{n:02d}"


def bow_entity(n: int) -> str:
    return f"np2-ws-bow-{n:02d}"


# --- palette ---

WOOD = 0xC58B4F
BELT = 0x4A4F57
PAD = 0xF2C94C
SPRING = 0xE0533D
DECK = 0xB07A4A
STEP = 0xA7845A
RED = 0xC0392B
BLUE = 0x3E78B2
GREEN = 0x4F9D69
CREAM = 0xF3E5C8

# --- sections ---

# (zone id, label, north z, south z). Zones are on the floor: the upper decks sit inside them.
SECTIONS = [
    ("doors", "the Workshop Doors", 10.0, 18.0),
    ("sorting", "the Sorting Floor", -3.0, 10.0),
    ("press", "the Pattern Press", -10.8, -3.0),
    ("loft", "the Assembly Loft", -18.0, -10.8),
]

GALLERY_TOP = 3.0
LOFT_TOP = 6.0
DECK_THICKNESS = 0.3
STEP_RISE = 0.25
STEP_TREAD = 0.6
STEP_BOX_DEPTH = 0.8
STEP_COUNT = 12  # 12 x 0.25 = 3.0 m

# The two shutters and gates that pace the course (each opens on its learning key).
SHUTTER = ("np2-ws-shutter", -22.0, 22.0, 9.6, 10.4, K["counted"])
RAMP1 = {"x0": 18.0, "x1": 21.0, "start_z": 4.2}
# The loft ramp runs east along the gallery deck from x -20.5 to a landing at the loft's level.
RAMP2 = {"start_x": -20.5, "z0": -8.5, "z1": -5.5}
LANDING = {"minX": -13.3, "maxX": -9.3, "minZ": -10.8, "maxZ": -5.5}
GATE2 = ("np2-ws-gate-crane", 18.0, 21.1, 4.2, 4.8, K["sorted"])
GATE3 = ("np2-ws-gate-loft", -20.9, -20.5, -8.5, -5.5, K["pattern"])
# Rails keep every step reachable only from its foot (always solid).
RAILS = [
    ("np2-ws-rail-1w", 17.6, 18.0, -3.0, 4.8),
    ("np2-ws-rail-1e", 21.1, 22.0, -3.0, 4.8),
    ("np2-ws-rail-2n", -20.5, -13.3, -8.8, -8.5),
    ("np2-ws-rail-2s", -20.5, -13.3, -5.5, -5.2),
]
GATES = [SHUTTER, GATE2, GATE3]

PIT = {"minX": -12.0, "maxX": 2.0, "minZ": 0.0, "maxZ": 6.0}

# Checkpoints are on the floor (a respawn puts the child at x, z on the ground), never under a
# moving platform, never in the pit. (id, label, x, z, key that opens it for resume; None).
CHECKPOINTS = [
    ("np2-cp-doors", "the workshop doors", -17.0, 15.0, None),
    ("np2-cp-past-pit", "past the toy pit", 5.5, 3.0, None),
    ("np2-cp-crane", "the crane ramp", 15.5, 6.5, K["sorted"]),
    ("np2-cp-press", "under the pattern press", -1.0, -1.6, K["pattern"]),
]
CHECKPOINT_REACH = 1.2

CHEST_SPOT = (19.0, -14.5)
CHEST_ELEVATION = LOFT_TOP

# Floor gift bows and the toy vault (the secret under the gallery deck).
VAULT = {"minX": -21.0, "maxX": -14.0, "minZ": -9.5, "maxZ": -4.0}

# --- geometry helpers ---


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


def _square(x: float, z: float, half: float = 1.0) -> dict:
    return {
        "minX": round(x - half, 3),
        "maxX": round(x + half, 3),
        "minZ": round(z - half, 3),
        "maxZ": round(z + half, 3),
    }


# --- colliders (every one has a drawn stand-in: see `effects()`) ---


def colliders() -> list[dict]:
    out = [_rect(gid, x0, x1, z0, z1) for gid, x0, x1, z0, z1, _key in GATES]
    out += [_rect(rid, x0, x1, z0, z1) for rid, x0, x1, z0, z1 in RAILS]
    return out


# --- the learning targets ---

COUNTER_X = (10.0, 14.0, 18.0)
COUNTER_Z = 12.4
CHUTE_X = (4.0, 9.0, 14.0)
CHUTE_Z = 7.8
PRESS_X = (-6.0, -2.0, 2.0, 6.0)
PRESS_Z = -7.0
BUTTON_X = (2.0, 6.0, 10.0, 14.0)
BUTTON_Z = -14.0

COUNTER_IDS = {letter: f"np2-ws-pad-{letter}" for letter in "abc"}
CHUTE_IDS = {letter: f"np2-ws-chute-{letter}" for letter in "abc"}
PRESS_IDS = {letter: f"np2-ws-press-{letter}" for letter in "abcd"}
BUTTON_IDS = {letter: f"np2-ws-btn-{letter}" for letter in "abcd"}

# One distinct mark per answer, on the thing the child sees (never reused across puzzles).
COUNTER_MARKS = {letter: f"np2-ws-pad-{letter}-mark" for letter in "abc"}
CHUTE_MARKS = {letter: f"np2-ws-chute-{letter}-sign" for letter in "abc"}
PRESS_MARKS = {letter: f"np2-ws-press-{letter}-mark" for letter in "abcd"}
BLOCK_MARKS = {letter: f"np2-ws-block-{letter}" for letter in "abcd"}

# The ramp steps (required, static): tops climb a quarter metre each.


def _ramp(prefix: str, x0: float, x1: float, start_z: float, base: float) -> list[dict]:
    out = []
    for index in range(1, STEP_COUNT + 1):
        # Each box is 0.8 m deep (the engine's smallest top) on a 0.6 m pitch: it reaches 0.2 m
        # into the next, taller step, so the visible tread is 0.6 m.
        centre = start_z - STEP_TREAD * (index - 1) - STEP_BOX_DEPTH / 2
        out.append(
            _box(
                f"{prefix}-{index}",
                round((x0 + x1) / 2, 3),
                round(centre, 3),
                x1 - x0,
                round(STEP_RISE * index, 3),
                STEP_BOX_DEPTH,
                y=base,
                color=STEP,
            )
        )
    return out


def _ramp_east(prefix: str, start_x: float, z0: float, z1: float, base: float) -> list[dict]:
    """The same steps, climbing east along x (the loft ramp)."""
    out = []
    for index in range(1, STEP_COUNT + 1):
        centre = start_x + STEP_TREAD * (index - 1) + STEP_BOX_DEPTH / 2
        out.append(
            _box(
                f"{prefix}-{index}",
                round(centre, 3),
                round((z0 + z1) / 2, 3),
                STEP_BOX_DEPTH,
                round(STEP_RISE * index, 3),
                z1 - z0,
                y=base,
                color=STEP,
            )
        )
    return out


GALLERY_NORTH = -10.8
GALLERY_SOUTH = -3.0
LOFT_SOUTH = -10.8
LOFT_NORTH = -18.0

LIFT = {"id": "np2-ws-lift-b", "x": 8.0, "z": -9.7}
RAFTER_X = (-16.5, -12.9, -9.3, -5.7)  # 2.0 m beams, 1.6 m gaps (Standard)
RAFTER_Z = -14.5
RAFTER_Y = 8.5
RAFTER_SPRING = (-20.0, -14.5)


def platforms() -> list[dict]:
    out: list[dict] = []
    # S1: the three counter pads (flat to the floor, so they can be walked onto), a toy spring
    # and a low shelf (optional).
    for letter, x in zip("abc", COUNTER_X, strict=True):
        out.append(_box(f"np2-ws-counter-{letter}", x, COUNTER_Z, 2.4, 0.2, 2.4, color=PAD))
    out.append(
        _box("np2-ws-spring-1", 5.0, 16.5, 1.6, 0.3, 1.6, color=SPRING, bounce={"height": 1.5})
    )
    out.append(_box("np2-ws-shelf", 9.0, 16.5, 2.4, 1.5, 2.4, color=WOOD))
    # S2: belt platforms shuttle over the toy pit (optional rides with bows on them).
    for index, x in enumerate((-9.0, -5.0, -1.0), start=1):
        out.append(
            _box(
                f"np2-ws-belt-plat-{index}",
                x,
                6.8,
                2.0,
                0.3,
                2.0,
                color=BLUE,
                motion={"path": [{"x": 0.0, "y": 0.0, "z": -7.6}], "speed": 1.1, "pauseSeconds": 1},
            )
        )
    # After the toys are sorted the crane drops a toy spring (an optional second way to the deck).
    out.append(
        _box(
            "np2-ws-spring-2",
            10.0,
            -1.2,
            1.6,
            0.3,
            1.6,
            color=SPRING,
            bounce={"height": 3.6},
            activation={
                "trigger": "SIGNAL",
                "source": f"world:{K['sorted']}",
                "hiddenUntilActive": True,
            },
        )
    )
    # The crane ramp to the gallery (required, walking).
    out += _ramp("np2-ws-ramp1", RAMP1["x0"], RAMP1["x1"], RAMP1["start_z"], 0.0)
    # S3: the gallery deck, the four press pads on it, the turntable, the lift (optional).
    for half, x in (("w", -11.0), ("e", 11.0)):
        out.append(
            _box(
                f"np2-ws-gallery-{half}",
                x,
                round((GALLERY_NORTH + GALLERY_SOUTH) / 2, 3),
                22.0,
                DECK_THICKNESS,
                round(GALLERY_SOUTH - GALLERY_NORTH, 3),
                y=GALLERY_TOP - DECK_THICKNESS,
                color=DECK,
            )
        )
    for letter, x in zip("abcd", PRESS_X, strict=True):
        out.append(
            _box(f"np2-ws-press-pad-{letter}", x, PRESS_Z, 2.2, 0.2, 2.2, y=GALLERY_TOP, color=PAD)
        )
    out.append(
        _box(
            "np2-ws-turntable",
            15.0,
            -7.0,
            3.6,
            0.2,
            3.6,
            y=GALLERY_TOP,
            color=GREEN,
            spin=30.0,  # a 12 s turn (Standard); the setting table's 16 s and 9 s are staged
        )
    )
    out.append(
        _box(
            LIFT["id"],
            LIFT["x"],
            LIFT["z"],
            2.0,
            0.2,
            2.0,
            y=GALLERY_TOP,
            color=BLUE,
            motion={
                "path": [{"x": 0.0, "y": LOFT_TOP - GALLERY_TOP, "z": 0.0}],
                "speed": 0.8,
                "pauseSeconds": 3,
            },
        )
    )
    # The loft ramp, on the gallery deck's west edge (required, walking).
    out += _ramp_east("np2-ws-ramp2", RAMP2["start_x"], RAMP2["z0"], RAMP2["z1"], GALLERY_TOP)
    out.append(
        _box(
            "np2-ws-loft-landing",
            round((LANDING["minX"] + LANDING["maxX"]) / 2, 3),
            round((LANDING["minZ"] + LANDING["maxZ"]) / 2, 3),
            LANDING["maxX"] - LANDING["minX"],
            LOFT_TOP - GALLERY_TOP,
            LANDING["maxZ"] - LANDING["minZ"],
            y=GALLERY_TOP,
            color=DECK,
        )
    )
    # S4: the loft deck, and the rafters route (optional).
    for half, x in (("w", -11.0), ("e", 11.0)):
        out.append(
            _box(
                f"np2-ws-loft-{half}",
                x,
                round((LOFT_NORTH + LOFT_SOUTH) / 2, 3),
                22.0,
                DECK_THICKNESS,
                round(LOFT_SOUTH - LOFT_NORTH, 3),
                y=LOFT_TOP - DECK_THICKNESS,
                color=DECK,
            )
        )
    out.append(
        _box(
            "np2-ws-rafter-spring",
            RAFTER_SPRING[0],
            RAFTER_SPRING[1],
            1.6,
            0.3,
            1.6,
            y=LOFT_TOP,
            color=SPRING,
            bounce={"height": 3.4},
        )
    )
    for index, x in enumerate(RAFTER_X, start=1):
        out.append(
            _box(f"np2-ws-rafter-{index}", x, RAFTER_Z, 2.0, 0.3, 2.0, y=RAFTER_Y, color=WOOD)
        )
    return out


# The walking route depends on these; every other platform is optional fun.
REQUIRED_PLATFORMS = {
    *(f"np2-ws-counter-{letter}" for letter in "abc"),
    *(f"np2-ws-ramp1-{n}" for n in range(1, STEP_COUNT + 1)),
    "np2-ws-gallery-w",
    "np2-ws-gallery-e",
    *(f"np2-ws-press-pad-{letter}" for letter in "abcd"),
    *(f"np2-ws-ramp2-{n}" for n in range(1, STEP_COUNT + 1)),
    "np2-ws-loft-landing",
    "np2-ws-loft-w",
    "np2-ws-loft-e",
}


# --- zones, hazard, recovery ---

ZONE_MESSAGES = {
    "doors": (
        "The Great Toy Workshop! Ride the belt, spring up to the shelf, and "
        "land on the right counter pad."
    ),
    "sorting": (
        "The Sorting Floor. Find the chute that fits the toy. Walk round the toy pit, "
        "or ride the belt platforms."
    ),
    "press": "The Pattern Press. Land on the pads in the order that finishes the pattern.",
    "loft": "The Assembly Loft. Press the buttons to build the toy in the right order.",
}


def zones() -> list[dict]:
    return [
        {
            "rect": _rect(f"np2-zone-{sid}", -22.0, 22.0, north, south),
            "enterMessage": ZONE_MESSAGES[sid],
        }
        for sid, _label, north, south in SECTIONS
    ]


RECOVERY_LEAD = "Boing! The toys caught you."


def platforming() -> dict:
    """The live part (`scene["platforming"]`): zones only; platforms are on the bridge."""
    return {"platforms": [], "pressurePlates": [], "zones": zones(), "recoveryLead": RECOVERY_LEAD}


def authored_course() -> dict:
    """Everything spatial in the live platforming shape, validated as a whole by
    `platforming.layout_problems` (`np2_toy_workshop_seed.course_problems`)."""
    return {
        "platforms": platforms(),
        "pressurePlates": [],
        "checkpoints": [
            {"id": cid, "label": label, "x": x, "z": z, "yaw": round(FACING_NORTH, 3)}
            for cid, label, x, z, _key in CHECKPOINTS
        ],
        "hazards": [{"id": "np2-toy-pit", "rect": _rect("np2-toy-pit:area", **_bounds(PIT))}],
        "zones": zones(),
        "recoveryLead": RECOVERY_LEAD,
    }


# The pit's recovery points: lips on the open floor. After a checkpoint past the pit, the only
# candidates are on its far (north) side, so a recovery never puts the child back before it.
# Clear of every belt platform's path (they run at x -10 to 0).
PIT_SOUTH_LIPS = ((-14.0, 7.4), (3.5, 7.4))
PIT_NORTH_LIPS = ((-14.0, -2.4), (3.5, -1.2))


def recovery_points() -> list[dict]:
    out = []

    def point(rid, cid, x, z, label):
        return {
            "id": rid,
            "afterCheckpointId": cid,
            "position": {"x": x, "y": 0.0, "z": z},
            "yaw": round(FACING_NORTH, 3),
            "label": label,
        }

    for cid, _label, _x, _z, _key in CHECKPOINTS:
        short = cid.removeprefix("np2-cp-")
        if cid == "np2-cp-doors":
            for i, (x, z) in enumerate(PIT_SOUTH_LIPS, start=1):
                out.append(point(f"np2-rp-pit-south-{i}", cid, x, z, "the edge of the toy pit"))
        for i, (x, z) in enumerate(PIT_NORTH_LIPS, start=1):
            out.append(point(f"np2-rp-pit-north-{short}-{i}", cid, x, z, "past the toy pit"))
    return out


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
    if "bounce" in p:
        spec["bounceHeight"] = p["bounce"]["height"]
    if "spin" in p:
        spec["spinDegreesPerSecond"] = p["spin"]
    return spec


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
        out["requiresSignalId"] = f"world:{key}"
    return out


def _box3(min_x, max_x, min_z, max_z, y0=0.0, y1=1.8) -> dict:
    return {"min": {"x": min_x, "y": y0, "z": min_z}, "max": {"x": max_x, "y": y1, "z": max_z}}


# The belts (CONVEYOR forces). A push, never a hazard: walking against it always wins. The
# acceleration (2.5 m/s squared) is tuned at the owner playtest; the setting table's 1.0, 1.4 and
# 1.8 m/s are staged to #183 (the engine cannot patch a force volume per setting yet).
BELTS = [
    ("np2-belt-intro", -14.0, -2.0, 14.2, 15.8, (1.0, 0.0, 0.0)),
    ("np2-belt-a", -21.0, -4.0, 7.2, 8.8, (1.0, 0.0, 0.0)),
    ("np2-belt-b", -21.0, -4.0, -2.0, -0.6, (-1.0, 0.0, 0.0)),
]
BELT_STRENGTH = 2.5


def forces() -> list[dict]:
    return [
        {
            "id": bid,
            "kind": "CONVEYOR",
            "box": _box3(x0, x1, z0, z1),
            "direction": {"x": d[0], "y": d[1], "z": d[2]},
            "strength": BELT_STRENGTH,
            "maxAcceleration": BELT_STRENGTH,
            "rampInSeconds": 0.5,
            "affectsGrounded": True,
            "neverPushIntoHazard": True,
            "runOut": 1.5,
            "priority": 0,
        }
        for bid, x0, x1, z0, z1, d in BELTS
    ]


def jump_challenges() -> list[dict]:
    """Each jump with its walking route. Both emit the same claim and earn nothing."""
    by_id = {p["id"]: p for p in platforms()}
    cps = {cid: (x, z) for cid, _label, x, z, _key in CHECKPOINTS}
    at = lambda cid: _square(*cps[cid])  # noqa: E731
    return [
        {
            "challengeId": "np2-gallery-climb",
            "optional": False,
            "routes": [
                {
                    "routeId": "np2-gallery-spring",
                    "kind": "JUMP",
                    "start": at("np2-cp-crane"),
                    "goal": _square(10.0, -4.5, 1.5),
                },
                {
                    "routeId": "np2-gallery-ramp",
                    "kind": "ACCESSIBLE",
                    "start": at("np2-cp-crane"),
                    "goal": _top_area(by_id[f"np2-ws-ramp1-{STEP_COUNT}"]),
                },
            ],
        },
        {
            "challengeId": "np2-rafters",
            "optional": True,
            "routes": [
                {
                    "routeId": "np2-rafters-spring",
                    "kind": "JUMP",
                    "start": at("np2-cp-press"),
                    "goal": _top_area(by_id["np2-ws-rafter-1"]),
                },
            ],
        },
    ]


def pit_hazard() -> dict:
    return {
        "id": "np2-toy-pit",
        "kind": "PIT",
        "rect": {k: v for k, v in PIT.items()},
        "checkpointId": "np2-cp-past-pit",
        "messageKey": "np2.toypit",
    }


def targets() -> list[dict]:
    """ER-01 targets, by LANDING only. Each has its own alias: none is reused across puzzles."""
    out = [
        {"entityId": COUNTER_IDS[letter], "platformId": f"np2-ws-counter-{letter}", "via": ["LAND"]}
        for letter in "abc"
    ]
    out += [
        {"entityId": PRESS_IDS[letter], "platformId": f"np2-ws-press-pad-{letter}", "via": ["LAND"]}
        for letter in "abcd"
    ]
    return out


def engine_bridge() -> dict:
    goal = {"id": "np2-goal-chest", "courseId": COURSE_ID, "rect": _square(*CHEST_SPOT, 1.5)}
    return {
        "allowEnginePlatforms": True,
        "capabilities": [
            {
                "id": "environment.volumes",
                "config": {
                    "surfaces": [],
                    "forces": forces(),
                    "waters": [],
                    "ladders": [],
                    "hazardRects": [dict(PIT)],
                },
            },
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
                    "hazards": [pit_hazard()],
                    "recovery": "NEAREST_POINT",
                    "recoveryPoints": recovery_points(),
                },
            },
            {"id": "gameplay.jumpChallenges", "config": {"challenges": jump_challenges()}},
            {
                "id": "gameplay.platforms",
                "config": {"platforms": [_engine_platform(p) for p in platforms()]},
            },
            {"id": "gameplay.targets", "config": {"targets": targets()}},
        ],
    }


def answer_marks() -> dict:
    """`scene["answerMarks"]`: each answer entity's own mark, which shows its label and glow."""
    out = {COUNTER_IDS[k]: [COUNTER_MARKS[k]] for k in "abc"}
    out |= {CHUTE_IDS[k]: [CHUTE_MARKS[k]] for k in "abc"}
    out |= {PRESS_IDS[k]: [PRESS_MARKS[k]] for k in "abcd"}
    out |= {BUTTON_IDS[k]: [BLOCK_MARKS[k]] for k in "abcd"}
    return out


# --- the settings table (slice section 9): ER-06 data on `main` ---


def platforming_by_setting() -> dict:
    """`scene["platformingBySetting"]` (`PlatformingSettingVariant`). Only what the engine can
    patch is here: the landing dwell, coyote time and jump buffer, the moving platforms' speed
    (Standard 1.1 m/s: scale 0.727 gives 0.8, 1.27 gives 1.4), and the pit, which Relaxed removes
    (nothing harmful runs in Relaxed). Belt speed, turntable period and rafter gap widths cannot be
    patched per setting yet and are staged to #183. Until the host wires the setting (#183), every
    child plays Standard. No entry touches learning content or grading."""
    return {
        "RELAXED": {
            "commitDwellSeconds": 0.8,
            "jump": {"coyoteTimeMs": 180, "jumpBufferMs": 200},
            "platformSpeedScale": 0.727,
            "hazards": {"np2-toy-pit": {"enabled": False}},
        },
        "STANDARD": {
            "commitDwellSeconds": 0.5,
            "jump": {"coyoteTimeMs": 120, "jumpBufferMs": 150},
        },
        "CHALLENGE": {
            "commitDwellSeconds": 0.4,
            "jump": {"coyoteTimeMs": 100, "jumpBufferMs": 120},
            "platformSpeedScale": 1.273,
        },
    }


# --- what the child sees (layout planes, stand-ins) ---


def _plane(plane_id: str, color: int, area: dict, y: float) -> dict:
    return {"kind": "FLAT_PLANE", "id": plane_id, "color": color, "area": area, "y": y}


def layout() -> dict:
    """`scene["layout"]`: the belts and the pit drawn (decoration; the engine does the work)."""
    scenery = [
        _plane(f"{bid}-plane", BELT, _rect(f"{bid}:area", x0, x1, z0, z1), 0.03)
        for bid, x0, x1, z0, z1, _d in BELTS
    ]
    scenery.append(
        _plane("np2-toy-pit-plane", RED, _rect("np2-toy-pit:plane", **_bounds(PIT)), 0.035)
    )
    return {
        "scenery": scenery,
        "colliders": [],
        "zones": [],
        "ambient": [],
        "lights": [],
        "procedural": [],
        "ambience": {"water": [], "fireflies": []},
    }


# asset id -> (runtime kind, category, display name, reuses). Django-created ContentAsset rows with
# no version: the game draws a stand-in until LAI 07 publishes a model. `reuses` names the shipped
# `north-pole-*` model the asset requirements doc points at (swapped in, no layout change).
ASSET_DEFS = {
    "np2-juno": ("character", "npc", "Juno Sparkwright", None),
    "np2-kip": ("character", "creature", "Kip the snowpuff", None),
    "np2-captain-vega": ("character", "npc", "Captain Marisol Vega", None),
    "np2-gift-bow": ("collectible", "collectible", "Gift bow", None),
    "np2-toy-token": ("collectible", "collectible", "Toy Token", None),
    "np2-counter-pad": ("prop", "prop", "Counter pad", None),
    "np2-pad-mark": ("prop", "prop", "Answer mark", None),
    "np2-chute": ("prop", "prop", "Toy chute and bin", None),
    "np2-press-button": ("prop", "prop", "Press button", None),
    "np2-part-block": ("prop", "prop", "Overhead part block", "north-pole-toy-blocks"),
    "np2-wall": ("prop", "prop", "Workshop wall or shutter", None),
    "np2-belt-mark": ("prop", "prop", "Belt and press fittings", None),
    "np2-iced-crate": ("prop", "prop", "Iced crate", None),
    "np2-toy-shelf": ("prop", "prop", "Toy shelf", None),
    "np2-toy-drum": ("prop", "prop", "Toy drum", None),
    "np2-toy-train": ("prop", "prop", "Toy train", "north-pole-toy-train"),
    "np2-toy-bear": ("prop", "prop", "Toy bear", None),
    "np2-toy-ball": ("prop", "prop", "Toy ball", None),
}

# Shipped models the course reuses as they are (ContentAsset rows written by the shipped North Pole
# seed's own defaults, so either seed may run first).
REUSED_NORTH_POLE_ASSETS = (
    "north-pole-toy-train",
    "north-pole-toy-blocks",
    "north-pole-present",
    "north-pole-workshop-machine",
    "north-pole-lantern",
)

STAND_IN_FOR = {
    "np2-juno": ("FIGURE", 0xD9534F),
    "np2-kip": ("ANIMAL", 0xF4F1EA),
    "np2-captain-vega": ("FIGURE", 0x3E78B2),
    "np2-gift-bow": ("GIFT", 0xE0533D),
    "np2-toy-token": ("STAR", 0xF2C94C),
    "np2-counter-pad": ("MARKER", 0xF2C94C),
    "np2-pad-mark": ("BOX", 0xFFF3C4),
    "np2-chute": ("PIPE", 0x8E6BBF),
    "np2-press-button": ("SWITCH", 0xE0533D),
    "np2-part-block": ("BOX", 0x4F9D69),
    "np2-wall": ("BOX", 0x8A6D4B),
    "np2-belt-mark": ("GEAR", 0x6B7280),
    "np2-iced-crate": ("BOX", 0xBFE3F2),
    "np2-toy-shelf": ("BOX", 0xB07A4A),
    "np2-toy-drum": ("PEDESTAL", 0xE0533D),
    "np2-toy-train": ("BOX", 0x3E78B2),
    "np2-toy-bear": ("ANIMAL", 0x8B5A2B),
    "np2-toy-ball": ("STONE", 0xF2C94C),
    "north-pole-toy-train": ("BOX", 0xC0392B),
    "north-pole-toy-blocks": ("BOX", 0x4F9D69),
    "north-pole-present": ("GIFT", 0xC0392B),
    "north-pole-workshop-machine": ("GEAR", 0x6B7280),
    "north-pole-lantern": ("LANTERN", 0xF2C94C),
}


def effects() -> dict:
    stand_ins = []
    for p in placements():
        if p["asset"] not in STAND_IN_FOR:
            continue
        shape, color = STAND_IN_FOR[p["asset"]]
        entry = {"entityId": p["entity_id"], "shape": shape, "color": color}
        # A gate or shutter is drawn until the learning key opens it.
        if p["entity_id"] in GATE_DRAWN:
            entry["hiddenWhenChangeKey"] = GATE_DRAWN[p["entity_id"]]
        stand_ins.append(entry)
    return {
        "openings": [{"colliderId": gid, "whenChangeKey": key} for gid, *_r, key in GATES],
        "standIns": stand_ins,
    }


# --- placements ---

GATE_DRAWN = {f"{gid}-model": key for gid, *_r, key in GATES}

BOW_SPOTS = [
    # S1: the belt line (3) and the low shelf (3).
    (-12.0, 15.0, 0.9),
    (-8.0, 15.0, 0.9),
    (-4.0, 15.0, 0.9),
    (8.2, 16.2, 1.9),
    (9.0, 17.0, 1.9),
    (9.8, 16.2, 1.9),
    # S2: over the toy pit, reached on the belt platforms (4).
    (-9.0, 4.4, 0.7),
    (-5.0, 3.2, 0.7),
    (-1.0, 2.0, 0.7),
    (-6.5, 0.8, 0.7),
    # The Toy Vault under the gallery deck (4; the secret).
    (-19.5, -5.2, 0.6),
    (-16.0, -5.2, 0.6),
    (-19.5, -8.4, 0.6),
    (-16.0, -8.4, 0.6),
    # The rafters (6).
    (-16.5, RAFTER_Z, RAFTER_Y + 0.9),
    (-12.9, RAFTER_Z, RAFTER_Y + 0.9),
    (-9.3, RAFTER_Z, RAFTER_Y + 0.9),
    (-5.7, RAFTER_Z, RAFTER_Y + 0.9),
    (-14.7, RAFTER_Z + 0.9, RAFTER_Y + 0.9),
    (-7.5, RAFTER_Z - 0.9, RAFTER_Y + 0.9),
]
TOKEN_SPOT = (-17.5, -6.8, 0.6)

# The toy shelf the Sprouts counter asks about (and the Pathfinders add up): four groups that differ
# in shape and colour, spaced so each toy can be counted, along the wall behind the counter pads.
# (kind, count, x of the first toy); toys 0.8 m apart; the groups are 2.2 m apart.
DISPLAY_GROUPS = (("drum", 2, 6.0), ("train", 3, 9.0), ("bear", 4, 12.8), ("ball", 5, 17.4))
DISPLAY_SPACING = 0.8
DISPLAY_Z = 10.75
DISPLAY_SHELF = {"minX": 5.6, "maxX": 21.2, "height": 0.8, "depth": 0.5}
DISPLAY_TOY_SIZE = 0.6


def display_toys() -> list[tuple[str, str, float]]:
    """(entity id, kind, x) of every toy on the shelf."""
    return [
        (f"np2-ws-shelf-{kind}-{n}", kind, round(start + DISPLAY_SPACING * (n - 1), 3))
        for kind, count, start in DISPLAY_GROUPS
        for n in range(1, count + 1)
    ]


IDLE_NPCS = {
    # entity id -> (NPC id, asset, label, x, z, elevation, rotation)
    "np2-ws-juno": ("np2-juno", "np2-juno", "Juno", -19.0, 15.5, 0.0, 1.2),
    "np2-ws-kip": ("np2-kip", "np2-kip", "Kip", 1.5, 17.0, 0.0, 3.5),
    "np2-ws-vega": ("np2-captain-vega", "np2-captain-vega", "Captain Vega", 20.0, -16.0, 6.0, 0.4),
}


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
    # L1: a counter marker south of each counter pad, and a mark flat on the pad.
    for letter, x in zip("abc", COUNTER_X, strict=True):
        out.append(
            _obj(
                COUNTER_IDS[letter],
                "np2-counter-pad",
                f"Pad {letter.upper()}",
                x,
                COUNTER_Z + 1.9,
                (0.5, 0.9, 0.5),
            )
        )
        out.append(
            _obj(
                COUNTER_MARKS[letter],
                "np2-pad-mark",
                f"Pad {letter.upper()}",
                x,
                COUNTER_Z,
                (1.8, 0.02, 1.8),
                0.2,
                kind="SCENERY",
            )
        )
    # L2: three chutes with a sign above each.
    for letter, x in zip("abc", CHUTE_X, strict=True):
        out.append(
            _obj(
                CHUTE_IDS[letter],
                "np2-chute",
                f"Chute {letter.upper()}",
                x,
                CHUTE_Z,
                (1.4, 1.0, 1.2),
            )
        )
        out.append(
            _obj(
                CHUTE_MARKS[letter],
                "np2-pad-mark",
                f"Chute {letter.upper()}",
                x,
                CHUTE_Z - 0.9,
                (1.2, 0.9, 0.05),
                1.4,
                kind="SCENERY",
            )
        )
    out.append(
        _obj(
            "np2-ws-sort-toy",
            "north-pole-toy-train",
            "",
            -2.0,
            8.0,
            (1.6, 0.8, 0.7),
            kind="SCENERY",
        )
    )
    # L3: the press pads' markers on the gallery deck (north edge), and a mark on each pad.
    for letter, x in zip("abcd", PRESS_X, strict=True):
        out.append(
            _obj(
                PRESS_IDS[letter],
                "np2-counter-pad",
                f"Pad {letter.upper()}",
                x,
                PRESS_Z + 1.9,
                (0.5, 0.9, 0.5),
                GALLERY_TOP,
            )
        )
        out.append(
            _obj(
                PRESS_MARKS[letter],
                "np2-pad-mark",
                f"Pad {letter.upper()}",
                x,
                PRESS_Z,
                (1.8, 0.02, 1.8),
                GALLERY_TOP + 0.2,
                kind="SCENERY",
            )
        )
    out.append(
        _obj(
            "np2-ws-press-display",
            "north-pole-workshop-machine",
            "",
            0.0,
            -10.2,
            (5.0, 1.8, 0.5),
            GALLERY_TOP,
            kind="SCENERY",
        )
    )
    # L4: a press button on the loft deck under each part block, and the block above it.
    for letter, x in zip("abcd", BUTTON_X, strict=True):
        out.append(
            _obj(
                BUTTON_IDS[letter],
                "np2-press-button",
                f"Button {letter.upper()}",
                x,
                BUTTON_Z,
                (0.6, 0.5, 0.6),
                LOFT_TOP,
            )
        )
        out.append(
            _obj(
                BLOCK_MARKS[letter],
                "np2-part-block",
                f"Part {letter.upper()}",
                x,
                BUTTON_Z,
                (1.2, 1.2, 1.2),
                LOFT_TOP + 2.4,
                kind="SCENERY",
            )
        )
    out.append(
        _obj(
            "np2-ws-train",
            "north-pole-toy-train",
            "",
            -2.0,
            -16.4,
            (2.4, 1.0, 0.8),
            LOFT_TOP,
            kind="SCENERY",
        )
    )
    # The characters (stand-in figures; their lines are authored in the export).
    for entity, (npc_id, asset, label, x, z, elevation, rotation) in IDLE_NPCS.items():
        out.append(
            _obj(
                entity,
                asset,
                label,
                x,
                z,
                (0.8, 1.4, 0.8),
                elevation,
                kind="NPC",
                rotation_y=rotation,
                npc_id=npc_id,
            )
        )
    # Gift bows (20 DOUBLOON pickups) and the Toy Token.
    for n, (x, z, y) in enumerate(BOW_SPOTS, start=1):
        out.append(
            _obj(
                bow_entity(n),
                "np2-gift-bow",
                "Gift bow",
                x,
                z,
                (0.5, 0.4, 0.5),
                y,
                kind="COLLECTIBLE",
                pickup_change_key=bow_key(n),
                pickup_category="DOUBLOON",
            )
        )
    out.append(
        _obj(
            "np2-ws-token",
            "np2-toy-token",
            "Toy Token",
            TOKEN_SPOT[0],
            TOKEN_SPOT[1],
            (0.6, 0.6, 0.6),
            TOKEN_SPOT[2],
            kind="COLLECTIBLE",
            pickup_change_key=K["token"],
            pickup_rule_id="np2-rule-ws-token",
        )
    )
    # The toy shelf in front of the shutter, seen from the counter pads: groups to count.
    out.append(
        _obj(
            "np2-ws-toy-shelf",
            "np2-toy-shelf",
            "Toy shelf",
            round((DISPLAY_SHELF["minX"] + DISPLAY_SHELF["maxX"]) / 2, 3),
            DISPLAY_Z,
            (
                round(DISPLAY_SHELF["maxX"] - DISPLAY_SHELF["minX"], 3),
                DISPLAY_SHELF["height"],
                DISPLAY_SHELF["depth"],
            ),
            kind="SCENERY",
        )
    )
    for entity, kind, x in display_toys():
        out.append(
            _obj(
                entity,
                f"np2-toy-{kind}",
                f"Toy {kind}",
                x,
                DISPLAY_Z,
                (DISPLAY_TOY_SIZE,) * 3,
                DISPLAY_SHELF["height"],
                kind="SCENERY",
            )
        )
    # Dressing: iced crates (plain decor until #185), a lantern, the machine and rails.
    for index, (x, z) in enumerate(((0.0, 14.6), (1.8, 14.0), (3.2, 15.2), (0.8, 16.0)), start=1):
        out.append(
            _obj(
                f"np2-ws-crate-{index}",
                "np2-iced-crate",
                "",
                x,
                z,
                (1.0, 1.0, 1.0),
                kind="SCENERY",
            )
        )
    out.append(
        _obj(
            "np2-ws-lantern",
            "north-pole-lantern",
            "",
            -20.5,
            12.5,
            (0.4, 2.2, 0.4),
            kind="SCENERY",
        )
    )
    out.append(
        _obj(
            "np2-ws-machine",
            "north-pole-workshop-machine",
            "",
            -12.0,
            -16.8,
            (3.0, 2.5, 2.0),
            LOFT_TOP,
            kind="SCENERY",
        )
    )
    out.append(
        _obj(
            "np2-ws-present", "north-pole-present", "", 12.0, 17.0, (0.6, 0.6, 0.6), kind="SCENERY"
        )
    )
    # Every collider is drawn (a plain collider is an invisible wall): gates and shutter hide when
    # their key opens them, rails always stay.
    for gid, x0, x1, z0, z1, _key in GATES:
        height = 3.0
        out.append(
            _obj(
                f"{gid}-model",
                "np2-wall",
                "",
                round((x0 + x1) / 2, 3),
                round((z0 + z1) / 2, 3),
                (round(x1 - x0, 3), height, round(z1 - z0, 3)),
                GALLERY_TOP if gid == GATE3[0] else 0.0,
                kind="SCENERY",
            )
        )
    for rid, x0, x1, z0, z1 in RAILS:
        base = GALLERY_TOP if rid.startswith("np2-ws-rail-2") else 0.0
        out.append(
            _obj(
                f"{rid}-model",
                "np2-wall",
                "",
                round((x0 + x1) / 2, 3),
                round((z0 + z1) / 2, 3),
                (round(x1 - x0, 3), 1.1, round(z1 - z0, 3)),
                base,
                kind="SCENERY",
            )
        )
    # Everything the child sees has words to read aloud (a drawn prop with no label is refused).
    for p in out:
        if not p["label"]:
            p["label"] = DEFAULT_LABELS.get(p["entity_id"]) or DEFAULT_LABELS[p["asset"]]
    return out


DEFAULT_LABELS = {
    "np2-ws-shutter-model": "Workshop shutter",
    "np2-ws-gate-crane-model": "Crane gate",
    "np2-ws-gate-loft-model": "Loft gate",
    "np2-iced-crate": "Iced crate",
    "np2-toy-shelf": "Toy shelf",
    "np2-toy-drum": "Toy drum",
    "np2-toy-train": "Toy train",
    "np2-toy-bear": "Toy bear",
    "np2-toy-ball": "Toy ball",
    "np2-wall": "Rail",
    "north-pole-toy-train": "Toy train",
    "north-pole-toy-blocks": "Toy blocks",
    "north-pole-present": "Present",
    "north-pole-workshop-machine": "Workshop machine",
    "north-pole-lantern": "Lantern",
}


CHEST = {
    "entity_id": "np2-ws-chest",
    "label": "The workshop chest",
    "x": CHEST_SPOT[0],
    "z": CHEST_SPOT[1],
    "elevation": CHEST_ELEVATION,
    "clue": "The chest opens by itself when the toy is built in the right order.",
}


def scene() -> dict:
    """The whole `WorldRegion.scene` the seed writes."""
    return {
        "np2ToyWorkshopVersion": LAYOUT_VERSION,
        "bounds": dict(BOUNDS),
        "environment": {"backgroundColor": 0xF3D9B1},
        "groundAssetId": "ground-tile-stone",
        "copy": {
            "loading": "Walking into the Great Toy Workshop.",
            "instructions": "Get the workshop humming: count, sort, press and build.",
            "altNavLabel": "Go back to the North Pole",
        },
        "colliders": colliders(),
        "layout": layout(),
        "effects": effects(),
        "platforming": platforming(),
        "platformingBySetting": platforming_by_setting(),
        "engineBridge": engine_bridge(),
        "answerMarks": answer_marks(),
    }
