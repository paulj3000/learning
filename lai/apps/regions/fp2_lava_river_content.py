"""Lava River Crossing's four learning interactions (design section 7), as 3D Area puzzles.

Authored content (ADR-047): these bodies are the puzzles' first published revisions (origin SEED);
staff then edit them in Django Admin, and a re-seed never overwrites an edit. Graded on the server
by the existing kinds; nothing here is a new kind, a new grader or a new objective code.

| # | Id | Kind | Committed by (`main` now) | Designed |
|---|---|---|---|---|
| L1 | fp2-river-slab | CHOOSE_ANSWER | LAND on the slab's plate | PRESS |
| L2 | fp2-river-valves | VALVE_SEQUENCE | the panel at the Open lever (ACTION) | BUMP, then PRESS |
| L3 | fp2-river-samples | CHOOSE_ANSWER | LAND on the sample pad | BOUNCE |
| L4 | fp2-river-stones | ORDER_SEQUENCE | LAND on each stone | LAND |

Only the commit method changes when #164 and #166 land (and a PRESS commit exists); the answers, the
grading, the rewards and the world changes stay as they are. Every band has variants. Sprouts are
authored here (a hazard-free accessible route exists) but the Area lists Pathfinders and Explorers
only until owner decision FP2-O4.

Objective codes are existing catalog codes only (`comparing-lengths`, `measurement`,
`cause-and-effect`, `observation`, `earth-science`, `number-recognition`,
`comparing-and-ordering-numbers`, `patterns`). The approved new codes are not in the catalog yet.

Intro and completion lines are NPC dialogue (`puzzleLine`, in `firepeak2LavaRiverContent.ts`), not
parameters. Every option has a symbol, so a Sprout never depends on reading or colour. Prompts are
short and readable aloud; no em dashes.
"""

from __future__ import annotations

from apps.users.models import AgeBand

from . import fp2_lava_river_layout as layout
from .treasure_cove_stages import choose, dealt, order

SPROUT, PATHFINDER, EXPLORER = AgeBand.SPROUT, AgeBand.PATHFINDER, AgeBand.EXPLORER

SLAB_PUZZLE_ID = "fp2-river-slab"
VALVES_PUZZLE_ID = "fp2-river-valves"
SAMPLES_PUZZLE_ID = "fp2-river-samples"
STONES_PUZZLE_ID = "fp2-river-stones"
# The course's own reward rule: Pumice Boots (a keepsake), the Fire Crystal and a badge, through
# `GrantedRule`, so a replay and a second visit grant nothing twice.
CHEST_REWARD_RULE_ID = "fp2-rule-river-chest"
GEODE_RULE_ID = "fp2-rule-river-geode"

SYMBOLS = ("circle", "square", "triangle")


def _band(presentation, subject, skill, entities, variants, hints) -> dict:
    key = "optionEntities" if "options" in variants[0] else "itemEntities"
    return {
        "presentation": presentation,
        "subject": subject,
        "skill": skill,
        key: entities,
        "variants": variants,
        "hints": hints,
        "hintAfterAttempts": 2,
    }


def _body(puzzle_id, kind, title, requires, change_key, reward, bands) -> dict:
    return {
        "puzzleId": puzzle_id,
        "kind": kind,
        "title": title,
        "requiresChangeKeys": list(requires),
        "worldChangeKey": change_key,
        "rewardRuleId": reward,
        "ageBands": bands,
    }


def _options(labels: list[str]) -> list[tuple]:
    return [
        (letter, label, SYMBOLS[i])
        for i, (letter, label) in enumerate(zip("abc", labels, strict=False))
    ]


def _pick(vid, prompt, labels, answer_index, explanation, skill) -> dict:
    options = _options(labels)
    return choose(vid, prompt, options, options[answer_index][0], explanation, skill)


def _fixed(vid, prompt, options, answer, explanation, skill) -> dict:
    """A CHOOSE_ANSWER variant whose options are the same physical things in every variant.

    `options` are (id, label, symbol). The slabs and the rock samples are fixed objects in the
    scene, so an option's label never changes from one variant to the next; what changes is the
    question, and so which one is right (and where it stands).
    """
    return choose(vid, prompt, list(options), answer, explanation, skill)


def _sequence(vid, prompt, labels, explanation, skill, shift, letters="abcde"):
    used = letters[: len(labels)]
    items, answer = dealt(labels, used, shift)
    return order(vid, prompt, items, answer, explanation, skill)


# --- L1: the slab crane ---


# The slabs are fixed pieces of basalt (3, 5 and 7 footprints long, with a footprint mark each, and
# a different colour each), so a Sprout compares them by looking. Labels never say how long.
SPROUT_SLABS = [("a", "Red slab", "triangle"), ("b", "Blue slab", "circle")]
PATH_SLABS = [
    ("a", "3 footprints", "circle"),
    ("b", "5 footprints", "square"),
    ("c", "7 footprints", "triangle"),
]


