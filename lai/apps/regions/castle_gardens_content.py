"""The Garden of Scattered Letters' four literacy interactions (vertical slice §7), as 3D Area
puzzles.

Authored content (ADR-047): these bodies are the puzzles' first published revisions (origin SEED);
staff then edit them in Django Admin, and a re-seed never overwrites an edit. Graded on the server
by the existing kinds; nothing here is a new kind or a new grader.

| # | Kind | Played by | Accessible route |
|---|---|---|---|
| L1 | CHOOSE_ANSWER PLATFORMS | standing on a flower plate (LAND) | the flower's post |
| L2 | ORDER_SEQUENCE PATH | landing on the lily stones in order (LAND) | the walkway posts |
| L3 | CHOOSE_ANSWER CARDS | a head bump under a word block (BUMP, see the layout) | the lectern |
| L4 | ORDER_SEQUENCE STORY | standing on the page plates in order (LAND) | the page posts |

Skills are the interim existing catalog skills (learning design §2); LAI 06 maps them to the new
literacy skills once the owner approves them (CD-6). The letter or word is the option's `label`,
which the target's face shows and narration reads (LAI 06, #175 Q2: no glyph field is needed).
Every option keeps a distinct `symbol` too. Within an ORDER_SEQUENCE a distractor is a decoy
platform, never an item (the grader compares a full permutation). Prompts are short and readable
aloud; no em dashes.
"""

from __future__ import annotations

from apps.users.models import AgeBand

from . import castle_gardens_layout as layout
from .treasure_cove_stages import choose, dealt, order

SPROUT, PATHFINDER, EXPLORER = AgeBand.SPROUT, AgeBand.PATHFINDER, AgeBand.EXPLORER

FLOWER_GATE_ID = "garden-flower-gate"
LETTER_LEAP_ID = "garden-letter-leap"
WORD_BLOCKS_ID = "garden-word-blocks"
MISSING_PAGE_ID = "garden-missing-page"
PUZZLE_IDS = (FLOWER_GATE_ID, LETTER_LEAP_ID, WORD_BLOCKS_ID, MISSING_PAGE_ID)

SUBJECT = "LITERACY"
THREE_SYMBOLS = ("circle", "square", "triangle")


def _band(presentation, skill, entities, variants, hints) -> dict:
    key = "optionEntities" if "options" in variants[0] else "itemEntities"
    return {
        "presentation": presentation,
        "subject": SUBJECT,
        "skill": skill,
        key: entities,
        "variants": variants,
        "hints": hints,
        "hintAfterAttempts": 2,
    }


def _body(puzzle_id, kind, title, requires, change_key, bands) -> dict:
    return {
        "puzzleId": puzzle_id,
        "kind": kind,
        "title": title,
        "requiresChangeKeys": list(requires),
        "worldChangeKey": change_key,
        # Decision CD-9 (recommended): no keepsake in the slice; the restored page is the reward.
        "rewardRuleId": None,
        "ageBands": bands,
    }


def _three(labels: list[str], symbols=THREE_SYMBOLS) -> list[tuple]:
    return [
        (letter, label, symbols[i])
        for i, (letter, label) in enumerate(zip("abc", labels, strict=True))
    ]


def _sequence(vid, prompt, labels, explanation, skill, shift, letters):
    items, answer = dealt(labels, letters[: len(labels)], shift)
    return order(vid, prompt, items, answer, explanation, skill)


# --- L1: the Flower Gate --------------------------------------------------------------------


