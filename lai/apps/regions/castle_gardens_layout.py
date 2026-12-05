"""The Enchanted Gardens: Storykeeper Castle 2.0's first wing and vertical slice (SC-R13-01, -02).

Design: `docs/STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md` ("The Garden of Scattered Letters"). Its own
Place and 3D Area (decision CD-2, the Crocodile Creek pattern and the ADR-073 precedent), so the
shipped castle (a bundled TypeScript manifest), its rooms, the Great Storybook and every child's
castle progress are untouched.

Seed-owned layout (ADR-033, LAI-0805), versioned by `GARDENS_VERSION` like the creek:
`castle_gardens_seed.upgrade_castle_gardens` rewrites only the spatial keys.

Increment 1 uses engine items merged on `main` only. Every platform runs on the engine bridge
(`gameplay.*`). The required route is walking and stairs: no jump and no ride is ever needed (rule
K1, the jumping standard rule 3). Hops, the spring flowers and the letter bridge are optional fun.

Learning is played with the feet:

- L1 Flower Gate: standing on a flower plate chooses it (ER-01 `LAND`, a 0.5 s Standard dwell).
- L2 Letter Leap: landing on the lily stones in order spells the word (ER-01 `LAND`).
- L3 Word Blocks: a head bump under a floating word block (ER-01 `BUMP`). The targets are declared
  now; the region-play puzzle layer answers a bump once the creek's bump wiring (PRs #164, #166)
  is merged. Until then the lectern beside each block answers with the action button.
- L4 The Missing Page: standing on the page plates in story order (ER-01 `LAND`).

Each plate, stone and block is an engine target whose `entityId` is its post (the answer alias,
the creek's #128 pattern), so a landing and the post's action button make the same choice. A flat
mark on each target (`answerMarks`) shows the post's label: the letter, word or picture name.

Not here yet, each waiting on a dependency (implementation plan, section 8):

- Lost Letters (ER-07 pickups on the bridge, PR #184): spots are data only (`LETTER_SPOTS`).
- The ink barrels and the hedge tunnel (ER-02 breakables on the bridge, PR #185): data only
  (`SECRET`). The hidden bandstand, the bonus page and the Inkling's note come with them.
- The Dandelion Puff (ER-04 ability override on the bridge, PR #167).
- The garden door in the castle's East Corridor (CR-5: `gameplay.portals` plus the creek's
  trail-portal handling). Until then the garden is entered from its Place page.

Coordinates: metres; north is -z. The child starts at the garden door in the south (z +29) and
walks north towards the castle wall.
"""

from __future__ import annotations

import math

REGION_ID = "castle-enchanted-gardens"
PLACE_SLUG = "castle-enchanted-gardens"
GARDENS_VERSION = 1
COURSE_ID = "castle-enchanted-gardens"
FACING_NORTH = math.pi  # forward is (sin yaw, cos yaw): the course runs toward -z
# The 3D castle a child returns to (GE-077: 3D exits stay in 3D).
CASTLE_REGION_ID = "storykeeper-castle"

BOUNDS = {"halfExtentX": 18, "halfExtentZ": 32, "wallThickness": 1}

# World change keys at `castle-enchanted-gardens` (kept equal to `castleGardensContent.ts`).
K = {
    "gate": "GARDEN_GATE_OPENED",
    "bridge": "GARDEN_BRIDGE_RAISED",
    "bloom": "GARDEN_TERRACE_BLOOMED",
    # The Missing Page solved: the page flies home. Also the slice's completion record.
    "page": "GARDEN_PAGE_RESTORED",
}

HEDGE = 0x4F7F3A
STONE = 0xB9B2A3
PETAL = 0xF2A7C3
BOUNCE = 0xF7D154
TERRACE = 0x7FA65A
BLOCK = 0xE9D8A6
WATER = 0x5AA6C8
PATH = 0xC9B28A
MOONWELL = 0x8FB8E8

# --- sections ---------------------------------------------------------------------------------