def _slab() -> dict:
    sprout = [
        _fixed(
            "s1",
            "Look at both slabs. Which one is the long one?",
            SPROUT_SLABS,
            "b",
            "The blue slab is longer than the red slab. It reaches all the way across.",
            "comparing-lengths",
        ),
        _fixed(
            "s2",
            "Look at both slabs. Which one is the short one?",
            SPROUT_SLABS,
            "a",
            "The red slab is shorter than the blue slab. It is just right for a short gap.",
            "comparing-lengths",
        ),
        _fixed(
            "s3",
            "The gap is a big one. Which slab will reach across?",
            SPROUT_SLABS,
            "b",
            "The longer slab reaches across a big gap. The shorter one would fall in.",
            "comparing-lengths",
        ),
    ]
    pathfinder = [
        _fixed(
            "p1",
            "The gap is 5 footprints wide. Which slab is as long as the gap?",
            PATH_SLABS,
            "b",
            "The 5 footprint slab fits the 5 footprint gap exactly.",
            "comparing-lengths",
        ),
        _fixed(
            "p2",
            "The gap is 3 footprints wide. Which slab is as long as the gap?",
            PATH_SLABS,
            "a",
            "3 footprints and 3 footprints are the same length.",
            "comparing-lengths",
        ),
        _fixed(
            "p3",
            "The gap is 7 footprints wide. Which slab is as long as the gap?",
            PATH_SLABS,
            "c",
            "A slab of 7 footprints fits a gap of 7 footprints.",
            "comparing-lengths",
        ),
    ]
    explorer = [
        _pick(
            "e1",
            "The gap is 5 m wide. Which pair of slabs adds up to the gap?",
            ["1 m and 3 m", "2 m and 3 m", "2 m and 2 m"],
            1,
            "2 m and 3 m make 5 m, so the two slabs fit the gap.",
            "measurement",
        ),
        _pick(
            "e2",
            "The gap is 8 m wide. Which pair of slabs adds up to the gap?",
            ["4 m and 4 m", "3 m and 4 m", "5 m and 4 m"],
            0,
            "4 m and 4 m make 8 m. The other pairs are too short or too long.",
            "measurement",
        ),
        _pick(
            "e3",
            "The gap is 9 m wide. Which pair of slabs adds up to the gap?",
            ["5 m and 3 m", "4 m and 4 m", "6 m and 3 m"],
            2,
            "6 m and 3 m make 9 m, exactly the width of the gap.",
            "measurement",
        ),
    ]
    hints = {
        SPROUT: ["Look at the gap, then look at the slabs.", "Pick the slab that is as long."],
        PATHFINDER: [
            "Count the footprint marks on each slab.",
            "Find the slab with the same number of footprints as the gap.",
        ],
        EXPLORER: [
            "Add the two slabs in each pair.",
            "Which sum is the same as the gap?",
        ],
    }
    entities = {
        SPROUT: {n: layout.SLAB_IDS[n] for n in "ab"},
        PATHFINDER: dict(layout.SLAB_IDS),
        EXPLORER: dict(layout.SLAB_IDS),
    }
    bands = {
        band: _band("PLATFORMS", "MATHEMATICS", skill, entities[band], variants, hints[band])
        for band, skill, variants in (
            (SPROUT, "comparing-lengths", sprout),
            (PATHFINDER, "comparing-lengths", pathfinder),
            (EXPLORER, "measurement", explorer),
        )
    }
    return _body(
        SLAB_PUZZLE_ID, "CHOOSE_ANSWER", "The Slab Crane", [], layout.K["slab"], None, bands
    )


# --- L2: the steam valves ---


