"""Crocodile Creek: the Treasure Rush 2.0 vertical slice's layout (GitHub #136; v2: #128).

Design: `docs/TREASURE_RUSH_2_CROCODILE_CREEK_DESIGN.md` on the design branch (PR #138). Its own
Place and 3D Area (owner decision O-1, the ADR-073 precedent), so Treasure Cove is untouched.

Seed-owned layout (ADR-033, LAI-0805), versioned by `CREEK_VERSION` like the Heart of Firepeak:
`crocodile_creek_seed.upgrade_crocodile_creek` rewrites only the spatial keys.

Increment 1 uses existing engine components only. Every platform runs on the engine bridge
(`gameplay.*`, the Pirate's Leap pattern, GE-071); the live platform system carries the section
zones only. The required route is walking and stairs: no jump and no ride is ever needed (the
jumping standard, rule 3). Jumps, bounces, rafts and the canopy are optional fun.

Version 2 (#128): the number stones answer by landing (ER-01, `gameplay.targets`). Each stone is
an engine target whose `entityId` is its reed-walk post, so a landing and the post's action button
make the same choice; a number mark on each stone (`answerMarks`) shows the post's label. Two decoy
stones are plain platforms: landing on one is movement, never an answer.

Version 3: a spring drum under each pattern pad (`gameplay.targets` BOUNCE) and a hanging coconut
in front of each bell (BUMP). Both stay answerable with the action button (the non-jump route).
The bells' bump needs the bridge host's head-bump hook (LAI 04); until it lands a bump is silent.

Version 4: the 20 doubloons (TR2-06, owner decision O-5). Each is a COLLECTIBLE placement with
its own pickup change key and `pickup_category` DOUBLOON: no reward rule, no coins, never a star
goal, counted as "found N of M". The same spots are `gameplay.collectibles` on the bridge, so a
child picks one up by touching it; the action button still picks one up (no jump is needed for
the ground ones; the arcs and the canopy are optional).

Version 5: every gate and wall the child can bump into is drawn (a reed fence, a waterfall
curtain, rock faces), and each gate's drawing goes when its key opens it. The secret tunnel is a
gap in the ravine's west wall leading to the hidden cavern (glow moss, its own discovery zone);
the cavern's door into the grotto opens with the waterfall, so it is a secret, never a way round
the pattern pads. Breakable crate C4 covers the tunnel mouth once crates exist (next version).

Version 6 (engine data; the bridge draws crates and logs with LAI 04's views):
- Three breakable crates (ER-02, `gameplay.breakables`), broken by a jump onto the top or the
  action button: C1 by the trailhead logs, C3 on the treehouse and C4 over the tunnel mouth (the
  secret now starts with a crate to break). No required route depends on a crate.
- The Bouncing Coconut (ER-04, `gameplay.abilities`): an engine collectible on the treehouse
  whose pickup raises the jump to 2.2 m while the child is up in the canopy, and fades when they
  leave it. No timer, never needed for progress. It reaches the high nest, whose discovery zone
  is the reward.
- One rolling-log lane (ER-03, `gameplay.rollers`) across the ravine floor on the way to the
  tunnel: optional, telegraphed for 1.5 s, low enough to jump, and a touch only returns the
  child to Snappy's Rock.

Not here yet, each waiting on its dependency (implementation plan, section 11):

- Relaxed resting the rolling logs: `platformingBySetting.RELAXED.hazards` once LAI 04's #192
  lets a setting switch a roller off (authored before it, the manifest would be refused).

- The trail portal from Treasure Cove's creek ford (a cove layout change, flagged to LAI 05 first).

Coordinates: metres; north is -z. The child starts in the south (z +28) and walks north.
"""

from __future__ import annotations

import math

REGION_ID = "crocodile-creek"
PLACE_SLUG = "crocodile-creek"
COVE_REGION_ID = "treasure-rush-cove"  # where "Go back to Treasure Cove" leads
# v2 (#128): stone landing targets, number marks, decoy stones. v3: pad drums, bell coconuts.
# v4: the 20 doubloons (collectibles; the pickups are seed-created placements).
# v5: visible gates and walls, the secret tunnel and the hidden cavern.
# v6: breakable crates, the Bouncing Coconut and the high nest, the rolling-log lane.
# v7 (LAI 05's acceptance): the ravine checkpoint for the logs, rock walls drawn as boxes.
CREEK_VERSION = 7
COURSE_ID = "crocodile-creek"
FACING_NORTH = math.pi  # forward is (sin yaw, cos yaw): the course runs toward -z

BOUNDS = {"halfExtentX": 20, "halfExtentZ": 32, "wallThickness": 1}

# World change keys at `crocodile-creek` (kept equal to `crocodileCreekContent.ts`).
K = {
    "stones": "CROCODILE_CREEK_STONES_CROSSED",
    "pads": "CROCODILE_CREEK_WATERFALL_OPEN",
    # Snappy's chest. Recording it is also the course's completion record.
    "chest": "CROCODILE_CREEK_TREASURE_FOUND",
}

WOOD = 0xC58B4F
STONE = 0xA7A9AC
MOSS = 0x6E9F5A
LILY = 0x58B368
BOUNCE = 0xF2C94C
WATER = 0x3E8FB0
DEEP = 0x2F6F8F

# --- sections ---------------------------------------------------------------------------------

# (zone id, label, north z, south z)
SECTIONS = [
    ("trailhead", "the Trailhead", 14.0, 32.0),
    ("shallows", "Snappy's Shallows", -2.0, 14.0),
    ("ravine", "the Log Ravine", -16.0, -2.0),
    ("grotto", "the Waterfall Grotto", -32.0, -16.0),
]

