"""The Great Toy Workshop's four learning interactions (learning design, section 4.1), as 3D Area
puzzles.

Authored content (ADR-047): these bodies are the puzzles' first published revisions (origin SEED);
staff then edit them in Django Admin, and a re-seed never overwrites an edit. Graded on the server
by the existing kinds; nothing here is a new kind or a new grader. Only existing catalog objective
codes are used (`counting-sets`, `addition-within-ten`, `multiplication-facts`, `classification`,
`patterns`, `sequencing`, `following-instructions`, `reading-comprehension`).

| # | Id | Kind | Played now (on `main`) | Designed |
|---|---|---|---|---|
| L1 | np2-ws-counter | CHOOSE_ANSWER | LAND on a counter pad | LAND |
| L2 | np2-ws-sort | CHOOSE_ANSWER | action button on a chute | SORT_ITEMS, PRESS plates |
| L3 | np2-ws-pattern | ORDER_SEQUENCE | LAND on the press pads in order | BOUNCE, Stamp lever |
| L4 | np2-ws-build | ORDER_SEQUENCE | action button under each part | BUMP, Test drive lever |

L2 is the one staged kind: SORT_ITEMS is graded on the server but the client puzzle layer on `main`
has no sort panel (`parsePuzzleParams` returns nothing for it), so a sort puzzle would never be
playable and would shut the course at the crane gate. A one-toy-at-a-time CHOOSE_ANSWER keeps the
same learning (`classification`) and the same world change. The upgrade is a new puzzle id when a
sort panel lands (a puzzle's kind cannot change in place).

Every option has a symbol, so a Sprout never depends on reading or colour alone. Prompts are short
and readable aloud; no em dashes. Intro and completion lines are NPC dialogue (`puzzleLine`).
"""

from __future__ import annotations

from apps.users.models import AgeBand

from . import np2_toy_workshop_layout as layout
from .treasure_cove_stages import choose, order

SPROUT, PATHFINDER, EXPLORER = AgeBand.SPROUT, AgeBand.PATHFINDER, AgeBand.EXPLORER

COUNTER_PUZZLE_ID = "np2-ws-counter"
SORT_PUZZLE_ID = "np2-ws-sort"
PATTERN_PUZZLE_ID = "np2-ws-pattern"
BUILD_PUZZLE_ID = "np2-ws-build"
PUZZLE_IDS = (COUNTER_PUZZLE_ID, SORT_PUZZLE_ID, PATTERN_PUZZLE_ID, BUILD_PUZZLE_ID)

# The course's chest reward: Tinker's Toolbelt and Aurora Shard 1, once (`GrantedRule`).
CHEST_REWARD_RULE_ID = "np2-rule-ws-chest"
VAULT_REWARD_RULE_ID = "np2-rule-ws-token"

SHAPES = ["square", "diamond", "hexagon", "circle"]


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
        (letter, label, SHAPES[i])
        for i, (letter, label) in enumerate(zip("abc", labels, strict=False))
    ]


def _pick(vid, prompt, labels, answer, explanation, skill) -> dict:
    return choose(vid, prompt, _options(labels), answer, explanation, skill)


def _count(vid, prompt, numbers, answer, explanation, skill="counting-sets") -> dict:
    """A counter variant: three pads with numerals. Sprouts also get a dot picture on each pad.

    The prompt names a group on the toy shelf and never the number to land on."""
    dots = skill == "counting-sets"
    labels = [f"{n} " + "\u25cf" * n if dots else str(n) for n in numbers]
    return _pick(vid, prompt, labels, "abc"[numbers.index(answer)], explanation, skill)


def _arranged(vid, prompt, labels, explanation, skill, shift, letters, symbols=None) -> dict:
    """An ORDER_SEQUENCE variant. `labels` are in the right order; they are dealt onto the pads or
    buttons `letters`, rotated by `shift`, so the right order zig-zags differently each time."""
    count = len(labels)
    order_ids = [letters[(i + shift) % count] for i in range(count)]
    by_id = {order_ids[i]: (labels[i], symbols[i] if symbols else None) for i in range(count)}
    items = [
        (i, by_id[i][0], by_id[i][1] or SHAPES[letters.index(i) % len(SHAPES)])
        for i in letters[:count]
    ]
    return order(vid, prompt, items, order_ids, explanation, skill)


# --- L1: the toy counter ---