def _valves(band: str) -> dict:
    a, b, c = (layout.WHEEL_IDS[n] for n in "abc")
    if band == SPROUT:
        # One valve does the job; the other has no steam to move. Follow the pipe.
        params = {
            "channels": [
                {"id": "boiler", "label": "Steam boiler"},
                {"id": "vent", "label": "Stone vent"},
                {"id": "chimney", "label": "Chimney"},
            ],
            "start": "boiler",
            "goal": "vent",
            "valves": [
                {"id": a, "label": "Red wheel", "from": "boiler", "to": "vent"},
                {"id": b, "label": "Blue wheel", "from": "chimney", "to": "vent"},
            ],
            "showSteamPath": True,
            "hints": ["Follow the pipe from the boiler.", "Turn the wheel on that pipe."],
        }
    elif band == PATHFINDER:
        params = {
            "channels": [
                {"id": "boiler", "label": "Steam boiler"},
                {"id": "pipe", "label": "Long pipe"},
                {"id": "vent", "label": "Stone vent"},
                {"id": "chimney", "label": "Chimney"},
            ],
            "start": "boiler",
            "goal": "vent",
            "valves": [
                {"id": a, "label": "Red wheel", "from": "boiler", "to": "pipe"},
                {"id": b, "label": "Blue wheel", "from": "pipe", "to": "vent"},
                {"id": c, "label": "Green wheel", "from": "boiler", "to": "chimney"},
            ],
            "showSteamPath": True,
            "hints": [
                "The steam starts at the boiler. Which wheel is next to it?",
                "Then turn the wheel that takes the steam to the vent.",
            ],
        }
    else:
        # A branching pipe: the boiler can send steam east or west. Only the east branch reaches the
        # vent, and a valve with no steam in front of it does nothing.
        params = {
            "channels": [
                {"id": "boiler", "label": "Steam boiler"},
                {"id": "east-pipe", "label": "East pipe"},
                {"id": "west-pipe", "label": "West pipe"},
                {"id": "vent", "label": "Stone vent"},
            ],
            "start": "boiler",
            "goal": "vent",
            "valves": [
                {"id": a, "label": "Red wheel", "from": "boiler", "to": "east-pipe"},
                {"id": b, "label": "Blue wheel", "from": "boiler", "to": "west-pipe"},
                {"id": c, "label": "Green wheel", "from": "east-pipe", "to": "vent"},
            ],
            "showSteamPath": False,
            "hints": [
                "Read each pipe label. Which branch leads to the vent?",
                "A wheel does nothing if no steam reaches it. Start at the boiler.",
            ],
        }
    return {"skill": "cause-and-effect", "hintAfterAttempts": 2, **params}


def _steam() -> dict:
    return _body(
        VALVES_PUZZLE_ID,
        "VALVE_SEQUENCE",
        "The Steam Valves",
        [layout.K["slab"]],
        layout.K["steam"],
        None,
        {band: _valves(band) for band in (SPROUT, PATHFINDER, EXPLORER)},
    )


# --- L3: the rock samples ---


# The rock samples are fixed objects (pale and bubbly pumice, glossy black obsidian, dark grey
# basalt), so a label never moves from one pad to another between variants.
SAMPLES = [("a", "Pumice", "circle"), ("b", "Obsidian", "square"), ("c", "Basalt", "triangle")]


def _samples() -> dict:
    sprout = [
        _fixed(
            "s1",
            "Find the rock with lots of little holes.",
            SAMPLES,
            "a",
            "Pumice is full of little holes. Real pumice is light because of its bubbles.",
            "observation",
        ),
        _fixed(
            "s2",
            "Find the rock that is shiny like glass.",
            SAMPLES,
            "b",
            "Obsidian is shiny and smooth, like black glass.",
            "observation",
        ),
        _fixed(
            "s3",
            "Find the dark rock with no holes at all.",
            SAMPLES,
            "c",
            "Basalt is dark and has no big holes. Much of Firepeak is basalt.",
            "observation",
        ),
    ]
    pathfinder = [
        _fixed(
            "p1",
            "Which rock can float on water?",
            SAMPLES,
            "a",
            "Pumice floats. It is full of tiny bubbles, so it is very light.",
            "earth-science",
        ),
        _fixed(
            "p2",
            "Which rock is smooth and shiny like glass?",
            SAMPLES,
            "b",
            "Obsidian is smooth and shiny. It looks like black glass.",
            "earth-science",
        ),
        _fixed(
            "p3",
            "Which rock is dark and heavy, with no bubbles?",
            SAMPLES,
            "c",
            "Basalt is dark and heavy. Most of the island is made of it.",
            "earth-science",
        ),
    ]
    explorer = [
        _fixed(
            "e1",
            "This rock cooled so fast that it turned to glass. Which is it?",
            SAMPLES,
            "b",
            "Obsidian forms when lava cools very fast, so it is glassy.",
            "earth-science",
        ),
        _fixed(
            "e2",
            "Which dark rock is most of the island made of?",
            SAMPLES,
            "c",
            "Basalt is the dark rock that most volcano islands are made of.",
            "earth-science",
        ),
        _fixed(
            "e3",
            "Gas bubbles stayed trapped as the lava cooled. Which rock is it?",
            SAMPLES,
            "a",
            "Pumice is lava with trapped gas bubbles, which is why it can float.",
            "earth-science",
        ),
    ]
    hints = {
        SPROUT: ["Look closely at each rock.", "Which rock matches the picture clue?"],
        PATHFINDER: [
            "A magnifier shows each rock's texture.",
            "Dr. Sol describes each rock. Listen for the clue word.",
        ],
        EXPLORER: [
            "Think about how fast or slow each rock cooled.",
            "Two pads dim: the answer is one of the rest.",
        ],
    }
    entities = dict(layout.SAMPLE_IDS)
    bands = {
        band: _band("SAMPLES", "EARTH_SCIENCE", skill, entities, variants, hints[band])
        for band, skill, variants in (
            (SPROUT, "observation", sprout),
            (PATHFINDER, "earth-science", pathfinder),
            (EXPLORER, "earth-science", explorer),
        )
    }
    return _body(
        SAMPLES_PUZZLE_ID,
        "CHOOSE_ANSWER",
        "The Rock Samples",
        [layout.K["steam"]],
        layout.K["samples"],
        None,
        bands,
    )