# (zone id, label, north z, south z)
SECTIONS = [
    ("gate", "the Garden Gate", 18.0, 32.0),
    ("pond", "the Letter Leap Pond", 0.6, 18.0),
    ("terraces", "the Topiary Terraces", -24.4, 0.6),
    ("bandstand", "the Moonwell Bandstand", -32.0, -24.4),
]

POND = {"minX": -18.0, "maxX": 5.0, "minZ": 4.4, "maxZ": 13.5}
WALKWAY_X = 7.5  # the dry east walkway round the pond: the accessible route
MOONWELL_SPOT = (0.0, -30.0)

# Checkpoints: (id, label, x, z, key that opens it for resume; None for the spawn).
CHECKPOINTS = [
    ("gd-cp-door", "the garden door", 0.0, 29.0, None),
    ("gd-cp-bank", "the pond bank", 0.0, 15.5, K["gate"]),
    ("gd-cp-terraces", "the foot of the terraces", 0.0, -0.4, K["bridge"]),
    ("gd-cp-bandstand", "the bandstand steps", 0.0, -25.2, K["bloom"]),
]
CHECKPOINT_REACH = 1.2  # half side of the square that counts as reaching a checkpoint

# Gates: (collider id, min x, max x, min z, max z, key that opens it). A gate is a hedge the
# answer opens; nothing else is ever needed to pass it.
GATES = [
    ("gd-gate-flower", -18.0, 18.0, 17.0, 18.0, K["gate"]),
    ("gd-gate-hedge-arch", -18.0, 18.0, -0.2, 0.6, K["bridge"]),
    ("gd-gate-bandstand", -18.0, 18.0, -17.2, -16.8, K["bloom"]),
]

# Low hedge rows on the gate path: (id, min x, max x, min z, max z, height). The east end is open,
# so a child can always walk round.
HEDGE_ROWS = [
    ("gd-hedge-row-1", -9.0, -1.0, 25.6, 26.2, 0.35),
    ("gd-hedge-row-2", -9.0, -1.0, 23.4, 24.0, 0.35),
]

# Solid topiaries round the edges: (entity id, x, z).
TOPIARIES = [
    ("gd-topiary-1", -13.0, 28.0),
    ("gd-topiary-2", 13.0, 28.0),
    ("gd-topiary-3", -14.0, 20.0),
    ("gd-topiary-4", 14.0, 20.0),
    ("gd-topiary-5", -12.0, -6.0),
    ("gd-topiary-6", 12.0, -12.0),
    ("gd-topiary-7", -12.0, -28.0),
    ("gd-topiary-8", 12.0, -28.0),
]
TOPIARY_HALF = 0.5

# Decoration only (no collider): flower beds that bloom as the garden remembers its words.
FLOWER_BEDS = [(-6.0, 30.0), (6.0, 30.0), (12.0, 16.0), (-10.0, -2.0), (9.0, -22.0), (-9.0, -22.0)]

# Data only until the pickup bridge lands (PR #184): where the 20 Lost Letters go (slice §8).
# (x, z, y); five are in the hidden bandstand behind the hedge tunnel.
LETTER_SPOTS = [
    # G1: along the path (3), over the hedge rows (2).
    (2.0, 27.0, 0.3),
    (2.0, 24.8, 0.3),
    (2.0, 22.6, 0.3),
    (-5.0, 25.9, 0.9),
    (-5.0, 23.7, 0.9),
    # G2: round the pond (2) and over the practice stones (3).
    (WALKWAY_X, 14.5, 0.3),
    (WALKWAY_X, 2.0, 0.3),
    (-8.0, 12.4, 0.9),
    (-8.0, 10.0, 0.9),
    (-8.0, 7.6, 0.9),
    # G3: the high arc over tier 2 (the Dandelion Puff, ER-04) and the spring flower.
    (-4.0, -10.3, 3.0),
    (-2.0, -10.3, 3.4),
    (0.0, -10.3, 3.6),
    (-8.0, -9.0, 2.6),
    (5.0, -15.7, 2.6),
    # The hidden bandstand (the secret).
    (-15.0, -10.0, 0.3),
    (-15.0, -12.0, 0.3),
    (-15.0, -14.0, 0.3),
    (-16.0, -16.0, 0.3),
    (-14.0, -16.0, 0.3),
]