CREEK = {"minX": -20.0, "maxX": 7.0, "minZ": -1.0, "maxZ": 11.0}
GROTTO_POOL = {"minX": -20.0, "maxX": -8.0, "minZ": -31.0, "maxZ": -24.0}
REED_WALK_X = 9.5  # the dry east bank beside the creek: the accessible route

# Checkpoints: (id, label, x, z, key that opens it for resume; None for the spawn).
RAVINE_CP = (-11.0, -10.0)
RAVINE_CP_REACH = 6.0  # the engine's widest trigger (CHECKPOINT_LIMITS.maxHalfSize)

CHECKPOINTS = [
    ("cc-cp-trailhead", "the trailhead", 0.0, 28.0, None),
    ("cc-cp-bank", "the mossy bank", 0.0, 13.5, None),
    # v6: the ravine floor, before the log lane. The engine recovers to the latest checkpoint
    # reached, and a child who crossed by the reed walk (x 9.5) or the rafts (x -12) never passes
    # Snappy's rock (x 0); this wide one is on every way to the lane, so a log never sends a
    # child back over the creek. Recovery point clear of the trees, the lane and the water.
    # Listed before Snappy's rock so a returning child still resumes there (the last earned).
    ("cc-cp-ravine", "the ravine floor", RAVINE_CP[0], RAVINE_CP[1], K["stones"]),
    ("cc-cp-snappy", "Snappy's rock", 0.0, -4.0, K["stones"]),
    ("cc-cp-falls", "the foot of the falls", 0.0, -23.0, K["pads"]),
    ("cc-cp-grotto", "the grotto edge", -5.5, -27.5, K["pads"]),
]
CHECKPOINT_REACH = 1.2  # half side of the square that counts as reaching a checkpoint

# The secret cavern (v5): west of the grotto, between the ravine wall and the grotto pool.
CAVERN = {"minX": -20.0, "maxX": -10.6, "minZ": -23.4, "maxZ": -16.3}
TUNNEL_MOUTH = (-16.0, -14.0)  # the gap in the ravine's west wall (x), 2 m wide
CAVERN_DOOR = (-21.0, -19.0)  # the door in the cavern's east wall (z), into the grotto

# Gates: (collider id, min x, max x, min z, max z, key that opens it).
GATES = [
    ("cc-gate-shallows", -20.0, 20.0, -2.5, -1.5, K["stones"]),
    ("cc-gate-waterfall", -6.0, 6.0, -16.3, -15.3, K["pads"]),
    # v5: the cavern's door into the grotto opens with the waterfall (never a way round L2).
    ("cc-gate-cavern", -10.6, -10.0, CAVERN_DOOR[0], CAVERN_DOOR[1], K["pads"]),
]
# The ravine walls either side of the waterfall gate (the west one split by the tunnel mouth),
# and the cavern's walls: always solid.
FALLS_WALLS = [
    ("cc-falls-wall-west", -20.0, TUNNEL_MOUTH[0], -16.3, -15.3),
    ("cc-falls-wall-west-2", TUNNEL_MOUTH[1], -6.0, -16.3, -15.3),
    ("cc-falls-wall-east", 6.0, 20.0, -16.3, -15.3),
    ("cc-cavern-wall-north", -20.0, -10.0, -24.0, -23.4),
    ("cc-cavern-wall-east-1", -10.6, -10.0, -23.4, CAVERN_DOOR[0]),
    ("cc-cavern-wall-east-2", -10.6, -10.0, CAVERN_DOOR[1], -16.3),
]
WALL_HEIGHT = 3.0
# What each gate looks like until it opens: (shape, colour, height).
GATE_LOOKS = {
    "cc-gate-shallows": ("BOX", 0x4F7F3A, 1.6, "Reed fence"),
    "cc-gate-waterfall": ("BOX", 0xBFE6F2, WALL_HEIGHT, "Waterfall"),
    "cc-gate-cavern": ("BOX", 0xBFE6F2, 2.4, "Little waterfall"),
}

# Low logs on the trailhead: (id, min x, max x, min z, max z, height). The east end is open, so a
# child can always walk round.
LOGS = [
    ("cc-log-1", -6.0, 1.5, 22.2, 23.0, 0.3),
    ("cc-log-2", -6.0, 1.5, 19.2, 20.0, 0.35),
]

# Solid trees along the edges: (entity id, x, z).
TREES = [
    ("cc-tree-1", -12.0, 26.0),
    ("cc-tree-2", -15.0, 18.0),
    ("cc-tree-3", 14.0, 25.0),
    ("cc-tree-4", 16.0, 15.0),
    ("cc-tree-5", -14.0, -8.0),
    ("cc-tree-6", -16.0, -12.0),
    ("cc-tree-7", 16.0, -20.0),
    ("cc-tree-8", 15.0, -28.0),
]
TREE_HALF = 0.4

# Decoration only (no collider): reeds by the creek and ferns in the ravine.
REEDS = [(8.0, 11.6), (8.2, 6.0), (8.0, -0.4), (-18.0, 11.8), (-9.0, 11.7)]
FERNS = [(-9.0, -6.0), (-10.0, -12.0), (9.5, -9.0), (-4.0, -21.0), (4.5, -21.5)]

# Where the 20 doubloons go (design, section 6): (x, z, height of the coin's bottom).
DOUBLOON_SPOTS = [
    # S1: an arc over the first log (4), the bounce ledge (1), by the logs (1).
    (-2.0, 23.4, 0.6),
    (-2.0, 22.6, 1.1),
    (-2.0, 21.8, 0.6),
    (-2.0, 21.0, 0.3),
    (9.0, 17.0, 1.8),
    (-5.0, 17.0, 0.3),
    # S2: the raft islet (4).
    (-12.8, 4.6, 0.6),
    (-11.2, 4.6, 0.6),
    (-12.8, 3.4, 0.6),
    (-11.2, 3.4, 0.6),
    # S3: the canopy trail (5).
    (11.0, -5.0, 3.9),
    (11.0, -7.4, 3.9),
    (11.0, -9.4, 3.9),
    (11.0, -11.4, 3.9),
    (11.0, -14.0, 3.9),
    # S4: round the grotto (5; the secret tunnel's spots move here until ER-02 exists).
    (-6.0, -20.0, 0.3),
    (6.0, -20.0, 0.3),
    (-3.0, -29.0, 0.3),
    (3.0, -29.0, 0.3),
    (9.0, -29.0, 2.4),
]