def _flower_gate() -> dict:
    sprout = [
        choose(
            "s1",
            "The gate shows the letter S. Stand on the flower with the same letter.",
            _three(["S", "M", "O"]),
            "a",
            "S and S match! The vines curl into an S and the gate swings open.",
            "classification",
        ),
        choose(
            "s2",
            "The gate shows the letter B. Stand on the flower with the same letter.",
            _three(["D", "B", "P"], ("star", "heart", "moon")),
            "b",
            "B and B match! Look how the B has two round bumps.",
            "classification",
        ),
        choose(
            "s3",
            "The gate shows the letter T. Stand on the flower with the same letter.",
            _three(["L", "F", "T"], ("diamond", "hexagon", "star")),
            "c",
            "T and T match! A T is a tall line with a hat on top.",
            "classification",
        ),
    ]
    pathfinder = [
        choose(
            "p1",
            "Which flower starts like sun? Sss, sun.",
            _three(["S", "M", "B"]),
            "a",
            "Sun starts with the sound sss, and that is the letter S.",
            "phonemic-awareness",
        ),
        choose(
            "p2",
            "Which flower starts like bee? Buh, bee.",
            _three(["P", "B", "D"], ("star", "heart", "moon")),
            "b",
            "Bee starts with the sound buh, and that is the letter B.",
            "phonemic-awareness",
        ),
        choose(
            "p3",
            "Which flower starts like moon? Mmm, moon.",
            _three(["N", "W", "M"], ("diamond", "hexagon", "star")),
            "c",
            "Moon starts with the sound mmm, and that is the letter M.",
            "phonemic-awareness",
        ),
    ]
    explorer = [
        choose(
            "e1",
            "The word is sun, the sun in the sky. Which letter is missing: S, gap, N?",
            _three(["U", "A", "I"]),
            "a",
            "S, U, N spells sun. The middle sound is uh.",
            "phonemic-awareness",
        ),
        choose(
            "e2",
            "The word is cup, a cup you drink from. Which letter is missing: C, gap, P?",
            _three(["O", "U", "A"], ("star", "heart", "moon")),
            "b",
            "C, U, P spells cup. The middle sound is uh.",
            "phonemic-awareness",
        ),
        choose(
            "e3",
            "The word is pig, a pink pig. Which letter is missing: P, gap, G?",
            _three(["E", "U", "I"], ("diamond", "hexagon", "star")),
            "c",
            "P, I, G spells pig. The middle sound is ih.",
            "phonemic-awareness",
        ),
    ]
    hints = {
        SPROUT: ["Look at the letter on the gate.", "Find the flower that looks just the same."],
        PATHFINDER: ["Say the word slowly.", "Listen to the very first sound."],
        EXPLORER: ["Say the word slowly.", "Listen to the sound in the middle."],
    }
    bands = {
        band: _band("PLATFORMS", skill, dict(layout.FLOWER_POST_IDS), variants, hints[band])
        for band, skill, variants in (
            (SPROUT, "classification", sprout),
            (PATHFINDER, "phonemic-awareness", pathfinder),
            (EXPLORER, "phonemic-awareness", explorer),
        )
    }
    return _body(FLOWER_GATE_ID, "CHOOSE_ANSWER", "The Flower Gate", [], layout.K["gate"], bands)


# --- L2: Letter Leap ------------------------------------------------------------------------


def _letter_leap() -> dict:
    sprout = [
        _sequence(
            "s1",
            "Hop the stones in the order a flower grows: seed, then sprout, then flower.",
            ["Seed", "Sprout", "Flower"],
            "Seed, sprout, flower! That is how Mo's flowers grow.",
            "sequencing",
            0,
            "abc",
        ),
        _sequence(
            "s2",
            "Hop the stones in the order a butterfly grows: egg, then caterpillar, then butterfly.",
            ["Egg", "Caterpillar", "Butterfly"],
            "Egg, caterpillar, butterfly! Off it flutters over the pond.",
            "sequencing",
            1,
            "abc",
        ),
        _sequence(
            "s3",
            "Hop the stones from the smallest pot to the biggest pot.",
            ["Small pot", "Middle pot", "Big pot"],
            "Small, middle, big. You put the pots in order.",
            "sequencing",
            2,
            "abc",
        ),
    ]
    pathfinder = [
        _sequence(
            "p1",
            "Spell sun. Hop the letters in order.",
            ["S", "U", "N"],
            "S, U, N spells sun. The letters lift up and make a bridge!",
            "phonemic-awareness",
            0,
            "abc",
        ),
        _sequence(
            "p2",
            "Spell cat. Hop the letters in order.",
            ["C", "A", "T"],
            "C, A, T spells cat. Every sound has its letter.",
            "phonemic-awareness",
            1,
            "abc",
        ),
        _sequence(
            "p3",
            "Spell hen. Hop the letters in order.",
            ["H", "E", "N"],
            "H, E, N spells hen. Cluck cluck!",
            "phonemic-awareness",
            2,
            "abc",
        ),
        _sequence(
            "p4",
            "Spell bug. Hop the letters in order.",
            ["B", "U", "G"],
            "B, U, G spells bug. A little garden bug!",
            "phonemic-awareness",
            1,
            "abc",
        ),
    ]
    explorer = [
        _sequence(
            "e1",
            "Spell ship. Sh is two letters that make one sound.",
            ["S", "H", "I", "P"],
            "S, H, I, P spells ship. S and H together say sh.",
            "phonemic-awareness",
            0,
            "abcd",
        ),
        _sequence(
            "e2",
            "Spell fish. Listen for the sh at the end.",
            ["F", "I", "S", "H"],
            "F, I, S, H spells fish. The sh sound comes last.",
            "phonemic-awareness",
            1,
            "abcd",
        ),
        _sequence(
            "e3",
            "Spell chin. Ch is two letters that make one sound.",
            ["C", "H", "I", "N"],
            "C, H, I, N spells chin. C and H together say ch.",
            "phonemic-awareness",
            2,
            "abcd",
        ),
        _sequence(
            "e4",
            "Spell moth. Th is two letters that make one sound.",
            ["M", "O", "T", "H"],
            "M, O, T, H spells moth. T and H together say th.",
            "phonemic-awareness",
            3,
            "abcd",
        ),
    ]
    posts = layout.STONE_POST_IDS
    bands = {}
    for band, letters, skill, variants, hints in (
        (
            SPROUT,
            "abc",
            "sequencing",
            sprout,
            ["What comes first?", "What comes next?"],
        ),
        (
            PATHFINDER,
            "abc",
            "phonemic-awareness",
            pathfinder,
            ["Say the word slowly.", "Which sound do you hear first?"],
        ),
        (
            EXPLORER,
            "abcd",
            "phonemic-awareness",
            explorer,
            ["Say the word slowly.", "Two letters can make one sound."],
        ),
    ):
        entities = {letter: posts[letter] for letter in letters}
        bands[band] = _band("PATH", skill, entities, variants, hints)
    return _body(
        LETTER_LEAP_ID,
        "ORDER_SEQUENCE",
        "Letter Leap",
        [layout.K["gate"]],
        layout.K["bridge"],
        bands,
    )