# Data only until breakables run on the bridge (PR #185): the ink barrels that hide the hedge
# tunnel, the tunnel, and the hidden bandstand with the bonus page and the Inkling's note.
SECRET = {
    "barrels": [("gd-ink-barrel-1", -8.0, -4.0), ("gd-ink-barrel-2", -8.0, -5.2)],
    "tunnel": {"minX": -14.0, "maxX": -8.5, "minZ": -5.5, "maxZ": -3.7},
    "hiddenBandstand": {"minX": -17.0, "maxX": -13.0, "minZ": -17.0, "maxZ": -9.0},
    "bonusPage": (-15.0, -15.0),
    "inklingNote": (-16.0, -11.0),
}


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


# --- colliders ---------------------------------------------------------------------------------


def colliders() -> list[dict]:
    out = [_rect(gid, x0, x1, z0, z1) for gid, x0, x1, z0, z1, _key in GATES]
    out += [
        _rect(cid, x0, x1, z0, z1, minY=0.0, maxY=height, jumpable=True)
        for cid, x0, x1, z0, z1, height in HEDGE_ROWS
    ]
    out += [
        _rect(f"col-{tid}", x - TOPIARY_HALF, x + TOPIARY_HALF, z - TOPIARY_HALF, z + TOPIARY_HALF)
        for tid, x, z in TOPIARIES
    ]
    return out


# --- platforms (authored once, run on the engine bridge) -----------------------------------------

PLATE_TOP = 0.15
FLOWER_X = (-3.0, 0.0, 3.0)
FLOWER_Z = 21.0
FLOWER_POST_Z = 22.6

STONE_Z = (12.4, 10.2, 8.0, 5.8)  # 1.0 m gaps (Standard); tops 1.2 x 1.2 m
STONE_X = (-1.2, 0.6, -1.2, 0.6)
STONE_LETTERS = "abcd"  # four stones: Explorers spell four letters, the others use three
STONE_TOP = 0.3
# Two practice stones (just hops, the slice's "stay on a stone and it lights up" lesson) and two
# decoy stones west of the line: other ways across, never an answer (LAI 06: in an ORDER_SEQUENCE
# a distractor is a decoy platform, never an item).
HOP_STONES = (("gd-stone-hop-1", -8.0, 12.4), ("gd-stone-hop-2", -8.0, 10.0))
DECOY_STONES = (("gd-stone-decoy-1", -3.2, 11.3), ("gd-stone-decoy-2", -3.2, 6.9))

STEP_RISE = 0.25
STEP_TREAD = 0.8
STEPS_PER_FLIGHT = 3
STAIR_WIDTH = 3.0
TERRACE_WIDTH = 12.0
# (flight start z, tier id, tier north z): each flight climbs 0.75 m north to its tier.
TERRACE_START_Z = -1.0
TIER_DEPTH = 3.0
TIERS = ("gd-tier-1", "gd-tier-2", "gd-tier-3")
WORD_BLOCK_X = (-3.0, 0.0, 3.0)
WORD_BLOCK_CLEARANCE = 1.9  # from the tier-3 top to the block's underside: a hop's head bump


def _tier_geometry() -> list[tuple[str, float, float, float]]:
    """(tier id, south z, north z, top) for each terrace, and the flights between them."""
    out = []
    z = TERRACE_START_Z
    for index, tier_id in enumerate(TIERS, start=1):
        z -= STEPS_PER_FLIGHT * STEP_TREAD
        top = index * STEPS_PER_FLIGHT * STEP_RISE
        out.append((tier_id, round(z, 3), round(z - TIER_DEPTH, 3), top))
        z -= TIER_DEPTH
    return out


TIER_GEOMETRY = _tier_geometry()
TIER3_TOP = TIER_GEOMETRY[-1][3]  # 2.25 m
TIER3_SOUTH_Z, TIER3_NORTH_Z = TIER_GEOMETRY[-1][1], TIER_GEOMETRY[-1][2]
WORD_BLOCK_Z = round((TIER3_SOUTH_Z + TIER3_NORTH_Z) / 2 + 0.4, 3)
WORD_LECTERN_Z = round(TIER3_SOUTH_Z - 0.4, 3)
DOWN_STEPS = round(TIER3_TOP / STEP_RISE)  # 9 steps back down to the bandstand lawn
DOWN_START_Z = TIER3_NORTH_Z  # down from the north edge of tier 3, past the bandstand hedge