DOUBLOON_IDS = [f"cc-doubloon-{n:02d}" for n in range(1, len(DOUBLOON_SPOTS) + 1)]
DOUBLOON_KEYS = [f"CROCODILE_CREEK_DOUBLOON_{n:02d}" for n in range(1, len(DOUBLOON_SPOTS) + 1)]
# Touch to pick up: a forgiving radius for small hands; the feet may be this far below the coin,
# so an arc's top coin needs a hop and a canopy coin is never taken from the ground below.
DOUBLOON_RADIUS = 0.6
DOUBLOON_REACH = 0.9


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
    out += [_rect(wid, x0, x1, z0, z1) for wid, x0, x1, z0, z1 in FALLS_WALLS]
    out += [
        _rect(cid, x0, x1, z0, z1, minY=0.0, maxY=height, jumpable=True)
        for cid, x0, x1, z0, z1, height in LOGS
    ]
    out += [
        _rect(f"col-{tid}", x - TREE_HALF, x + TREE_HALF, z - TREE_HALF, z + TREE_HALF)
        for tid, x, z in TREES
    ]
    return out


# --- platforms (authored once, run on the engine bridge) -----------------------------------------

STONE_Z = (9.6, 7.2, 4.8, 2.4, 0.0)  # gaps of 1.2 m (Standard); tops 1.2 x 1.2 m
STONE_X = (-1.2, 0.6, -1.2, 0.6, -1.2)
STONE_TOP = 0.3
# Two decoy stones west of the line (no number, no target): another way across, never an answer.
DECOY_STONES = (("cc-stone-decoy-1", -3.2, 8.4), ("cc-stone-decoy-2", -3.2, 3.6))
STONE_MARK_IDS = {letter: f"cc-stone-{letter}-mark" for letter in "abcde"}
# v3: a spring drum under each pattern pad (BOUNCE) and a hanging coconut in front of each bell
# (BUMP). A drum is taller than a step (0.25 m), so walking the ledge never bounces a child by
# accident: only a jump onto it does. A coconut hangs above head height, so walking under it is
# free and only a jump bumps it.
PAD_X = (-3.0, 0.0, 3.0)
BELL_X = (-3.0, 0.0, 3.0)
PAD_DRUM_TOP = 0.45
PAD_DRUM_SIZE = 1.1
PAD_BOUNCE = 1.4
BELL_BUMP_Z_OFFSET = 1.3  # south of the bell, where the child stands
BELL_BUMP_BOTTOM = 2.15  # above a 1.7 m body plus margin; the 1.2 m jump reaches 2.9 m
BELL_BUMP_SIZE = (0.9, 0.3, 0.9)
PAD_DRUM_IDS = {letter: f"cc-pad-{letter}-drum" for letter in "abc"}
PAD_MARK_IDS = {letter: f"cc-pad-{letter}-mark" for letter in "abc"}
BELL_BUMP_IDS = {letter: f"cc-bell-{letter}-coconut" for letter in "abc"}
STAIR_COUNT = 6
STAIR_RISE = 0.25
STAIR_TREAD = 0.8
LEDGE_TOP = STAIR_COUNT * STAIR_RISE  # 1.5 m
UP_STAIRS_START_Z = -5.5  # the south edge of the first step
LEDGE_SOUTH_Z = UP_STAIRS_START_Z - STAIR_COUNT * STAIR_TREAD  # -10.3
LEDGE_NORTH_Z = -15.3
DOWN_STAIRS_START_Z = -16.3
CANOPY_TOP = 3.5

# v6: crates (ER-02): (id, x, z, bottom y, (width, height, depth)).
CRATES = [
    ("cc-crate-c1", -4.0, 17.0, 0.0, (0.8, 0.8, 0.8)),  # the trailhead tutorial crate
    ("cc-crate-c3", 12.0, -4.0, CANOPY_TOP, (0.8, 0.8, 0.8)),  # on the treehouse
    # Over the tunnel mouth: hop on it or press the action button to open the secret.
    ("cc-crate-c4", -15.0, -15.8, 0.0, (2.0, 1.0, 1.0)),
]
CRATE_REACH = 1.0
# v6: the Bouncing Coconut (ER-04) and the high nest it reaches.
COCONUT_ID = "cc-bouncing-coconut"
COCONUT_SPOT = (10.2, -5.8, CANOPY_TOP + 0.1)  # (x, z, y) on the treehouse
COCONUT_JUMP = 2.2
NEST = ("cc-high-nest", 14.5, -9.4)
NEST_TOP = CANOPY_TOP + 2.0  # beyond a 1.2 m jump from the canopy, within a 2.2 m one
CANOPY_ZONE = {"minX": 8.5, "maxX": 16.5, "minZ": -15.5, "maxZ": -2.5, "minY": 3.0, "maxY": 9.0}
# v6: the rolling-log lane (ER-03), across the ravine floor on the way to the tunnel.
LOG_LANE = {
    "start": (-7.0, -13.6),
    "length": 11.5,  # rolling west to x -18.5
    "width": 1.4,
    "radius": 0.3,  # 0.6 m tall: a plain jump clears it
    "speed": 2.0,
    "telegraph": 1.5,
    "rest": 1.0,
}