def _counter() -> dict:
    sprout = [
        _count(
            "s1",
            "Look at the toy shelf. How many drums can you count? Land on the pad.",
            [3, 2, 4],
            2,
            "One, two drums. You counted them just right.",
        ),
        _count(
            "s2",
            "Look at the toy shelf. How many trains can you count? Land on the pad.",
            [4, 5, 3],
            3,
            "One, two, three trains! You counted them all.",
        ),
        _count(
            "s3",
            "Look at the toy shelf. How many bears can you count? Land on the pad.",
            [4, 3, 5],
            4,
            "One, two, three, four bears! Nice counting.",
        ),
        _count(
            "s4",
            "Look at the toy shelf. How many balls can you count? Land on the pad.",
            [4, 6, 5],
            5,
            "One, two, three, four, five balls! You counted every one.",
        ),
    ]
    pathfinder = [
        _count(
            "p1",
            "Count the drums and the trains on the toy shelf. How many toys is that in all?",
            [4, 5, 6],
            5,
            "2 drums and 3 trains make 5. Count on from 3: 4, 5.",
            "addition-within-ten",
        ),
        _count(
            "p2",
            "Count the trains and the bears on the toy shelf. How many toys is that in all?",
            [8, 6, 7],
            7,
            "3 trains and 4 bears make 7. Count on from 4: 5, 6, 7.",
            "addition-within-ten",
        ),
        _count(
            "p3",
            "Count the bears and the balls on the toy shelf. How many toys is that in all?",
            [9, 8, 10],
            9,
            "4 bears and 5 balls make 9. Count on from 5: 6, 7, 8, 9.",
            "addition-within-ten",
        ),
        _count(
            "p4",
            "Count the drums and the bears on the toy shelf. How many toys is that in all?",
            [7, 5, 6],
            6,
            "2 drums and 4 bears make 6. Start at 4 and count on 2.",
            "addition-within-ten",
        ),
        _count(
            "p5",
            "Count the drums and the balls on the toy shelf. How many toys is that in all?",
            [6, 8, 7],
            7,
            "2 drums and 5 balls make 7. Start at 5 and count on 2.",
            "addition-within-ten",
        ),
    ]
    explorer = [
        _pick(
            "e1",
            "3 boxes with 4 toys in each box. How many toys in all?",
            ["10", "12", "14"],
            "b",
            "3 groups of 4 is 12. Count by fours: 4, 8, 12.",
            "multiplication-facts",
        ),
        _pick(
            "e2",
            "5 boxes with 2 toys in each box. How many toys in all?",
            ["12", "10", "7"],
            "b",
            "5 groups of 2 is 10. Count by twos: 2, 4, 6, 8, 10.",
            "multiplication-facts",
        ),
        _pick(
            "e3",
            "4 boxes with 3 toys in each box. How many toys in all?",
            ["12", "9", "7"],
            "a",
            "4 groups of 3 is 12. Count by threes: 3, 6, 9, 12.",
            "multiplication-facts",
        ),
        _pick(
            "e4",
            "2 boxes with 6 toys in each box. How many toys in all?",
            ["8", "14", "12"],
            "c",
            "2 groups of 6 is 12. Double 6 is 12.",
            "multiplication-facts",
        ),
        _pick(
            "e5",
            "5 boxes with 5 toys in each box. How many toys in all?",
            ["20", "25", "30"],
            "b",
            "5 groups of 5 is 25. Count by fives: 5, 10, 15, 20, 25.",
            "multiplication-facts",
        ),
    ]
    hints = {
        SPROUT: ["Touch each toy as you count.", "Count out loud with Juno."],
        PATHFINDER: ["Start with the bigger group.", "Count on from it, one at a time."],
        EXPLORER: ["Think of equal groups.", "Count in steps of the group size."],
    }
    bands = {
        band: _band("CARDS", "MATHEMATICS", skill, dict(layout.COUNTER_IDS), variants, hints[band])
        for band, skill, variants in (
            (SPROUT, "counting-sets", sprout),
            (PATHFINDER, "addition-within-ten", pathfinder),
            (EXPLORER, "multiplication-facts", explorer),
        )
    }
    return _body(
        COUNTER_PUZZLE_ID,
        "CHOOSE_ANSWER",
        "The Toy Counter",
        [],
        layout.K["counted"],
        None,
        bands,
    )


# --- L2: sort the toys (staged: one toy, one chute) ---


