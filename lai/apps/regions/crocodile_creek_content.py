"""Crocodile Creek's three learning interactions (design section 7), as 3D Area puzzles.

Authored content (ADR-047): these bodies are the puzzles' first published revisions (origin SEED);
staff then edit them in Django Admin, and a re-seed never overwrites an edit. Graded on the server
by the existing kinds; nothing here is a new kind or a new grader.

| # | Kind | Targets (increment 1) | Later (ER-01, #134) |
|---|---|---|---|
| L1 | ORDER_SEQUENCE PATH | the number posts on the reed walk | landing on the number stones |
| L2 | CHOOSE_ANSWER CARDS | the pattern pads on the waterfall ledge | bouncing on the pad |
| L3 | ORDER_SEQUENCE SWITCHES | the grotto bells | a head bump under the bell |

Every target is answered with today's action button. Every option has a symbol, so a Sprout never
depends on reading or colour. Prompts are short and readable aloud; no em dashes.

Intro and completion lines are NPC dialogue (`puzzleLine`), not parameters; the puzzle title is the
safe intro until a character's release adds them.
"""

from __future__ import annotations

from apps.users.models import AgeBand

from . import crocodile_creek_layout as layout
from .treasure_cove_stages import choose, dealt, order

SPROUT, PATHFINDER, EXPLORER = AgeBand.SPROUT, AgeBand.PATHFINDER, AgeBand.EXPLORER

STONES_PUZZLE_ID = "cc-number-stones"
PADS_PUZZLE_ID = "cc-pattern-pads"
BELLS_PUZZLE_ID = "cc-grotto-bells"
# The course's own reward rule (owner O-8): it grants the existing Palm Grove Pearl. A child who
# already owns the Pearl gets no second one (`InventoryItem` is unique per child and item).
CHEST_REWARD_RULE_ID = "reward-crocodile-creek-chest"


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


def _sequence(vid, prompt, labels, explanation, skill, shift, letters="abcde"):
    used = letters[: len(labels)]
    items, answer = dealt(labels, used, shift)
    return order(vid, prompt, items, answer, explanation, skill)


# --- L1: the number stones --------------------------------------------------------------------