PAGE_X = (-4.5, -1.5, 1.5, 4.5)
PAGE_Z = -27.6
PAGE_POST_Z = -26.0


def _stairs(prefix: str, start_z: float, count: int, base: float, rising: bool) -> list[dict]:
    """`count` 0.25 m steps going north from `start_z`, from `base`; `rising` climbs, else
    descends to `base`."""
    out = []
    for index in range(count):
        step = index + 1 if rising else count - index
        top = base + step * STEP_RISE
        centre = start_z - STEP_TREAD * (index + 0.5)
        out.append(
            _box(
                f"{prefix}-{index + 1}",
                0.0,
                round(centre, 3),
                STAIR_WIDTH,
                round(top, 3),
                STEP_TREAD,
                color=STONE,
            )
        )
    return out


def platforms() -> list[dict]:
    out: list[dict] = []
    # G1: a spring flower up to a little flower ledge (optional warm-up).
    out.append(_box("gd-spring-1", 6.0, 25.0, 1.6, 0.3, 1.6, color=BOUNCE, bounce={"height": 2.0}))
    out.append(_box("gd-ledge-1", 9.0, 25.0, 2.4, 1.5, 2.4, color=HEDGE))
    # L1: the three flower plates in front of the vine-locked gate.
    for letter, x in zip("abc", FLOWER_X, strict=True):
        out.append(_box(f"gd-flower-plate-{letter}", x, FLOWER_Z, 1.4, PLATE_TOP, 1.4, color=PETAL))
    # G2: practice stones, the letter stones and two decoys across the pond (optional jump route;
    # the walkway is the walk).
    for pid, x, z in HOP_STONES:
        out.append(_box(pid, x, z, 1.2, STONE_TOP, 1.2, color=STONE))
    for letter, x, z in zip(STONE_LETTERS, STONE_X, STONE_Z, strict=True):
        out.append(_box(f"gd-stone-{letter}", x, z, 1.2, STONE_TOP, 1.2, color=STONE))
    for pid, x, z in DECOY_STONES:
        out.append(_box(pid, x, z, 1.2, STONE_TOP, 1.2, color=STONE))
    # The bridge of letters: rises across the pond once the word is spelled (optional; the hedge
    # arch opening is what lets the child on).
    out.append(
        _box(
            "gd-letter-bridge",
            -6.0,
            8.95,
            2.0,
            0.2,
            9.5,
            color=BLOCK,
            activation={
                "trigger": "SIGNAL",
                "source": f"world:{K['bridge']}",
                "hiddenUntilActive": True,
            },
        )
    )
    # G3: three terraces, each 0.75 m higher, with stairs between (required).
    z = TERRACE_START_Z
    for index, (tier_id, south, north, top) in enumerate(TIER_GEOMETRY, start=1):
        out += _stairs(f"gd-terrace-up-{index}", z, STEPS_PER_FLIGHT, top - 0.75, rising=True)
        out.append(
            _box(
                tier_id,
                0.0,
                round((south + north) / 2, 3),
                TERRACE_WIDTH,
                top,
                TIER_DEPTH,
                color=TERRACE,
            )
        )
        z = north
    # A spring flower beside tier 2 (optional: another way up for jumpers).
    out.append(_box("gd-spring-2", -8.0, -9.0, 1.6, 0.3, 1.6, color=BOUNCE, bounce={"height": 2.2}))
    # L3: the floating word blocks over tier 3 (head-bump targets).
    for letter, x in zip("abc", WORD_BLOCK_X, strict=True):
        out.append(
            _box(
                f"gd-word-block-{letter}",
                x,
                WORD_BLOCK_Z,
                1.0,
                0.6,
                1.0,
                y=TIER3_TOP + WORD_BLOCK_CLEARANCE,
                color=BLOCK,
            )
        )
    # Down to the bandstand lawn (required).
    out += _stairs("gd-bandstand-down", DOWN_START_Z, DOWN_STEPS, 0.0, rising=False)
    # L4: the four page plates round the moonwell.
    for letter, x in zip("abcd", PAGE_X, strict=True):
        out.append(_box(f"gd-page-plate-{letter}", x, PAGE_Z, 1.4, PLATE_TOP, 1.4, color=PETAL))
    return out


