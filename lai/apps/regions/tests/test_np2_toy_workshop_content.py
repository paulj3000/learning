"""The Great Toy Workshop's four puzzles (learning design section 4.1): existing kinds, per band,
kind and safe.

No database for these: shape, symbols, skills and copy. The server rules themselves run when the
seed records each body as a published revision (`test_np2_toy_workshop_play.py`).
"""

import json
import re
from pathlib import Path

import pytest

from apps.regions import np2_toy_workshop_content as content
from apps.regions import np2_toy_workshop_layout as layout
from apps.regions.puzzles import MAX_VARIANTS, SYMBOLS

BANDS = ("SPROUT", "PATHFINDER", "EXPLORER")
EXPORT = Path(__file__).resolve().parents[4] / "content" / "exported"
# The objective codes the design names for the slice (the two new codes are not used).
EXPECTED_SKILLS = {
    "np2-ws-counter": {
        "SPROUT": "counting-sets",
        "PATHFINDER": "addition-within-ten",
        "EXPLORER": "multiplication-facts",
    },
    "np2-ws-sort": dict.fromkeys(BANDS, "classification"),
    "np2-ws-pattern": dict.fromkeys(BANDS, "patterns"),
    "np2-ws-build": {
        "SPROUT": "sequencing",
        "PATHFINDER": "following-instructions",
        "EXPLORER": "following-instructions",
    },
}


def _catalog_objectives() -> set[str]:
    data = json.loads((EXPORT / "adventures.json").read_text())
    return {row["code"] for row in data["learningObjectives"]}


ROWS = content.puzzle_rows()


def test_four_puzzles_in_story_order_on_existing_kinds():
    assert [(r[0], r[1]) for r in ROWS] == [
        ("np2-ws-counter", "CHOOSE_ANSWER"),
        ("np2-ws-sort", "CHOOSE_ANSWER"),
        ("np2-ws-pattern", "ORDER_SEQUENCE"),
        ("np2-ws-build", "ORDER_SEQUENCE"),
    ]
    counter, sort, pattern, build = (r[3] for r in ROWS)
    assert counter["requiresChangeKeys"] == []
    assert sort["requiresChangeKeys"] == [layout.K["counted"]]
    assert pattern["requiresChangeKeys"] == [layout.K["sorted"]]
    assert build["requiresChangeKeys"] == [layout.K["pattern"]]
    assert [r[3]["worldChangeKey"] for r in ROWS] == [
        layout.K["counted"],
        layout.K["sorted"],
        layout.K["pattern"],
        layout.K["running"],
    ]
    assert build["rewardRuleId"] == content.CHEST_REWARD_RULE_ID
    for body in (counter, sort, pattern):
        assert body["rewardRuleId"] is None


@pytest.mark.parametrize("row", ROWS, ids=[r[0] for r in ROWS])
def test_every_band_has_variants_hints_and_symbols(row):
    pid, kind, entity_ids, body = row
    assert set(body["ageBands"]) == set(BANDS)
    for band in BANDS:
        params = body["ageBands"][band]
        assert 3 <= len(params["variants"]) <= MAX_VARIANTS, band
        assert 1 <= len(params["hints"]) <= 4
        assert params["skill"] == EXPECTED_SKILLS[pid][band]
        entities = params.get("optionEntities") or params.get("itemEntities")
        assert set(entities.values()) <= set(entity_ids)
        for variant in params["variants"]:
            choices = variant.get("options") or variant.get("items")
            assert {c["id"] for c in choices} == set(entities), (band, variant["id"])
            labels = [c["label"] for c in choices]
            assert len(set(labels)) == len(labels), (band, variant["id"])
            for choice in choices:
                assert choice["symbol"] in SYMBOLS, (band, variant["id"], choice)
            if kind == "ORDER_SEQUENCE":
                assert sorted(variant["answer"]) == sorted(entities)
            else:
                assert variant["answer"] in entities


def test_band_sizes_match_the_design():
    sizes = {}
    for pid, _kind, _e, body in ROWS:
        for band in BANDS:
            params = body["ageBands"][band]
            sizes[(pid, band)] = len(params.get("optionEntities") or params.get("itemEntities"))
    assert [sizes[("np2-ws-counter", b)] for b in BANDS] == [3, 3, 3]
    assert [sizes[("np2-ws-sort", b)] for b in BANDS] == [2, 3, 3]
    assert [sizes[("np2-ws-pattern", b)] for b in BANDS] == [2, 3, 3]
    assert [sizes[("np2-ws-build", b)] for b in BANDS] == [3, 4, 4]


def test_the_right_answer_is_never_always_the_same_pad():
    for pid in ("np2-ws-counter", "np2-ws-sort"):
        body = next(r[3] for r in ROWS if r[0] == pid)
        for band in BANDS:
            answers = {v["answer"] for v in body["ageBands"][band]["variants"]}
            assert len(answers) >= 2, (pid, band)