def _stones() -> dict:
    posts = layout.POST_IDS
    sprout = [
        _sequence(
            "s1",
            "Touch the posts in order: one dot, then two dots, then three dots.",
            ["One dot", "Two dots", "Three dots"],
            "One, two, three! You counted your way across the creek.",
            "counting-sets",
            0,
        ),
        _sequence(
            "s2",
            "Touch the posts from the fewest fish to the most fish.",
            ["1 fish", "2 fish", "3 fish"],
            "1 fish, then 2, then 3. Each post has one more fish.",
            "counting-sets",
            1,
        ),
        _sequence(
            "s3",
            "Touch the posts from the fewest frogs to the most frogs.",
            ["1 frog", "2 frogs", "3 frogs"],
            "1 frog, then 2, then 3. Snappy counted with you!",
            "counting-sets",
            2,
        ),
        _sequence(
            "s4",
            "Touch the posts from the smallest shell to the biggest shell.",
            ["Small shell", "Middle shell", "Big shell"],
            "Small, then middle, then big. You put them in order of size.",
            "comparing-lengths",
            1,
        ),
        _sequence(
            "s5",
            "Touch three dots, then two, then one.",
            ["Three dots", "Two dots", "One dot"],
            "Three, two, one! You counted back across the creek.",
            "counting-sets",
            2,
        ),
    ]
    pathfinder = [
        _sequence(
            "p1",
            "Touch the numbers from the smallest to the biggest.",
            ["3", "5", "7", "10"],
            "3 is smallest, then 5, then 7, and 10 is biggest.",
            "comparing-and-ordering-numbers",
            0,
        ),
        _sequence(
            "p2",
            "Count by twos. Start at 2.",
            ["2", "4", "6", "8"],
            "2, 4, 6, 8: each number is 2 more than the one before.",
            "patterns",
            1,
        ),
        _sequence(
            "p3",
            "Count back. Touch the numbers from the biggest to the smallest.",
            ["9", "7", "4", "2"],
            "9 is biggest, then 7, then 4, and 2 is smallest.",
            "comparing-and-ordering-numbers",
            2,
        ),
        _sequence(
            "p4",
            "Count by tens. Start at 10.",
            ["10", "20", "30", "40"],
            "10, 20, 30, 40: each number is 10 more than the one before.",
            "patterns",
            3,
        ),
        _sequence(
            "p5",
            "Touch the numbers from the smallest to the biggest.",
            ["6", "9", "13", "18"],
            "6 is smallest, then 9, then 13, and 18 is biggest.",
            "comparing-and-ordering-numbers",
            1,
        ),
    ]
    explorer = [
        _sequence(
            "e1",
            "Add 3 each time. Start at 3.",
            ["3", "6", "9", "12", "15"],
            "3, 6, 9, 12, 15: these are the 3 times table.",
            "multiplication-facts",
            0,
        ),
        _sequence(
            "e2",
            "Count back by 5. Start at 25.",
            ["25", "20", "15", "10", "5"],
            "25, 20, 15, 10, 5: each number is 5 less than the one before.",
            "patterns",
            2,
        ),
        _sequence(
            "e3",
            "Each number doubles. Start at 2.",
            ["2", "4", "8", "16", "32"],
            "2, 4, 8, 16, 32: each number is the last one added to itself.",
            "patterns",
            4,
        ),
        _sequence(
            "e4",
            "Order the numbers from the smallest to the biggest.",
            ["14", "19", "23", "31", "40"],
            "14, 19, 23, 31, 40: compare the tens first, then the ones.",
            "comparing-and-ordering-numbers",
            3,
        ),
        _sequence(
            "e5",
            "Add 4 each time. Start at 4.",
            ["4", "8", "12", "16", "20"],
            "4, 8, 12, 16, 20: these are the 4 times table.",
            "multiplication-facts",
            1,
        ),
    ]
    bands = {}
    for band, letters, variants, hints in (
        (SPROUT, "abc", sprout, ["Start with the post that has the fewest.", "Count out loud."]),
        (
            PATHFINDER,
            "abcd",
            pathfinder,
            ["Find the first number, then look for the next one.", "Say the numbers out loud."],
        ),
        (
            EXPLORER,
            "abcde",
            explorer,
            ["Find the rule from the first two numbers.", "Check each step with the rule."],
        ),
    ):
        entities = {letter: posts[letter] for letter in letters}
        bands[band] = _band("PATH", "MATHEMATICS", "patterns", entities, variants, hints)
    return _body(
        STONES_PUZZLE_ID, "ORDER_SEQUENCE", "The Number Stones", [], layout.K["stones"], None, bands
    )


# --- L2: the pattern pads ---------------------------------------------------------------------

PAD_SYMBOLS = ["square", "diamond", "hexagon"]


def _pads(labels: list[str]) -> list[tuple]:
    return [
        (letter, label, PAD_SYMBOLS[i])
        for i, (letter, label) in enumerate(zip("abc", labels, strict=True))
    ]