# The walking route depends on these; every other platform is optional fun or a learning target
# reachable by walking (plates are steps up of 0.15 m).
REQUIRED_PLATFORMS = {
    *TIERS,
    *(
        f"gd-terrace-up-{flight}-{step}"
        for flight in range(1, len(TIERS) + 1)
        for step in range(1, STEPS_PER_FLIGHT + 1)
    ),
    *(f"gd-bandstand-down-{n}" for n in range(1, DOWN_STEPS + 1)),
}


def _zone(zid, min_x, max_x, min_z, max_z, message):
    return {"rect": _rect(zid, min_x, max_x, min_z, max_z), "enterMessage": message}


ZONE_MESSAGES = {
    "gate": (
        "The Enchanted Gardens! Mo Bramble's flowers have lost their letters. "
        "Stand on the flower that matches the gate."
    ),
    "pond": (
        "The Letter Leap Pond. Hop the lily stones to spell the word, "
        "or walk the path and touch the posts."
    ),
    "terraces": "The Topiary Terraces. Climb the steps and find the right word block.",
    "bandstand": "The Moonwell Bandstand. Stand on the pages in story order to mend the page.",
}


def zones() -> list[dict]:
    return [
        _zone(f"gd-zone-{sid}", -18.0, 18.0, north, south, ZONE_MESSAGES[sid])
        for sid, _label, north, south in SECTIONS
    ]


RECOVERY_LEAD = "Splash! The lily pads nudged you back to the bank."


def platforming() -> dict:
    """The live part (`scene["platforming"]`): the section zones only, as the creek does."""
    return {"platforms": [], "pressurePlates": [], "zones": zones(), "recoveryLead": RECOVERY_LEAD}


def authored_course() -> dict:
    """Everything spatial in the live platforming shape, validated as a whole by
    `platforming.layout_problems` (`castle_gardens_seed.course_problems`)."""
    return {
        "platforms": platforms(),
        "pressurePlates": [],
        "checkpoints": [
            {"id": cid, "label": label, "x": x, "z": z, "yaw": round(FACING_NORTH, 3)}
            for cid, label, x, z, _key in CHECKPOINTS
        ],
        "hazards": [{"id": "gd-pond-water", "rect": _rect("gd-pond-water:area", **_bounds(POND))}],
        "zones": zones(),
        "recoveryLead": RECOVERY_LEAD,
    }


def _bounds(area: dict) -> dict:
    return {
        "min_x": area["minX"],
        "max_x": area["maxX"],
        "min_z": area["minZ"],
        "max_z": area["maxZ"],
    }


# --- engine bridge (the creek pattern) -----------------------------------------------------------


def _engine_platform(p: dict) -> dict:
    spec = {
        "id": p["id"],
        "position": dict(p["position"]),
        "size": {"x": p["size"]["width"], "y": p["size"]["height"], "z": p["size"]["depth"]},
        "route": "REQUIRED" if p["id"] in REQUIRED_PLATFORMS else "OPTIONAL",
    }
    if "color" in p:
        spec["color"] = p["color"]
    activation = p.get("activation") or {}
    if activation.get("trigger") == "SIGNAL":
        spec["appearSignalId"] = activation["source"]
    if "bounce" in p:
        spec["bounceHeight"] = p["bounce"]["height"]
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
        out["requiresSignalId"] = f"world:{key}"
    return out