def _sort() -> dict:
    sprout = [
        _pick(
            "s1",
            "A red circle toy comes down the line. Which chute does it go in?",
            ["Red circles", "Blue squares"],
            "a",
            "A red circle goes with the red circles. You matched colour and shape.",
            "classification",
        ),
        _pick(
            "s2",
            "A blue square toy comes down the line. Which chute does it go in?",
            ["Red circles", "Blue squares"],
            "b",
            "A blue square goes with the blue squares.",
            "classification",
        ),
        _pick(
            "s3",
            "A yellow star toy comes down the line. Which chute does it go in?",
            ["Green hearts", "Yellow stars"],
            "b",
            "A yellow star goes with the yellow stars.",
            "classification",
        ),
        _pick(
            "s4",
            "A green heart toy comes down the line. Which chute does it go in?",
            ["Green hearts", "Yellow stars"],
            "a",
            "A green heart goes with the green hearts.",
            "classification",
        ),
    ]
    pathfinder = [
        _pick(
            "p1",
            "A toy fire truck comes down the line. Which chute does it go in?",
            ["Vehicles", "Animals", "Music"],
            "a",
            "A fire truck is a vehicle, so it goes with the vehicles.",
            "classification",
        ),
        _pick(
            "p2",
            "A toy elephant comes down the line. Which chute does it go in?",
            ["Music", "Vehicles", "Animals"],
            "c",
            "An elephant is an animal, so it goes with the animals.",
            "classification",
        ),
        _pick(
            "p3",
            "A toy drum comes down the line. Which chute does it go in?",
            ["Animals", "Music", "Vehicles"],
            "b",
            "A drum makes music, so it goes with the music toys.",
            "classification",
        ),
        _pick(
            "p4",
            "A toy rocket comes down the line. Which chute does it go in?",
            ["Vehicles", "Music", "Animals"],
            "a",
            "A rocket is a vehicle, so it goes with the vehicles.",
            "classification",
        ),
        _pick(
            "p5",
            "A toy xylophone comes down the line. Which chute does it go in?",
            ["Animals", "Vehicles", "Music"],
            "c",
            "A xylophone makes music, so it goes with the music toys.",
            "classification",
        ),
    ]
    explorer = [
        _pick(
            "e1",
            "A red toy truck comes down the line. Which chute does it go in?",
            ["Red and has wheels", "Red, no wheels", "Blue and has wheels"],
            "a",
            "The truck is red and has wheels, so it fits both parts of the rule.",
            "classification",
        ),
        _pick(
            "e2",
            "A blue toy bus comes down the line. Which chute does it go in?",
            ["Blue and has wheels", "Blue, no wheels", "Red and has wheels"],
            "a",
            "The bus is blue and has wheels, so it fits both parts of the rule.",
            "classification",
        ),
        _pick(
            "e3",
            "A red toy teddy bear comes down the line. Which chute does it go in?",
            ["Blue and has wheels", "Red and has wheels", "Red, no wheels"],
            "c",
            "The bear is red and has no wheels, so it fits both parts of the rule.",
            "classification",
        ),
        _pick(
            "e4",
            "A blue toy skateboard comes down the line. Which chute does it go in?",
            ["Blue, no wheels", "Blue and has wheels", "Red, no wheels"],
            "b",
            "The skateboard is blue and has wheels, so it fits both parts of the rule.",
            "classification",
        ),
    ]
    hints = {
        SPROUT: ["Look at the colour and the shape.", "Find the sign that looks the same."],
        PATHFINDER: ["What is the toy? A vehicle, an animal or music?", "Read each sign aloud."],
        EXPLORER: ["Check the colour first, then the wheels.", "The toy must fit both parts."],
    }
    bands = {
        band: _band(
            "CARDS", "LOGIC", "classification", dict(layout.CHUTE_IDS), variants, hints[band]
        )
        for band, variants in ((SPROUT, sprout), (PATHFINDER, pathfinder), (EXPLORER, explorer))
    }
    # A Sprout has two chutes; the third chute is hidden for the band.
    bands[SPROUT]["optionEntities"] = {k: layout.CHUTE_IDS[k] for k in "ab"}
    return _body(
        SORT_PUZZLE_ID,
        "CHOOSE_ANSWER",
        "Sort the Toys",
        [layout.K["counted"]],
        layout.K["sorted"],
        None,
        bands,
    )


# --- L3: the pattern press ---