def _stairs(prefix: str, start_z: float, rising: bool) -> list[dict]:
    """Six 0.25 m steps, 3 m wide, going north from `start_z`; `rising` climbs, else descends."""
    out = []
    for index in range(STAIR_COUNT):
        top = (index + 1 if rising else STAIR_COUNT - index) * STAIR_RISE
        centre = start_z - STAIR_TREAD * (index + 0.5)
        out.append(
            _box(f"{prefix}-{index + 1}", 0.0, round(centre, 3), 3.0, top, STAIR_TREAD, color=STONE)
        )
    return out


def platforms() -> list[dict]:
    out: list[dict] = []
    # S1: the spring lily pad up to a small ledge (optional).
    out.append(_box("cc-bounce-1", 6.0, 17.0, 1.6, 0.3, 1.6, color=BOUNCE, bounce={"height": 2.0}))
    out.append(_box("cc-ledge-1", 9.0, 17.0, 2.4, 1.5, 2.4, color=MOSS))
    # S2: the number stones across the creek (optional jump route; the reed walk is the walk).
    for letter, x, z in zip("abcde", STONE_X, STONE_Z, strict=True):
        out.append(_box(f"cc-stone-{letter}", x, z, 1.2, STONE_TOP, 1.2, color=STONE))
    for pid, x, z in DECOY_STONES:
        out.append(_box(pid, x, z, 1.2, STONE_TOP, 1.2, color=STONE))
    # Two lily rafts to the raft islet and on to the far bank (optional rides).
    out.append(
        _box(
            "cc-raft-1",
            -12.0,
            9.8,
            2.4,
            0.4,
            2.4,
            y=-0.2,
            color=LILY,
            motion={"path": [{"x": 0.0, "y": 0.0, "z": -3.0}], "speed": 0.8, "pauseSeconds": 2},
        )
    )
    out.append(_box("cc-raft-islet", -12.0, 4.0, 3.0, 0.3, 3.0, color=MOSS))
    out.append(
        _box(
            "cc-raft-2",
            -12.0,
            1.3,
            2.4,
            0.4,
            2.4,
            y=-0.2,
            color=LILY,
            motion={"path": [{"x": 0.0, "y": 0.0, "z": -1.8}], "speed": 0.8, "pauseSeconds": 2},
        )
    )
    # Snappy's back: a wide bridge across the creek once the stones are solved (optional; the
    # gate is what opens the way on).
    out.append(
        _box(
            "cc-snappy-bridge",
            -6.0,
            5.0,
            2.0,
            0.2,
            12.0,
            color=0x5D7A3A,
            activation={
                "trigger": "SIGNAL",
                "source": f"world:{K['stones']}",
                "hiddenUntilActive": True,
            },
        )
    )
    # S3: the ravine stairs up to the waterfall ledge, and back down into the grotto (required).
    out += _stairs("cc-ravine-up", UP_STAIRS_START_Z, rising=True)
    out.append(
        _box(
            "cc-waterfall-ledge",
            0.0,
            round((LEDGE_SOUTH_Z + LEDGE_NORTH_Z) / 2, 3),
            12.0,
            LEDGE_TOP,
            round(LEDGE_SOUTH_Z - LEDGE_NORTH_Z, 3),
            color=MOSS,
        )
    )
    out += _stairs("cc-grotto-down", DOWN_STAIRS_START_Z, rising=False)
    # The canopy route (optional): a bounce up to the treehouse, a rope bridge, a canopy ledge.
    out.append(_box("cc-bounce-2", 8.0, -4.0, 1.6, 0.3, 1.6, color=BOUNCE, bounce={"height": 3.4}))
    out.append(_box("cc-treehouse", 11.0, -5.0, 3.0, CANOPY_TOP, 3.0, color=WOOD))
    for index, z in enumerate((-7.4, -9.4, -11.4), start=1):
        out.append(
            _box(f"cc-rope-plank-{index}", 11.0, z, 1.4, 0.1, 1.6, y=CANOPY_TOP - 0.1, color=WOOD)
        )
    out.append(_box("cc-canopy-ledge", 11.0, -13.6, 3.0, CANOPY_TOP, 2.6, color=WOOD))
    # A bounce beside the ledge: another way up for jumpers (optional).
    out.append(_box("cc-bounce-3", 8.0, -11.5, 1.6, 0.3, 1.6, color=BOUNCE, bounce={"height": 2.2}))
    # S4: the geyser lift to the falls ledge beside Snappy's chest (optional ride).
    out.append(
        _box(
            "cc-geyser",
            6.0,
            -29.0,
            2.0,
            0.2,
            2.0,
            color=0x7FD3F0,
            motion={"path": [{"x": 0.0, "y": 2.0, "z": 0.0}], "speed": 0.8, "pauseSeconds": 3},
        )
    )
    out.append(_box("cc-falls-ledge", 9.0, -29.0, 3.0, 2.2, 3.0, color=STONE))
    # v6: the high nest, reached from the canopy only with the Bouncing Coconut (optional).
    nest_id, nest_x, nest_z = NEST
    out.append(_box(nest_id, nest_x, nest_z, 2.0, 0.4, 2.0, y=NEST_TOP - 0.4, color=WOOD))
    # v3 (L2 by bouncing): a spring drum on the ledge under each pattern pad (optional).
    for letter, x in zip("abc", PAD_X, strict=True):
        out.append(
            _box(
                PAD_DRUM_IDS[letter],
                x,
                PAD_Z,
                PAD_DRUM_SIZE,
                PAD_DRUM_TOP,
                PAD_DRUM_SIZE,
                y=LEDGE_TOP,
                color=BOUNCE,
                bounce={"height": PAD_BOUNCE},
            )
        )
    # v3 (L3 by a head bump): a coconut hanging in front of each bell (optional).
    width, height, depth = BELL_BUMP_SIZE
    for letter, x in zip("abc", BELL_X, strict=True):
        out.append(
            _box(
                BELL_BUMP_IDS[letter],
                x,
                BELL_Z + BELL_BUMP_Z_OFFSET,
                width,
                height,
                depth,
                y=BELL_BUMP_BOTTOM,
                color=0x9C6B3C,
            )
        )
    return out


