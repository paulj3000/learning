"""Crocodile Creek's three puzzles (design section 7): existing kinds, per band, kind and safe.

No database for these: shape, symbols, skills and copy. The server rules themselves run when the
seed records each body as a published revision (`test_crocodile_creek_play.py`).
"""

import json
from pathlib import Path

import pytest

from apps.regions import crocodile_creek_content as content
from apps.regions import crocodile_creek_layout as layout
from apps.regions.puzzles import MAX_VARIANTS, SYMBOLS

BANDS = ("SPROUT", "PATHFINDER", "EXPLORER")
EXPORT = Path(__file__).resolve().parents[4] / "content" / "exported"


def _catalog_objectives() -> set[str]:
    data = json.loads((EXPORT / "adventures.json").read_text())
    return {row["code"] for row in data["learningObjectives"]}


ROWS = content.puzzle_rows()


def test_three_puzzles_in_story_order_on_existing_kinds():
    assert [(r[0], r[1]) for r in ROWS] == [
        ("cc-number-stones", "ORDER_SEQUENCE"),
        ("cc-pattern-pads", "CHOOSE_ANSWER"),
        ("cc-grotto-bells", "ORDER_SEQUENCE"),
    ]
    stones, pads, bells = (r[3] for r in ROWS)
    assert stones["requiresChangeKeys"] == []
    assert pads["requiresChangeKeys"] == [layout.K["stones"]]
    assert bells["requiresChangeKeys"] == [layout.K["pads"]]
    assert bells["worldChangeKey"] == layout.K["chest"]
    assert bells["rewardRuleId"] == content.CHEST_REWARD_RULE_ID
    assert stones["rewardRuleId"] is None and pads["rewardRuleId"] is None


@pytest.mark.parametrize("row", ROWS, ids=[r[0] for r in ROWS])
def test_every_band_has_five_or_more_variants_hints_and_symbols(row):
    _pid, kind, entity_ids, body = row
    assert set(body["ageBands"]) == set(BANDS)
    for band in BANDS:
        params = body["ageBands"][band]
        # Replay variety (2026-12-04): at least five variants per band, ids unique, answers varied.
        assert 5 <= len(params["variants"]) <= MAX_VARIANTS, band
        assert len({v["id"] for v in params["variants"]}) == len(params["variants"]), band
        answers = [str(v["answer"]) for v in params["variants"]]
        assert len(set(answers)) > 1, band
        assert 1 <= len(params["hints"]) <= 4
        entities = params.get("optionEntities") or params.get("itemEntities")
        assert set(entities.values()) <= set(entity_ids)
        for variant in params["variants"]:
            choices = variant.get("options") or variant.get("items")
            assert {c["id"] for c in choices} == set(entities), (band, variant["id"])
            for choice in choices:
                assert choice["symbol"] in SYMBOLS, (band, variant["id"], choice)
            if kind == "ORDER_SEQUENCE":
                assert sorted(variant["answer"]) == sorted(entities)
            else:
                assert variant["answer"] in entities


def test_band_sizes_match_the_design():
    stones = ROWS[0][3]["ageBands"]
    assert [len(stones[b]["itemEntities"]) for b in BANDS] == [3, 4, 5]
    for row in ROWS[1:]:
        for band in BANDS:
            params = row[3]["ageBands"][band]
            assert len(params.get("optionEntities") or params.get("itemEntities")) == 3


def test_every_skill_is_a_catalog_objective():
    objectives = _catalog_objectives()
    for _pid, _kind, _e, body in ROWS:
        for band in BANDS:
            params = body["ageBands"][band]
            assert params["skill"] in objectives
            for variant in params["variants"]:
                assert variant["skill"] in objectives, (band, variant["id"], variant["skill"])


def test_copy_has_no_em_dash_and_fits_the_limits():
    for _pid, _kind, _e, body in ROWS:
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