def _pattern() -> dict:
    sprout = [
        _arranged(
            "s1",
            "Star, moon, star, moon. Land on the next two pads, in order.",
            ["Star", "Moon"],
            "Star, moon, star, moon, star, moon! The pattern goes round again.",
            "patterns",
            0,
            "ab",
            ["star", "moon"],
        ),
        _arranged(
            "s2",
            "Circle, square, circle, square. Land on the next two pads, in order.",
            ["Circle", "Square"],
            "Circle, square, circle, square, circle, square! You found the pattern.",
            "patterns",
            1,
            "ab",
            ["circle", "square"],
        ),
        _arranged(
            "s3",
            "Heart, star, heart, star. Land on the next two pads, in order.",
            ["Heart", "Star"],
            "Heart, star, heart, star, heart, star! It repeats.",
            "patterns",
            0,
            "ab",
            ["heart", "star"],
        ),
    ]
    pathfinder = [
        _arranged(
            "p1",
            "Square, circle, diamond, square, circle. Land on the next three pads, in order.",
            ["Diamond", "Square", "Circle"],
            "Diamond, then square, then circle: the pattern is three shapes that repeat.",
            "patterns",
            1,
            "abc",
            ["diamond", "square", "circle"],
        ),
        _arranged(
            "p2",
            "Star, moon, heart, star, moon. Land on the next three pads, in order.",
            ["Heart", "Star", "Moon"],
            "Heart, star, moon: star, moon, heart is the repeating part.",
            "patterns",
            2,
            "abc",
            ["heart", "star", "moon"],
        ),
        _arranged(
            "p3",
            "Triangle, star, circle, triangle, star. Land on the next three pads, in order.",
            ["Circle", "Triangle", "Star"],
            "Circle, triangle, star: the three shapes repeat in the same order.",
            "patterns",
            0,
            "abc",
            ["circle", "triangle", "star"],
        ),
    ]
    explorer = [
        _arranged(
            "e1",
            "Count by threes: 3, 6, 9, 12. Land on the next three numbers, in order.",
            ["15", "18", "21"],
            "15, 18, 21: each number is 3 more than the one before.",
            "patterns",
            1,
            "abc",
        ),
        _arranged(
            "e2",
            "Each number doubles: 1, 2, 4, 8. Land on the next three numbers, in order.",
            ["16", "32", "64"],
            "16, 32, 64: each number is the last one added to itself.",
            "patterns",
            2,
            "abc",
        ),
        _arranged(
            "e3",
            "Count by fives: 10, 15, 20, 25. Land on the next three numbers, in order.",
            ["30", "35", "40"],
            "30, 35, 40: each number is 5 more than the one before.",
            "patterns",
            0,
            "abc",
        ),
    ]
    hints = {
        SPROUT: ["Say the pattern out loud.", "What came after the last one?"],
        PATHFINDER: ["Find the part that repeats.", "Say it again and see what is next."],
        EXPLORER: ["Find the rule from the first two numbers.", "Check the rule on the next pair."],
    }
    bands = {
        band: _band(
            "PATH", "MATHEMATICS", "patterns", dict(layout.PRESS_IDS), variants, hints[band]
        )
        for band, variants in ((SPROUT, sprout), (PATHFINDER, pathfinder), (EXPLORER, explorer))
    }
    # The entity map names every pad the band uses: a Sprout's two pads, a Pathfinder's three.
    bands[SPROUT]["itemEntities"] = {k: layout.PRESS_IDS[k] for k in "ab"}
    bands[PATHFINDER]["itemEntities"] = {k: layout.PRESS_IDS[k] for k in "abc"}
    bands[EXPLORER]["itemEntities"] = {k: layout.PRESS_IDS[k] for k in "abc"}
    return _body(
        PATTERN_PUZZLE_ID,
        "ORDER_SEQUENCE",
        "The Pattern Press",
        [layout.K["sorted"]],
        layout.K["pattern"],
        None,
        bands,
    )


# --- L4: build the toy ---