def jump_challenges() -> list[dict]:
    """Each jump with its walking route. Both routes emit the same claim and earn nothing."""
    by_id = {p["id"]: p for p in platforms()}
    cps = {cid: (x, z) for cid, _label, x, z, _key in CHECKPOINTS}
    at = lambda cid: _square(*cps[cid])  # noqa: E731
    return [
        {
            "challengeId": "gd-pond-crossing",
            "optional": False,
            "routes": [
                {
                    "routeId": "gd-pond-stones",
                    "kind": "JUMP",
                    "start": at("gd-cp-bank"),
                    "goal": _top_area(by_id["gd-stone-d"]),
                },
                {
                    "routeId": "gd-pond-walkway",
                    "kind": "ACCESSIBLE",
                    "start": at("gd-cp-bank"),
                    "goal": _square(WALKWAY_X, 2.0),
                },
            ],
        },
        {
            "challengeId": "gd-terrace-climb",
            "optional": False,
            "routes": [
                {
                    "routeId": "gd-terrace-spring",
                    "kind": "JUMP",
                    "start": at("gd-cp-terraces"),
                    "goal": _top_area(by_id["gd-spring-2"]),
                },
                {
                    "routeId": "gd-terrace-stairs",
                    "kind": "ACCESSIBLE",
                    "start": at("gd-cp-terraces"),
                    "goal": _top_area(by_id["gd-tier-3"]),
                },
            ],
        },
        {
            "challengeId": "gd-flower-ledge",
            "optional": True,
            "routes": [
                {
                    "routeId": "gd-flower-ledge-spring",
                    "kind": "JUMP",
                    "start": at("gd-cp-door"),
                    "goal": _top_area(by_id["gd-ledge-1"]),
                },
            ],
        },
    ]


def engine_bridge() -> dict:
    goal = {"id": "gd-goal-page", "courseId": COURSE_ID, "rect": _square(*MOONWELL_SPOT, 1.5)}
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
                            "id": "gd-pond-water",
                            "kind": "WATER",
                            "rect": dict(POND),
                            "checkpointId": "gd-cp-bank",
                            "messageKey": "garden.splash",
                        }
                    ]
                },
            },
            {"id": "gameplay.jumpChallenges", "config": {"challenges": jump_challenges()}},
            {
                "id": "gameplay.platforms",
                "config": {"platforms": [_engine_platform(p) for p in platforms()]},
            },
            {"id": "gameplay.targets", "config": {"targets": learning_targets()}},
        ],
    }


# --- answer entities (the posts) and their targets ------------------------------------------------

FLOWER_POST_IDS = {letter: f"gd-flower-post-{letter}" for letter in "abc"}
STONE_POST_IDS = {letter: f"gd-letter-post-{letter}" for letter in "abcd"}
WORD_LECTERN_IDS = {letter: f"gd-word-lectern-{letter}" for letter in "abc"}
PAGE_POST_IDS = {letter: f"gd-page-post-{letter}" for letter in "abcd"}


def _mark_id(platform_id: str) -> str:
    return f"{platform_id}-mark"


def learning_targets() -> list[dict]:
    """ER-01 targets: each plate, stone and block chooses its post (the answer alias).

    The dwell is the engine default (0.5 s, Standard); the platforming setting changes it (ER-06).
    Practice and decoy stones are not targets: landing on one is only movement.
    """
    out = []
    for letter in "abc":
        out.append(
            {
                "entityId": FLOWER_POST_IDS[letter],
                "platformId": f"gd-flower-plate-{letter}",
                "via": ["LAND"],
            }
        )
    for letter in STONE_LETTERS:
        out.append(
            {
                "entityId": STONE_POST_IDS[letter],
                "platformId": f"gd-stone-{letter}",
                "via": ["LAND"],
            }
        )
    for letter in "abc":
        out.append(
            {
                "entityId": WORD_LECTERN_IDS[letter],
                "platformId": f"gd-word-block-{letter}",
                "via": ["BUMP"],
            }
        )
    for letter in "abcd":
        out.append(
            {
                "entityId": PAGE_POST_IDS[letter],
                "platformId": f"gd-page-plate-{letter}",
                "via": ["LAND"],
            }
        )
    return out


def answer_marks() -> dict:
    """`scene["answerMarks"]`: each answer entity's mark, which shows its label and glow too."""
    return {t["entityId"]: [_mark_id(t["platformId"])] for t in learning_targets()}