def _pattern_pads() -> dict:
    sprout = [
        choose(
            "s1",
            "Star, moon, star, moon. What comes next?",
            [("a", "Star", "star"), ("b", "Circle", "circle"), ("c", "Heart", "heart")],
            "a",
            "Star, moon, star, moon, star! The pattern goes round again.",
            "patterns",
        ),
        choose(
            "s2",
            "Circle, square, circle, square. What comes next?",
            [("a", "Triangle", "triangle"), ("b", "Circle", "circle"), ("c", "Star", "star")],
            "b",
            "Circle, square, circle, square, circle! You found the pattern.",
            "patterns",
        ),
        choose(
            "s3",
            "One dot, two dots, three dots. What comes next?",
            _pads(["Two dots", "Five dots", "Four dots"]),
            "c",
            "One, two, three, four! Each pad has one more dot.",
            "counting-sets",
        ),
        choose(
            "s4",
            "Heart, star, heart, star. What comes next?",
            [("a", "Moon", "moon"), ("b", "Heart", "heart"), ("c", "Star", "star")],
            "b",
            "Heart, star, heart, star, heart! The pattern goes round again.",
            "patterns",
        ),
        choose(
            "s5",
            "One dot, two dots, one dot, two dots. What comes next?",
            _pads(["One dot", "Three dots", "Two dots"]),
            "a",
            "One, two, one, two, one! The pattern goes round again.",
            "patterns",
        ),
    ]
    pathfinder = [
        choose(
            "p1",
            "2, 4, 6. What comes next?",
            _pads(["7", "9", "8"]),
            "c",
            "2, 4, 6, 8: count on by twos.",
            "patterns",
        ),
        choose(
            "p2",
            "10, 20, 30. What comes next?",
            _pads(["40", "31", "50"]),
            "a",
            "10, 20, 30, 40: count on by tens.",
            "patterns",
        ),
        choose(
            "p3",
            "5, 10, 15. What comes next?",
            _pads(["16", "20", "25"]),
            "b",
            "5, 10, 15, 20: count on by fives.",
            "patterns",
        ),
        choose(
            "p4",
            "20, 30, 40. What comes next?",
            _pads(["41", "60", "50"]),
            "c",
            "20, 30, 40, 50: count on by tens.",
            "patterns",
        ),
        choose(
            "p5",
            "9, 8, 7. What comes next?",
            _pads(["6", "10", "5"]),
            "a",
            "9, 8, 7, 6: count back by ones.",
            "patterns",
        ),
    ]
    explorer = [
        choose(
            "e1",
            "3, 6, 9, 12. What comes next?",
            _pads(["13", "16", "15"]),
            "c",
            "3, 6, 9, 12, 15: the 3 times table.",
            "multiplication-facts",
        ),
        choose(
            "e2",
            "4, 8, 12, 16. What comes next?",
            _pads(["20", "18", "24"]),
            "a",
            "4, 8, 12, 16, 20: the 4 times table.",
            "multiplication-facts",
        ),
        choose(
            "e3",
            "1, 2, 4, 8. What comes next?",
            _pads(["10", "16", "12"]),
            "b",
            "1, 2, 4, 8, 16: each number doubles.",
            "patterns",
        ),
        choose(
            "e4",
            "6, 12, 18, 24. What comes next?",
            _pads(["28", "30", "36"]),
            "b",
            "6, 12, 18, 24, 30: the 6 times table.",
            "multiplication-facts",
        ),
        choose(
            "e5",
            "100, 90, 80, 70. What comes next?",
            _pads(["60", "50", "65"]),
            "a",
            "100, 90, 80, 70, 60: count back by tens.",
            "patterns",
        ),
    ]
    hints = {
        SPROUT: ["Say the pattern out loud.", "What came after the last one before?"],
        PATHFINDER: ["How much bigger is each number?", "Add that to the last number."],
        EXPLORER: ["Find the rule from the first two numbers.", "Check it with the next pair."],
    }
    bands = {
        band: _band("CARDS", "MATHEMATICS", "patterns", dict(layout.PAD_IDS), variants, hints[band])
        for band, variants in ((SPROUT, sprout), (PATHFINDER, pathfinder), (EXPLORER, explorer))
    }
    return _body(
        PADS_PUZZLE_ID,
        "CHOOSE_ANSWER",
        "The Pattern Pads",
        [layout.K["stones"]],
        layout.K["pads"],
        None,
        bands,
    )


# --- L3: the grotto bells ---------------------------------------------------------------------