# --- L3: the Word Blocks --------------------------------------------------------------------


def _word_blocks() -> dict:
    sprout = [
        choose(
            "s1",
            "Mo needs the watering can. Find the watering can block.",
            _three(["Watering can", "Spade", "Flower pot"]),
            "a",
            "The watering can! Now the flowers can have a drink.",
            "vocabulary",
        ),
        choose(
            "s2",
            "Mo needs the spade to dig. Find the spade block.",
            _three(["Rake", "Spade", "Basket"], ("star", "heart", "moon")),
            "b",
            "The spade! A spade digs holes for new seeds.",
            "vocabulary",
        ),
        choose(
            "s3",
            "Mo needs the wheelbarrow. Find the wheelbarrow block.",
            _three(["Bucket", "Gloves", "Wheelbarrow"], ("diamond", "hexagon", "star")),
            "c",
            "The wheelbarrow! It carries heavy things on one wheel.",
            "vocabulary",
        ),
    ]
    pathfinder = [
        choose(
            "p1",
            "Which word rhymes with cat?",
            _three(["hat", "dog", "cup"]),
            "a",
            "Cat and hat both end with at. They rhyme!",
            "phonemic-awareness",
        ),
        choose(
            "p2",
            "Which word rhymes with bee?",
            _three(["bug", "tree", "sun"], ("star", "heart", "moon")),
            "b",
            "Bee and tree both end with ee. They rhyme!",
            "phonemic-awareness",
        ),
        choose(
            "p3",
            "Which word rhymes with frog?",
            _three(["pond", "leaf", "log"], ("diamond", "hexagon", "star")),
            "c",
            "Frog and log both end with og. They rhyme!",
            "phonemic-awareness",
        ),
    ]
    explorer = [
        choose(
            "e1",
            "The frog, gap, over the log. Which doing word fits?",
            _three(["jumps", "green", "pond"]),
            "a",
            "The frog jumps over the log. Jumps is the doing word.",
            "vocabulary",
        ),
        choose(
            "e2",
            "The bee, gap, from flower to flower. Which doing word fits?",
            _three(["yellow", "flies", "honey"], ("star", "heart", "moon")),
            "b",
            "The bee flies from flower to flower. Flies is the doing word.",
            "vocabulary",
        ),
        choose(
            "e3",
            "Mo, gap, the roses every morning. Which doing word fits?",
            _three(["garden", "red", "waters"], ("diamond", "hexagon", "star")),
            "c",
            "Mo waters the roses every morning. Waters is the doing word.",
            "vocabulary",
        ),
    ]
    hints = {
        SPROUT: ["Listen to the word Mo says.", "Look at each block's picture name."],
        PATHFINDER: ["Say each word out loud.", "Listen to how the words end."],
        EXPLORER: ["Read the sentence with each word.", "A doing word is something you can do."],
    }
    bands = {
        band: _band("CARDS", skill, dict(layout.WORD_LECTERN_IDS), variants, hints[band])
        for band, skill, variants in (
            (SPROUT, "vocabulary", sprout),
            (PATHFINDER, "phonemic-awareness", pathfinder),
            (EXPLORER, "vocabulary", explorer),
        )
    }
    return _body(
        WORD_BLOCKS_ID,
        "CHOOSE_ANSWER",
        "The Word Blocks",
        [layout.K["bridge"]],
        layout.K["bloom"],
        bands,
    )