# --- what the child sees (layout planes, effects, stand-ins) ------------------------------------


def _plane(plane_id: str, color: int, area: dict, y: float) -> dict:
    return {"kind": "FLAT_PLANE", "id": plane_id, "color": color, "area": area, "y": y}


def layout() -> dict:
    """`scene["layout"]`: the pond, the paths and the moonwell drawn (decoration; the engine
    hazard is what recovers)."""
    mx, mz = MOONWELL_SPOT
    return {
        "scenery": [
            _plane("gd-pond", WATER, _rect("gd-pond:area", **_bounds(POND)), 0.035),
            _plane("gd-walkway", PATH, _rect("gd-walkway:area", 6.0, 9.0, 1.0, 16.5), 0.02),
            _plane("gd-gate-path", PATH, _rect("gd-gate-path:area", -1.5, 1.5, 18.5, 31.0), 0.02),
            _plane(
                "gd-moonwell",
                MOONWELL,
                _rect("gd-moonwell:area", mx - 1.2, mx + 1.2, mz - 1.2, mz + 1.2),
                0.04,
            ),
        ],
        "colliders": [],
        "zones": [],
        "ambient": [],
        "lights": [],
        "procedural": [],
        "ambience": {"water": ["gd-pond", "gd-moonwell"], "fireflies": []},
    }


# asset id -> (runtime kind, category, display name). Django-created ContentAsset rows with no
# version: the game draws a stand-in until LAI 07 publishes a model (SC-R13-05, #176).
ASSET_DEFS = {
    "sc2-flower-post": ("prop", "prop", "Flower gate post"),
    "sc2-letter-post": ("prop", "prop", "Letter Leap post"),
    "sc2-word-lectern": ("prop", "prop", "Word block lectern"),
    "sc2-page-post": ("prop", "prop", "Story page post"),
    "sc2-letter-mark": ("prop", "prop", "Letter or word face"),
    "npc-mo-bramble": ("prop", "character", "Mo Bramble the gardener"),
    "npc-inkling": ("prop", "creature", "The Inkling"),
}

STAND_IN_FOR = {
    "sc2-flower-post": ("SIGN", 0xF2A7C3),
    "sc2-letter-post": ("SIGN", 0xC58B4F),
    "sc2-word-lectern": ("PEDESTAL", 0xE9D8A6),
    "sc2-page-post": ("SIGN", 0x8FB8E8),
    "sc2-letter-mark": ("MARKER", 0xFFF6E0),
    "npc-mo-bramble": ("FIGURE", 0x6E9F5A),
    "npc-inkling": ("FIGURE", 0x2B2B44),
}


def effects() -> dict:
    return {
        "openings": [{"colliderId": gid, "whenChangeKey": key} for gid, *_r, key in GATES],
        "standIns": [
            {
                "entityId": p["entity_id"],
                "shape": STAND_IN_FOR[p["asset"]][0],
                "color": STAND_IN_FOR[p["asset"]][1],
            }
            for p in placements()
            if p["asset"] in STAND_IN_FOR
        ],
    }


# --- placements ----------------------------------------------------------------------------------


def _obj(entity, asset, label, x, z, size, elevation=0.0, kind="PROP", rotation_y=0.0):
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
    }


def _mark(platform: dict, label: str) -> dict:
    """A flat face on a target's top (or, for a floating block, its underside): scenery that shows
    its post's label through `answerMarks`. No collider, nothing to touch."""
    x, y, z = (platform["position"][axis] for axis in "xyz")
    top = y + platform["size"]["height"]
    underside = platform["id"].startswith("gd-word-block-")
    return _obj(
        _mark_id(platform["id"]),
        "sc2-letter-mark",
        label,
        x,
        z,
        (0.8, 0.02, 0.8),
        round(y - 0.03 if underside else top, 3),
        kind="SCENERY",
    )