def _build() -> dict:
    sprout = [
        _arranged(
            "s1",
            "Build the toy car from the bottom up. Press the buttons in building order.",
            ["Wheels", "Body", "Roof"],
            "Wheels, then body, then roof. You built it in the right order.",
            "sequencing",
            0,
            "abc",
            ["circle", "square", "triangle"],
        ),
        _arranged(
            "s2",
            "Build the toy robot so it can stand. Press the buttons in building order.",
            ["Legs", "Middle", "Head"],
            "Legs, then middle, then head. The robot stands tall.",
            "sequencing",
            1,
            "abc",
            ["circle", "square", "triangle"],
        ),
        _arranged(
            "s3",
            "Build the toy house from the ground up. Press the buttons in building order.",
            ["Floor", "Walls", "Roof"],
            "Floor, then walls, then roof. A house is built from the bottom up.",
            "sequencing",
            2,
            "abc",
            ["circle", "square", "triangle"],
        ),
    ]
    pathfinder = [
        _arranged(
            "p1",
            "Follow the card. Step 1: base. Step 2: wheels. Step 3: body. Step 4: horn.",
            ["Base", "Wheels", "Body", "Horn"],
            "Base, wheels, body, horn: you followed the steps in order.",
            "following-instructions",
            0,
            "abcd",
            ["circle", "square", "triangle", "star"],
        ),
        _arranged(
            "p2",
            "Follow the card. Step 1: feet. Step 2: legs. Step 3: body. Step 4: head.",
            ["Feet", "Legs", "Body", "Head"],
            "Feet, legs, body, head: the doll is built from the bottom up.",
            "following-instructions",
            1,
            "abcd",
            ["circle", "square", "triangle", "star"],
        ),
        _arranged(
            "p3",
            "Follow the card. Step 1: engine. Step 2: tube. Step 3: nose. Step 4: flame.",
            ["Engine", "Tube", "Nose", "Flame"],
            "Engine, tube, nose, flame: the rocket is ready to go.",
            "following-instructions",
            2,
            "abcd",
            ["circle", "square", "triangle", "star"],
        ),
    ]
    explorer = [
        _arranged(
            "e1",
            "Read the card. First fit the wheels to the base. Next put the body on the wheels. "
            "Then add the roof. Last, place the flag on top.",
            ["Wheels", "Body", "Roof", "Flag"],
            "Wheels, body, roof, flag: the words first, next, then and last give the order.",
            "reading-comprehension",
            0,
            "abcd",
            ["circle", "square", "triangle", "star"],
        ),
        _arranged(
            "e2",
            "Read the card. First stand the walls on the floor. Next fit the door. "
            "Then lay the roof. Last, hang the sign.",
            ["Walls", "Door", "Roof", "Sign"],
            "Walls, door, roof, sign: each word on the card tells you what comes next.",
            "following-instructions",
            1,
            "abcd",
            ["circle", "square", "triangle", "star"],
        ),
        _arranged(
            "e3",
            "Read the card. First join the legs to the body. Next fix the arms. "
            "Then add the head. Last, switch on the eyes.",
            ["Legs", "Arms", "Head", "Eyes"],
            "Legs, arms, head, eyes: you read the card and built it in order.",
            "reading-comprehension",
            3,
            "abcd",
            ["circle", "square", "triangle", "star"],
        ),
    ]
    hints = {
        SPROUT: ["Which part goes on the bottom?", "What sits on top of it?"],
        PATHFINDER: ["Find step 1, then step 2.", "Press the buttons in the order of the steps."],
        EXPLORER: ["Look for the words first, next, then and last.", "Read one line at a time."],
    }
    bands = {
        band: _band("SWITCHES", "LOGIC", skill, dict(layout.BUTTON_IDS), variants, hints[band])
        for band, skill, variants in (
            (SPROUT, "sequencing", sprout),
            (PATHFINDER, "following-instructions", pathfinder),
            (EXPLORER, "following-instructions", explorer),
        )
    }
    bands[SPROUT]["itemEntities"] = {k: layout.BUTTON_IDS[k] for k in "abc"}
    return _body(
        BUILD_PUZZLE_ID,
        "ORDER_SEQUENCE",
        "Build the Toy",
        [layout.K["pattern"]],
        layout.K["running"],
        CHEST_REWARD_RULE_ID,
        bands,
    )


def puzzle_rows() -> list[tuple[str, str, list[str], dict]]:
    """(puzzle id, kind, entity ids, body) in story order."""
    rows = []
    for body, entities in (
        (_counter(), list(layout.COUNTER_IDS.values())),
        (_sort(), list(layout.CHUTE_IDS.values())),
        (_pattern(), list(layout.PRESS_IDS.values())),
        (_build(), list(layout.BUTTON_IDS.values())),
    ):
        rows.append((body["puzzleId"], body["kind"], entities, body))
    return rows