def test_every_skill_is_a_catalog_objective():
    objectives = _catalog_objectives()
    for _pid, _kind, _e, body in ROWS:
        for band in BANDS:
            params = body["ageBands"][band]
            assert params["skill"] in objectives
            for variant in params["variants"]:
                assert variant["skill"] in objectives, (band, variant["id"], variant["skill"])
    # The two codes the owner approved on 2026-12-01 are LAI 06's catalog work and are not used.
    for _pid, _kind, _e, body in ROWS:
        assert "states-of-matter" not in json.dumps(body)
        assert "light-and-colour" not in json.dumps(body)


def test_copy_has_no_em_dash_and_fits_the_limits():
    for _pid, _kind, _e, body in ROWS:
        assert "—" not in body["title"]
        for band in BANDS:
            params = body["ageBands"][band]
            for hint in params["hints"]:
                assert "—" not in hint
            for variant in params["variants"]:
                for text in (variant["prompt"], variant["explanation"]):
                    assert "—" not in text and len(text) <= 200


def test_no_parameter_carries_dialogue():
    for _pid, _kind, _e, body in ROWS:
        for band in BANDS:
            assert not {"intro", "completeMessage", "scienceNote"} & set(body["ageBands"][band])


# --- the prompt never gives the answer away (NP2-02 review) ---

NUMBER_WORDS = "one two three four five six seven eight nine ten".split()


def _prompt_words(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def _variants(puzzle_id, band):
    body = next(r[3] for r in ROWS if r[0] == puzzle_id)
    return body["ageBands"][band]["variants"]


def _answer_label(variant) -> str:
    return next(o["label"] for o in variant["options"] if o["id"] == variant["answer"])


def test_a_sprout_counter_prompt_never_states_a_number():
    """The Sprout counts the toy shelf; a prompt that says the number would be matching a word."""
    for variant in _variants("np2-ws-counter", "SPROUT"):
        words = _prompt_words(variant["prompt"])
        assert not words & set(NUMBER_WORDS), variant["id"]
        assert not any(w.isdigit() for w in words), variant["id"]
        numeral = re.match(r"\d+", _answer_label(variant)).group()
        assert numeral not in words, variant["id"]


def test_no_counter_prompt_states_its_answer_in_any_band():
    for band in BANDS:
        for variant in _variants("np2-ws-counter", band):
            answer = re.match(r"\d+", _answer_label(variant)).group()
            words = _prompt_words(variant["prompt"])
            assert answer not in words, (band, variant["id"])
            if int(answer) <= len(NUMBER_WORDS):
                assert NUMBER_WORDS[int(answer) - 1] not in words, (band, variant["id"])


def test_a_pathfinder_counter_prompt_names_groups_on_the_shelf_not_numbers():
    for variant in _variants("np2-ws-counter", "PATHFINDER"):
        assert "toy shelf" in variant["prompt"]
        assert not any(w.isdigit() for w in _prompt_words(variant["prompt"])), variant["id"]


def test_the_counter_answers_equal_what_the_toy_shelf_holds():
    counts = {kind: count for kind, count, _x in layout.DISPLAY_GROUPS}
    plural = {f"{kind}s": kind for kind in counts}
    for band in ("SPROUT", "PATHFINDER"):
        for variant in _variants("np2-ws-counter", band):
            kinds = [plural[w] for w in _prompt_words(variant["prompt"]) if w in plural]
            assert kinds, variant["id"]
            assert int(re.match(r"\d+", _answer_label(variant)).group()) == sum(
                counts[k] for k in kinds
            ), (band, variant["id"])


def test_a_sprout_counter_pad_shows_its_number_as_a_numeral_and_dots():
    for variant in _variants("np2-ws-counter", "SPROUT"):
        for option in variant["options"]:
            numeral, dots = option["label"].split(" ")
            assert len(dots) == int(numeral) and set(dots) == {"●"}


def test_no_sort_option_repeats_the_toy_without_thought_except_the_sprout_match():
    """Sprouts match a colour and a shape (the objective). Pathfinders and Explorers must think:
    no option's words appear in the prompt, and when the colour is in the prompt it is shared by
    more than one option, so the second part of the rule decides."""
    for band in ("PATHFINDER", "EXPLORER"):
        for variant in _variants("np2-ws-sort", band):
            prompt = _prompt_words(variant["prompt"])
            labels = [o["label"] for o in variant["options"]]
            answer = _answer_label(variant)
            assert answer.lower() not in variant["prompt"].lower(), (band, variant["id"])
            for colour in ("red", "blue"):
                if colour in prompt:
                    assert sum(colour in label.lower() for label in labels) >= 2, variant["id"]


def test_a_sprout_build_prompt_does_not_list_the_order():
    """The Sprout works out which part goes first; the prompt does not name the parts."""
    for variant in _variants("np2-ws-build", "SPROUT"):
        words = _prompt_words(variant["prompt"])
        for item in variant["items"]:
            assert item["label"].lower() not in words, variant["id"]