def placements() -> list[dict]:
    by_id = {p["id"]: p for p in platforms()}
    out: list[dict] = []
    # L1: a post beside each flower plate (the accessible answers).
    for letter, x in zip("abc", FLOWER_X, strict=True):
        out.append(
            _obj(
                FLOWER_POST_IDS[letter],
                "sc2-flower-post",
                f"Flower {letter.upper()}",
                x,
                FLOWER_POST_Z,
                (0.4, 1.2, 0.4),
            )
        )
    # L2: the letter posts on the walkway, one beside each lily stone.
    for letter, z in zip(STONE_LETTERS, STONE_Z, strict=True):
        out.append(
            _obj(
                STONE_POST_IDS[letter],
                "sc2-letter-post",
                f"Stone {letter.upper()}",
                WALKWAY_X,
                z,
                (0.4, 1.2, 0.4),
            )
        )
    # L3: a lectern under the south edge of each word block, on tier 3.
    for letter, x in zip("abc", WORD_BLOCK_X, strict=True):
        out.append(
            _obj(
                WORD_LECTERN_IDS[letter],
                "sc2-word-lectern",
                f"Block {letter.upper()}",
                x,
                WORD_LECTERN_Z,
                (0.6, 1.0, 0.6),
                TIER3_TOP,
            )
        )
    # L4: a post south of each page plate.
    for letter, x in zip("abcd", PAGE_X, strict=True):
        out.append(
            _obj(
                PAGE_POST_IDS[letter],
                "sc2-page-post",
                f"Page {letter.upper()}",
                x,
                PAGE_POST_Z,
                (0.4, 1.2, 0.4),
            )
        )
    # The faces on every target.
    labels = {p["entity_id"]: p["label"] for p in out}
    out += [_mark(by_id[t["platformId"]], labels[t["entityId"]]) for t in learning_targets()]
    # Mo Bramble at the gate, and the Inkling peeking from the tier-2 hedge (scenery stand-ins;
    # the scripted sighting is CR-2).
    out.append(
        _obj(
            "gd-mo-bramble",
            "npc-mo-bramble",
            "Mo Bramble",
            -4.5,
            21.5,
            (0.7, 1.6, 0.7),
            kind="SCENERY",
            rotation_y=0.6,
        )
    )
    out.append(
        _obj(
            "gd-inkling",
            "npc-inkling",
            "The Inkling",
            -6.8,
            TIER_GEOMETRY[1][1] - 1.5,
            (0.5, 0.6, 0.5),
            kind="SCENERY",
            rotation_y=1.2,
        )
    )
    # Scenery: topiaries (their colliders are in `colliders()`), flower beds, hedge rows.
    out += [
        _obj(tid, "foliage-tree", "", x, z, (1.0, 2.4, 1.0), kind="SCENERY")
        for tid, x, z in TOPIARIES
    ]
    out += [
        _obj(f"gd-flowers-{i}", "fern", "", x, z, (0.8, 0.5, 0.8), kind="SCENERY")
        for i, (x, z) in enumerate(FLOWER_BEDS, start=1)
    ]
    out += [
        _obj(
            f"{cid}-model",
            "log-fallen",
            "",
            (x0 + x1) / 2,
            (z0 + z1) / 2,
            (x1 - x0, h, z1 - z0),
            kind="SCENERY",
            rotation_y=math.pi / 2,
        )
        for cid, x0, x1, z0, z1, h in HEDGE_ROWS
    ]
    return out


def scene() -> dict:
    """The whole `WorldRegion.scene` the seed writes."""
    return {
        "castleGardensVersion": GARDENS_VERSION,
        "bounds": dict(BOUNDS),
        "environment": {"backgroundColor": 0xBFE3F2},
        "groundAssetId": "ground-tile-moss",
        "copy": {
            "loading": "Stepping through the garden door into the Enchanted Gardens.",
            "instructions": (
                "Help Mo Bramble's garden remember its words, and carry the lost page home."
            ),
            # Neutral wording: on `main` the link still goes to the harbor; once PR #195
            # (`copy.altNavRegionId`) is merged it returns the child to the 3D castle.
            "altNavLabel": "Leave the gardens",
            "altNavRegionId": CASTLE_REGION_ID,
        },
        "colliders": colliders(),
        "layout": layout(),
        "effects": effects(),
        "platforming": platforming(),
        "engineBridge": engine_bridge(),
        "answerMarks": answer_marks(),
    }