# --- L4: the Missing Page -------------------------------------------------------------------


def _missing_page() -> dict:
    sprout = [
        _sequence(
            "s1",
            "Put the garden story in order. Stand on what happened first.",
            ["Plant a seed", "Rain falls", "A flower grows"],
            "First the seed, then the rain, then the flower. The page is mended!",
            "sequencing",
            0,
            "abc",
        ),
        _sequence(
            "s2",
            "Put the bird story in order. Stand on what happened first.",
            ["Build a nest", "Lay an egg", "A chick hatches"],
            "Nest, egg, chick. You told the story in order!",
            "sequencing",
            1,
            "abc",
        ),
        _sequence(
            "s3",
            "Put the apple story in order. Stand on what happened first.",
            ["Pick an apple", "Wash the apple", "Eat the apple"],
            "Pick it, wash it, eat it. Crunch!",
            "sequencing",
            2,
            "abc",
        ),
    ]
    pathfinder = [
        _sequence(
            "p1",
            "Put the sentences in story order.",
            ["Mo planted a seed.", "The rain came down.", "A red rose grew."],
            "Mo planted, the rain came, the rose grew. The page flies home!",
            "sequencing",
            0,
            "abc",
        ),
        _sequence(
            "p2",
            "Put the sentences in story order.",
            ["The cat saw a ball.", "The cat ran to it.", "The cat had a nap."],
            "The cat saw the ball, ran to it, then had a nap.",
            "sequencing",
            1,
            "abc",
        ),
        _sequence(
            "p3",
            "Put the sentences in story order.",
            ["Tom dug a hole.", "He put in a bulb.", "A tulip came up."],
            "Dig, plant, grow. That is how a tulip comes up.",
            "sequencing",
            2,
            "abc",
        ),
    ]
    explorer = [
        _sequence(
            "e1",
            "Put the garden story in order.",
            [
                "The Inkstorm blew the letters away.",
                "The flowers forgot their names.",
                "An apprentice spelled them again.",
                "The garden bloomed once more.",
            ],
            "Storm, forgetting, spelling, blooming. You put the whole page back together!",
            "reading-comprehension",
            0,
            "abcd",
        ),
        _sequence(
            "e2",
            "Put the story in order.",
            [
                "A snail wanted to see the castle.",
                "It set off up the garden path.",
                "It slid slowly all day long.",
                "At sunset it reached the castle door.",
            ],
            "The snail wanted, set off, slid all day and arrived. Slow and steady!",
            "reading-comprehension",
            1,
            "abcd",
        ),
        _sequence(
            "e3",
            "Put the story in order.",
            [
                "Mo found a tiny lost key.",
                "She looked for the right lock.",
                "The key fit the old shed door.",
                "Inside were seeds for the spring.",
            ],
            "Found, looked, fit, discovered. Each sentence leads to the next.",
            "reading-comprehension",
            2,
            "abcd",
        ),
    ]
    posts = layout.PAGE_POST_IDS
    bands = {}
    for band, letters, skill, variants, hints in (
        (
            SPROUT,
            "abc",
            "sequencing",
            sprout,
            ["What happened first?", "What happened at the end?"],
        ),
        (
            PATHFINDER,
            "abc",
            "sequencing",
            pathfinder,
            ["Which sentence starts the story?", "What happened next?"],
        ),
        (
            EXPLORER,
            "abcd",
            "reading-comprehension",
            explorer,
            ["Which sentence starts the story?", "Which sentence could only come at the end?"],
        ),
    ):
        entities = {letter: posts[letter] for letter in letters}
        bands[band] = _band("STORY", skill, entities, variants, hints)
    return _body(
        MISSING_PAGE_ID,
        "ORDER_SEQUENCE",
        "The Missing Page",
        [layout.K["bloom"]],
        layout.K["page"],
        bands,
    )


def puzzle_rows() -> list[tuple[str, str, list[str], dict]]:
    """(puzzle id, kind, entity ids, body) in story order."""
    rows = []
    for body, entities in (
        (_flower_gate(), list(layout.FLOWER_POST_IDS.values())),
        (_letter_leap(), list(layout.STONE_POST_IDS.values())),
        (_word_blocks(), list(layout.WORD_LECTERN_IDS.values())),
        (_missing_page(), list(layout.PAGE_POST_IDS.values())),
    ):
        rows.append((body["puzzleId"], body["kind"], entities, body))
    return rows