# The walking route depends on these; every other platform is optional fun.
REQUIRED_PLATFORMS = {
    "cc-waterfall-ledge",
    *(f"cc-ravine-up-{n}" for n in range(1, STAIR_COUNT + 1)),
    *(f"cc-grotto-down-{n}" for n in range(1, STAIR_COUNT + 1)),
}


def _zone(zid, min_x, max_x, min_z, max_z, message):
    return {"rect": _rect(zid, min_x, max_x, min_z, max_z), "enterMessage": message}


ZONE_MESSAGES = {
    "trailhead": (
        "Crocodile Creek! Press Jump to hop the logs, or walk round them. Try the spring lily pad."
    ),
    "shallows": (
        "Snappy's Shallows. Walk the reed path and touch the number posts in order. "
        "You can jump the stones too."
    ),
    "ravine": (
        "The Log Ravine. Climb the steps, or bounce up to the treehouse in the trees. "
        "On the ledge, jump on a drum or touch a pad to choose."
    ),
    "grotto": "The Waterfall Grotto. Ring the bells in order to find Snappy's treasure.",
}


NEST_MESSAGE = "You reached the high nest! A sparkly gem glints in the twigs."
CAVERN_MESSAGE = "A secret cavern! The glow moss lights the way. You found a hidden place."


def zones() -> list[dict]:
    out = [
        _zone(f"cc-zone-{sid}", -20.0, 20.0, north, south, ZONE_MESSAGES[sid])
        for sid, _label, north, south in SECTIONS
    ]
    # v5: the cavern's own zone: finding it is the discovery.
    out.append(
        _zone(
            "cc-zone-cavern",
            CAVERN["minX"],
            CAVERN["maxX"],
            CAVERN["minZ"],
            CAVERN["maxZ"],
            CAVERN_MESSAGE,
        )
    )
    # v6: reaching the high nest is the coconut's reward.
    out.append(
        {
            "rect": _rect(
                "cc-zone-high-nest", NEST[1] - 1.0, NEST[1] + 1.0, NEST[2] - 1.0, NEST[2] + 1.0
            ),
            "enterMessage": NEST_MESSAGE,
        }
    )
    return out


RECOVERY_LEAD = "Splash! Snappy nudged you back."


def platforming() -> dict:
    """The live part (`scene["platforming"]`): the section zones only, as Pirate's Leap does."""
    return {"platforms": [], "pressurePlates": [], "zones": zones(), "recoveryLead": RECOVERY_LEAD}


def authored_course() -> dict:
    """Everything spatial in the live platforming shape, validated as a whole by
    `platforming.layout_problems` (`crocodile_creek_seed.course_problems`)."""
    return {
        "platforms": platforms(),
        "pressurePlates": [],
        "checkpoints": [
            {"id": cid, "label": label, "x": x, "z": z, "yaw": round(FACING_NORTH, 3)}
            for cid, label, x, z, _key in CHECKPOINTS
        ],
        "hazards": [
            {"id": "cc-creek-water", "rect": _rect("cc-creek-water:area", **_bounds(CREEK))},
            {"id": "cc-grotto-pool", "rect": _rect("cc-grotto-pool:area", **_bounds(GROTTO_POOL))},
        ],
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


# --- engine bridge (the Pirate's Leap pattern, GE-071) --------------------------------------------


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
        "halfSize": RAVINE_CP_REACH if cid == "cc-cp-ravine" else CHECKPOINT_REACH,
    }
    if key:
        out["requiresSignalId"] = f"world:{key}"
    return out


CHEST_SPOT = (0.0, -29.5)
HAZARD_CHECKPOINTS = {"cc-creek-water": "cc-cp-bank", "cc-grotto-pool": "cc-cp-grotto"}


def jump_challenges() -> list[dict]:
    """Each jump with its walking route. Both routes emit the same claim and earn nothing."""
    by_id = {p["id"]: p for p in platforms()}
    cps = {cid: (x, z) for cid, _label, x, z, _key in CHECKPOINTS}
    at = lambda cid: _square(*cps[cid])  # noqa: E731
    return [
        {
            "challengeId": "cc-creek-crossing",
            "optional": False,
            "routes": [
                {
                    "routeId": "cc-creek-stones",
                    "kind": "JUMP",
                    "start": at("cc-cp-bank"),
                    "goal": _top_area(by_id["cc-stone-e"]),
                },
                {
                    "routeId": "cc-creek-reed-walk",
                    "kind": "ACCESSIBLE",
                    "start": at("cc-cp-bank"),
                    "goal": _square(REED_WALK_X, 0.0),
                },
            ],
        },
        {
            "challengeId": "cc-ravine-climb",
            "optional": False,
            "routes": [
                {
                    "routeId": "cc-ravine-bounce",
                    "kind": "JUMP",
                    "start": at("cc-cp-snappy"),
                    "goal": _top_area(by_id["cc-bounce-3"]),
                },
                {
                    "routeId": "cc-ravine-stairs",
                    "kind": "ACCESSIBLE",
                    "start": at("cc-cp-snappy"),
                    "goal": _top_area(by_id[f"cc-ravine-up-{STAIR_COUNT}"]),
                },
            ],
        },
        {
            "challengeId": "cc-canopy",
            "optional": True,
            "routes": [
                {
                    "routeId": "cc-canopy-bounce",
                    "kind": "JUMP",
                    "start": at("cc-cp-snappy"),
                    "goal": _top_area(by_id["cc-canopy-ledge"]),
                },
            ],
        },
    ]