def _bells() -> dict:
    sprout = [
        _sequence(
            "s1",
            "Ring the bells in order: one dot, then two dots, then three dots.",
            ["One dot", "Two dots", "Three dots"],
            "Ding, ding, ding! One, two, three.",
            "counting-sets",
            1,
            "abc",
        ),
        _sequence(
            "s2",
            "Ring the bells from the smallest coconut to the biggest.",
            ["Small coconut", "Middle coconut", "Big coconut"],
            "Small, then middle, then big. You put them in order of size.",
            "comparing-lengths",
            2,
            "abc",
        ),
        _sequence(
            "s3",
            "Ring the bells from the fewest shells to the most shells.",
            ["1 shell", "2 shells", "3 shells"],
            "1 shell, then 2, then 3. Each bell has one more shell.",
            "counting-sets",
            0,
            "abc",
        ),
        _sequence(
            "s4",
            "Ring the bells from the shortest fish to the longest fish.",
            ["Short fish", "Middle fish", "Long fish"],
            "Short, then middle, then long. You put them in order of length.",
            "comparing-lengths",
            1,
            "abc",
        ),
        _sequence(
            "s5",
            "Ring the bells from the fewest stars to the most stars.",
            ["1 star", "2 stars", "3 stars"],
            "1 star, then 2, then 3. Each bell has one more star.",
            "counting-sets",
            2,
            "abc",
        ),
    ]
    pathfinder = [
        _sequence(
            "p1",
            "Count back from 5. Ring the bells in order.",
            ["5", "4", "3"],
            "5, 4, 3: counting back takes one away each time.",
            "comparing-and-ordering-numbers",
            1,
            "abc",
        ),
        _sequence(
            "p2",
            "Count by fives. Ring the bells in order.",
            ["5", "10", "15"],
            "5, 10, 15: each bell is 5 more.",
            "patterns",
            2,
            "abc",
        ),
        _sequence(
            "p3",
            "Ring the numbers from the smallest to the biggest.",
            ["6", "11", "17"],
            "6 is smallest, then 11, and 17 is biggest.",
            "comparing-and-ordering-numbers",
            0,
            "abc",
        ),
        _sequence(
            "p4",
            "Count back by tens. Start at 30. Ring the bells in order.",
            ["30", "20", "10"],
            "30, 20, 10: each bell is 10 less.",
            "patterns",
            2,
            "abc",
        ),
        _sequence(
            "p5",
            "Ring the numbers from the biggest to the smallest.",
            ["14", "9", "3"],
            "14 is biggest, then 9, and 3 is smallest.",
            "comparing-and-ordering-numbers",
            1,
            "abc",
        ),
    ]
    explorer = [
        _sequence(
            "e1",
            "Ring the 4 times table in order. Start at 4.",
            ["4", "8", "12"],
            "4, 8, 12: one four, two fours, three fours.",
            "multiplication-facts",
            2,
            "abc",
        ),
        _sequence(
            "e2",
            "Ring the 6 times table in order. Start at 6.",
            ["6", "12", "18"],
            "6, 12, 18: one six, two sixes, three sixes.",
            "multiplication-facts",
            1,
            "abc",
        ),
        _sequence(
            "e3",
            "Ring the numbers from the biggest to the smallest.",
            ["45", "32", "27"],
            "45 is biggest, then 32, and 27 is smallest.",
            "comparing-and-ordering-numbers",
            0,
            "abc",
        ),
        _sequence(
            "e4",
            "Ring the 7 times table in order. Start at 7.",
            ["7", "14", "21"],
            "7, 14, 21: one seven, two sevens, three sevens.",
            "multiplication-facts",
            0,
            "abc",
        ),
        _sequence(
            "e5",
            "Ring the numbers from the smallest to the biggest.",
            ["58", "63", "71"],
            "58 is smallest, then 63, and 71 is biggest.",
            "comparing-and-ordering-numbers",
            2,
            "abc",
        ),
    ]
    hints = {
        SPROUT: ["Start with the bell that has the fewest.", "Count out loud as you ring."],
        PATHFINDER: ["Find the first number, then the next one.", "Say each number as you ring."],
        EXPLORER: ["Count in steps of the number.", "Check each bell with the rule."],
    }
    bands = {
        band: _band(
            "SWITCHES", "MATHEMATICS", "patterns", dict(layout.BELL_IDS), variants, hints[band]
        )
        for band, variants in ((SPROUT, sprout), (PATHFINDER, pathfinder), (EXPLORER, explorer))
    }
    return _body(
        BELLS_PUZZLE_ID,
        "ORDER_SEQUENCE",
        "The Grotto Bells",
        [layout.K["pads"]],
        layout.K["chest"],
        CHEST_REWARD_RULE_ID,
        bands,
    )


def puzzle_rows() -> list[tuple[str, str, list[str], dict]]:
    """(puzzle id, kind, entity ids, body) in story order."""
    rows = []
    for body, entities in (
        (_stones(), list(layout.POST_IDS.values())),
        (_pattern_pads(), list(layout.PAD_IDS.values())),
        (_bells(), list(layout.BELL_IDS.values())),
    ):
        rows.append((body["puzzleId"], body["kind"], entities, body))
    return rows