# --- L4: the cooling stones ---


def _stones() -> dict:
    sprout = [
        _sequence(
            "s1",
            "Land on the stones in order: 1, 2, 3.",
            ["1", "2", "3"],
            "1, 2, 3! The stones cooled in order.",
            "number-recognition",
            0,
            "abc",
        ),
        _sequence(
            "s2",
            "Land on the stones from the smallest number to the biggest.",
            ["2", "3", "4"],
            "2, 3, 4: each number is one more.",
            "number-recognition",
            1,
            "abc",
        ),
        _sequence(
            "s3",
            "Land on the stones in order: 3, 4, 5.",
            ["3", "4", "5"],
            "3, 4, 5: counting up, one at a time.",
            "number-recognition",
            2,
            "abc",
        ),
    ]
    pathfinder = [
        _sequence(
            "p1",
            "Land on the numbers from the smallest to the largest.",
            ["4", "9", "13", "20"],
            "4 is smallest, then 9, then 13, and 20 is largest.",
            "comparing-and-ordering-numbers",
            0,
            "abcd",
        ),
        _sequence(
            "p2",
            "Land on the numbers from the smallest to the largest.",
            ["6", "11", "15", "18"],
            "6, 11, 15, 18: each number is bigger than the one before.",
            "comparing-and-ordering-numbers",
            1,
            "abcd",
        ),
        _sequence(
            "p3",
            "Land on the numbers from the smallest to the largest.",
            ["2", "8", "14", "19"],
            "2, 8, 14, 19: the numbers grow from the smallest to the largest.",
            "comparing-and-ordering-numbers",
            2,
            "abcd",
        ),
    ]
    explorer = [
        _sequence(
            "e1",
            "Count by 2s. Start at 2.",
            ["2", "4", "6", "8", "10"],
            "2, 4, 6, 8, 10: each stone is 2 more than the last.",
            "patterns",
            0,
        ),
        _sequence(
            "e2",
            "Count by 5s. Start at 5.",
            ["5", "10", "15", "20", "25"],
            "5, 10, 15, 20, 25: each stone is 5 more than the last.",
            "patterns",
            2,
        ),
        _sequence(
            "e3",
            "Count by 10s. Start at 10.",
            ["10", "20", "30", "40", "50"],
            "10, 20, 30, 40, 50: each stone is 10 more than the last.",
            "patterns",
            3,
        ),
    ]
    hints = {
        SPROUT: ["Start with the stone marked 1.", "Say the numbers out loud."],
        PATHFINDER: ["Find the smallest number first.", "Kindle hops the first two stones."],
        EXPLORER: ["Find the rule from the first two numbers.", "Check each step with the rule."],
    }
    bands = {}
    for band, skill, letters, variants in (
        (SPROUT, "number-recognition", "abc", sprout),
        (PATHFINDER, "comparing-and-ordering-numbers", "abcd", pathfinder),
        (EXPLORER, "patterns", "abcde", explorer),
    ):
        entities = {letter: layout.POST_IDS[letter] for letter in letters}
        bands[band] = _band("PATH", "MATHEMATICS", skill, entities, variants, hints[band])
    return _body(
        STONES_PUZZLE_ID,
        "ORDER_SEQUENCE",
        "The Cooling Stones",
        [layout.K["samples"]],
        layout.K["safe"],
        CHEST_REWARD_RULE_ID,
        bands,
    )


def puzzle_rows() -> list[tuple[str, str, list[str], dict]]:
    """(puzzle id, kind, entity ids, body) in story order."""
    rows = []
    wheels = [*layout.WHEEL_IDS.values(), layout.LEVER_ID]
    for body, entities in (
        (_slab(), list(layout.SLAB_IDS.values())),
        (_steam(), wheels),
        (_samples(), list(layout.SAMPLE_IDS.values())),
        (_stones(), list(layout.POST_IDS.values())),
    ):
        rows.append((body["puzzleId"], body["kind"], entities, body))
    return rows