def engine_bridge() -> dict:
    goal = {"id": "cc-goal-treasure", "courseId": COURSE_ID, "rect": _square(*CHEST_SPOT, 1.5)}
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
                            "id": hazard_id,
                            "kind": "WATER",
                            "rect": dict(area),
                            "checkpointId": HAZARD_CHECKPOINTS[hazard_id],
                            "messageKey": "creek.splash",
                        }
                        for hazard_id, area in (
                            ("cc-creek-water", CREEK),
                            ("cc-grotto-pool", GROTTO_POOL),
                        )
                    ]
                },
            },
            {"id": "gameplay.jumpChallenges", "config": {"challenges": jump_challenges()}},
            {
                "id": "gameplay.platforms",
                "config": {"platforms": [_engine_platform(p) for p in platforms()]},
            },
            {
                "id": "gameplay.collectibles",
                "config": {"collectibles": doubloon_collectibles() + [coconut_collectible()]},
            },
            {"id": "gameplay.breakables", "config": {"breakables": breakables()}},
            {"id": "gameplay.abilities", "config": {"abilities": abilities()}},
            {"id": "gameplay.rollers", "config": {"rollers": rollers()}},
            {
                "id": "gameplay.targets",
                "config": {"targets": stone_targets() + pad_targets() + bell_targets()},
            },
        ],
    }


def stone_targets() -> list[dict]:
    """ER-01 targets: landing on a number stone chooses its reed-walk post (the answer alias).

    The dwell is the engine default (0.5 s, Standard); the platforming setting changes it (ER-06).
    Decoy stones are not targets.
    """
    return [
        {"entityId": POST_IDS[letter], "platformId": f"cc-stone-{letter}", "via": ["LAND"]}
        for letter in "abcde"
    ]


def doubloon_collectibles() -> list[dict]:
    """v4: each doubloon as an engine collectible (id = its placement's entity id). The engine
    reports the touch; the host asks the server to record the pickup, which grants nothing."""
    return [
        {
            "id": entity_id,
            "position": {"x": x, "y": y, "z": z},
            "pickupRadius": DOUBLOON_RADIUS,
            "verticalReach": DOUBLOON_REACH,
            "setId": "crocodile-creek-doubloons",
        }
        for entity_id, (x, z, y) in zip(DOUBLOON_IDS, DOUBLOON_SPOTS, strict=True)
    ]


def breakables() -> list[dict]:
    """v6 (ER-02): each crate breaks by a jump onto it or the action button beside it."""
    return [
        {
            "id": cid,
            "position": {"x": x, "y": y, "z": z},
            "size": {"x": w, "y": h, "z": d},
            "breakBy": ["STOMP", "ACTION"],
            "interactRadius": CRATE_REACH,
        }
        for cid, x, z, y, (w, h, d) in CRATES
    ]


def coconut_collectible() -> dict:
    x, z, y = COCONUT_SPOT
    return {
        "id": COCONUT_ID,
        "position": {"x": x, "y": y, "z": z},
        "pickupRadius": 0.6,
        "verticalReach": 0.9,
    }


def abilities() -> list[dict]:
    """v6 (ER-04): the Bouncing Coconut, zone-scoped to the canopy. No timer; never required."""
    return [
        {
            "id": "bouncing-coconut",
            "grantedBy": COCONUT_ID,
            "zones": [dict(CANOPY_ZONE)],
            "override": {"jumpHeight": COCONUT_JUMP},
        }
    ]


def rollers() -> list[dict]:
    """v6 (ER-03): one log lane, optional, telegraphed, low enough to jump."""
    lane = LOG_LANE
    x, z = lane["start"]
    return [
        {
            "id": "cc-log-roller-1",
            "laneId": "cc-log-lane",
            "kind": "LOG",
            "start": {"x": x, "y": 0.0, "z": z},
            "path": [{"x": -lane["length"], "y": 0.0, "z": 0.0}],
            "speed": lane["speed"],
            "radius": lane["radius"],
            "width": lane["width"],
            "telegraphSeconds": lane["telegraph"],
            "restSeconds": lane["rest"],
            "startDelaySeconds": 0.0,
            "route": "OPTIONAL",
            "checkpointId": "cc-cp-ravine",
            "messageKey": "creek.logBump",
        }
    ]


def pad_targets() -> list[dict]:
    """v3: bouncing on a pad's spring drum chooses that pad (CHOOSE_ANSWER, the action button's
    choice). Walking never reaches a drum's top, so only a jump onto it commits."""
    return [
        {"entityId": PAD_IDS[letter], "platformId": PAD_DRUM_IDS[letter], "via": ["BOUNCE"]}
        for letter in "abc"
    ]


def bell_targets() -> list[dict]:
    """v3: a head bump on a bell's hanging coconut rings that bell (the next step of the order).
    The engine reports the bump only for a rising head; being carried up never rings."""
    return [
        {"entityId": BELL_IDS[letter], "platformId": BELL_BUMP_IDS[letter], "via": ["BUMP"]}
        for letter in "abc"
    ]


def answer_marks() -> dict:
    """`scene["answerMarks"]`: each answer entity's marks, which show its label and glow too."""
    marks = {POST_IDS[letter]: [STONE_MARK_IDS[letter]] for letter in "abcde"}
    marks.update({PAD_IDS[letter]: [PAD_MARK_IDS[letter]] for letter in "abc"})
    return marks


# --- what the child sees (layout planes, effects, stand-ins) ------------------------------------


