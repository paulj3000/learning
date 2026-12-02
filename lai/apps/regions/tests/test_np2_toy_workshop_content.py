"""The Great Toy Workshop's four puzzles (learning design section 4.1): existing kinds, per band,
kind and safe.

No database for these: shape, symbols, skills and copy. The server rules themselves run when the
seed records each body as a published revision (`test_np2_toy_workshop_play.py`).
"""

import json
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