def _plane(plane_id: str, color: int, area: dict, y: float) -> dict:
    return {"kind": "FLAT_PLANE", "id": plane_id, "color": color, "area": area, "y": y}


def layout() -> dict:
    """`scene["layout"]`: the water drawn (decoration; the engine hazard is what recovers)."""
    return {
        "scenery": [
            _plane("cc-creek", WATER, _rect("cc-creek:area", **_bounds(CREEK)), 0.035),
            _plane(
                "cc-grotto-water",
                DEEP,
                _rect("cc-grotto-water:area", **_bounds(GROTTO_POOL)),
                0.035,
            ),
            _plane(
                "cc-reed-walk", 0xB08A5A, _rect("cc-reed-walk:area", 8.0, 11.0, -1.0, 11.0), 0.02
            ),
            # v5: the cavern floor's glow moss.
            _plane("cc-glow-moss", 0x7BE0B0, _rect("cc-glow-moss:area", **_bounds(CAVERN)), 0.02),
        ],
        "colliders": [],
        "zones": [],
        "ambient": [],
        "lights": [],
        "procedural": [],
        "ambience": {"water": ["cc-creek", "cc-grotto-water"], "fireflies": []},
    }


# asset id -> (runtime kind, category, display name). Django-created ContentAsset rows with no
# version: the game draws a stand-in until LAI 07 publishes a model (#137).
ASSET_DEFS = {
    "tr2-number-post": ("prop", "prop", "Creek number post"),
    "tr2-pattern-pad": ("prop", "prop", "Pattern pad"),
    "tr2-coconut-bell": ("prop", "prop", "Coconut bell"),
    "tr2-snappy": ("prop", "creature", "Snappy the crocodile"),
    "tr2-stone-mark": ("prop", "prop", "Number stone mark"),
    "tr2-doubloon": ("prop", "prop", "Doubloon"),
    "tr2-ravine-rock": ("prop", "prop", "Ravine rock face"),
    "tr2-gate-curtain": ("prop", "prop", "Creek gate (vines or falling water)"),
    "tr2-bouncing-coconut": ("prop", "prop", "Bouncing Coconut"),
    "tr2-nest-gem": ("prop", "prop", "High nest gem"),
}

STAND_IN_FOR = {
    "tr2-number-post": ("MARKER", 0xC58B4F),
    "tr2-pattern-pad": ("SWITCH", 0xF2C94C),
    "tr2-coconut-bell": ("LANTERN", 0x9C6B3C),
    "tr2-snappy": ("ANIMAL", 0x5D7A3A),
    "tr2-stone-mark": ("MARKER", 0xE8E2D0),
    # A wall is drawn as a box the size of its collider (#190 review): the ROCK shape is a
    # rotated boulder that, stretched along a 14 m wall, drew up to 0.8 m short and 2.5 m thick.
    "tr2-ravine-rock": ("BOX", 0x8C8F91),
    "tr2-bouncing-coconut": ("ROCK", 0x7A4E2D),
    "tr2-nest-gem": ("CRYSTAL", 0x7FD3F0),
}


def gate_look_id(gate_id: str) -> str:
    return f"{gate_id}-look"


def effects() -> dict:
    stand_ins = [
        {
            "entityId": p["entity_id"],
            "shape": STAND_IN_FOR[p["asset"]][0],
            "color": STAND_IN_FOR[p["asset"]][1],
        }
        for p in placements()
        if p["asset"] in STAND_IN_FOR
    ]
    # v5: each gate is drawn until its key opens it, then its drawing goes with its collider.
    stand_ins += [
        {
            "entityId": gate_look_id(gid),
            "shape": GATE_LOOKS[gid][0],
            "color": GATE_LOOKS[gid][1],
            "hiddenWhenChangeKey": key,
        }
        for gid, *_r, key in GATES
    ]
    return {
        "openings": [{"colliderId": gid, "whenChangeKey": key} for gid, *_r, key in GATES],
        "standIns": stand_ins,
    }


# --- placements ----------------------------------------------------------------------------------

POST_IDS = {letter: f"cc-post-{letter}" for letter in "abcde"}
PAD_IDS = {letter: f"cc-pad-{letter}" for letter in "abc"}
BELL_IDS = {letter: f"cc-bell-{letter}" for letter in "abc"}
PAD_Z = -12.8
BELL_Z = -26.0


def _obj(entity, asset, label, x, z, size, elevation=0.0, kind="PROP", rotation_y=0.0, **extra):
    return {
        **extra,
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


def placements() -> list[dict]:
    out: list[dict] = []
    # L1: the number posts on the reed walk, one beside each stone (the accessible answers).
    for letter, z in zip("abcde", STONE_Z, strict=True):
        out.append(
            _obj(
                POST_IDS[letter],
                "tr2-number-post",
                f"Post {letter.upper()}",
                REED_WALK_X,
                z,
                (0.4, 1.2, 0.4),
            )
        )
    # L1 by landing: a flat number mark on each stone top (scenery: no collider, nothing to touch;
    # it shows its post's label and glow through `answerMarks`).
    for letter, x, z in zip("abcde", STONE_X, STONE_Z, strict=True):
        out.append(
            _obj(
                STONE_MARK_IDS[letter],
                "tr2-stone-mark",
                f"Stone {letter.upper()}",
                x,
                z,
                (0.8, 0.02, 0.8),
                STONE_TOP,
                kind="SCENERY",
            )
        )
    # L2: the pattern pads on the waterfall ledge.
    for letter, x in zip("abc", PAD_X, strict=True):
        out.append(
            _obj(
                PAD_IDS[letter],
                "tr2-pattern-pad",
                f"Pad {letter.upper()}",
                x,
                PAD_Z,
                (1.0, 0.3, 1.0),
                LEDGE_TOP,
            )
        )
    # L2 by bouncing (v3): a mark on each drum top shows its pad's label and glow.
    for letter, x in zip("abc", PAD_X, strict=True):
        out.append(
            _obj(
                PAD_MARK_IDS[letter],
                "tr2-stone-mark",
                f"Drum {letter.upper()}",
                x,
                PAD_Z,
                (0.8, 0.02, 0.8),
                LEDGE_TOP + PAD_DRUM_TOP,
                kind="SCENERY",
            )
        )
    # L3: the coconut bells above their stumps in the grotto.
    for letter, x in zip("abc", BELL_X, strict=True):
        out.append(
            _obj(
                BELL_IDS[letter],
                "tr2-coconut-bell",
                f"Bell {letter.upper()}",
                x,
                BELL_Z,
                (0.6, 0.8, 0.6),
            )
        )
    # v5: what the gates and walls look like (scenery: the colliders are what block).
    for gid, x0, x1, z0, z1, _key in GATES:
        out.append(
            _obj(
                gate_look_id(gid),
                "tr2-gate-curtain",
                GATE_LOOKS[gid][3],
                round((x0 + x1) / 2, 3),
                round((z0 + z1) / 2, 3),
                (round(x1 - x0, 3), GATE_LOOKS[gid][2], round(z1 - z0, 3)),
                kind="SCENERY",
            )
        )
    for wid, x0, x1, z0, z1 in FALLS_WALLS:
        out.append(
            _obj(
                f"{wid}-rock",
                "tr2-ravine-rock",
                "Rock wall",
                round((x0 + x1) / 2, 3),
                round((z0 + z1) / 2, 3),
                (round(x1 - x0, 3), WALL_HEIGHT, round(z1 - z0, 3)),
                kind="SCENERY",
            )
        )
    # v6: the Bouncing Coconut on the treehouse and the gem in the high nest (scenery: the
    # engine collectible is what grants the ability; nothing here is a reward or a pickup).
    x, z, y = COCONUT_SPOT
    out.append(
        _obj(
            COCONUT_ID,
            "tr2-bouncing-coconut",
            "Bouncing Coconut",
            x,
            z,
            (0.5, 0.5, 0.5),
            y,
            kind="SCENERY",
        )
    )
    out.append(
        _obj(
            "cc-nest-gem",
            "tr2-nest-gem",
            "Sparkly gem",
            NEST[1],
            NEST[2],
            (0.4, 0.5, 0.4),
            NEST_TOP,
            kind="SCENERY",
        )
    )
    # v4: the doubloons (exploration collectibles, O-5): each its own key, granting nothing.
    for entity_id, key, (x, z, y) in zip(DOUBLOON_IDS, DOUBLOON_KEYS, DOUBLOON_SPOTS, strict=True):
        out.append(
            _obj(
                entity_id,
                "tr2-doubloon",
                "Doubloon",
                x,
                z,
                (0.3, 0.3, 0.05),
                y,
                kind="COLLECTIBLE",
                pickup_change_key=key,
                pickup_category="DOUBLOON",
            )
        )
    # Snappy, basking by the stones (scenery: no collider, nothing to touch yet).
    out.append(
        _obj(
            "cc-snappy",
            "tr2-snappy",
            "Snappy the crocodile",
            -4.5,
            6.0,
            (2.2, 0.6, 0.8),
            kind="SCENERY",
            rotation_y=0.4,
        )
    )
    # Scenery: trees (their colliders are in `colliders()`), reeds, ferns, low logs.
    out += [
        _obj(tid, "foliage-tree", "", x, z, (0.8, 3.0, 0.8), kind="SCENERY") for tid, x, z in TREES
    ]
    out += [
        _obj(f"cc-reed-{i}", "reed", "", x, z, (0.4, 0.8, 0.4), kind="SCENERY")
        for i, (x, z) in enumerate(REEDS, start=1)
    ]
    out += [
        _obj(f"cc-fern-{i}", "fern", "", x, z, (0.6, 0.5, 0.6), kind="SCENERY")
        for i, (x, z) in enumerate(FERNS, start=1)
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
        for cid, x0, x1, z0, z1, h in LOGS
    ]
    return out


CHEST = {
    "entity_id": "cc-snappy-chest",
    "label": "Snappy's treasure chest",
    "x": CHEST_SPOT[0],
    "z": CHEST_SPOT[1],
    "clue": "Snappy's chest opens by itself when you ring the grotto bells in order.",
}


def scene() -> dict:
    """The whole `WorldRegion.scene` the seed writes."""
    return {
        "crocodileCreekVersion": CREEK_VERSION,
        "bounds": dict(BOUNDS),
        "environment": {"backgroundColor": 0x9FD8C8},
        "groundAssetId": "ground-tile-moss",
        "copy": {
            "loading": "Following the jungle trail to Crocodile Creek.",
            "instructions": "Cross the creek, climb to the waterfall and find Snappy's treasure.",
            "altNavLabel": "Go back to Treasure Cove",
            # The link leads to the cove's 3D Area, not the harbor (#194).
            "altNavRegionId": COVE_REGION_ID,
        },
        "colliders": colliders(),
        "layout": layout(),
        "effects": effects(),
        "platforming": platforming(),
        "engineBridge": engine_bridge(),
        "answerMarks": answer_marks(),
        # ER-07: the doubloons share one look, so they are drawn as one instanced batch.
        "instancedPickups": True,
        # ER-06: the child's platforming setting applies its own defaults (the commit time on a
        # stone or drum: Relaxed 0.8 s, Standard 0.5 s, Challenge 0.4 s). Nothing overridden yet.
        # Relaxed resting the rolling logs (design, section 9) is a follow-up once LAI 04's #192
        # (rollers as setting hazards) is on main: authored earlier, the manifest would be refused.
        "platformingBySetting": {},
    }
