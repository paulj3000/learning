"""The Garden of Scattered Letters' four puzzles (vertical slice §7): existing kinds, per band,
literacy, kind and safe.

No database for these: shape, symbols, skills and copy. The server rules themselves run when the
seed records each body as a published revision (`test_castle_gardens_play.py`).
"""

import json
from pathlib import Path

import pytest

from apps.regions import castle_gardens_content as content
from apps.regions import castle_gardens_layout as layout
from apps.regions.puzzles import MAX_LABEL, MAX_VARIANTS, SYMBOLS

BANDS = ("SPROUT", "PATHFINDER", "EXPLORER")
EXPORT = Path(__file__).resolve().parents[4] / "content" / "exported"
ROWS = content.puzzle_rows()


def _catalog_objectives() -> set[str]:
    data = json.loads((EXPORT / "adventures.json").read_text())
    return {row["code"] for row in data["learningObjectives"]}


def test_four_puzzles_in_story_order_on_existing_kinds_and_presentations():
    assert [(r[0], r[1]) for r in ROWS] == [
        ("garden-flower-gate", "CHOOSE_ANSWER"),
        ("garden-letter-leap", "ORDER_SEQUENCE"),
        ("garden-word-blocks", "CHOOSE_ANSWER"),
        ("garden-missing-page", "ORDER_SEQUENCE"),
    ]
    presentations = [{b["presentation"] for b in r[3]["ageBands"].values()} for r in ROWS]
    assert presentations == [{"PLATFORMS"}, {"PATH"}, {"CARDS"}, {"STORY"}]


def test_each_puzzle_waits_for_the_one_before_and_opens_the_next_hedge():
    gate, leap, blocks, page = (r[3] for r in ROWS)
    assert gate["requiresChangeKeys"] == []
    assert leap["requiresChangeKeys"] == [layout.K["gate"]]
    assert blocks["requiresChangeKeys"] == [layout.K["bridge"]]
    assert page["requiresChangeKeys"] == [layout.K["bloom"]]
    assert [r[3]["worldChangeKey"] for r in ROWS] == [
        "GARDEN_GATE_OPENED",
        "GARDEN_BRIDGE_RAISED",
        "GARDEN_TERRACE_BLOOMED",
        "GARDEN_PAGE_RESTORED",
    ]
    # Decision CD-9 (recommended): no keepsake; the restored page is the reward.
    assert all(r[3]["rewardRuleId"] is None for r in ROWS)


@pytest.mark.parametrize("row", ROWS, ids=[r[0] for r in ROWS])
def test_every_band_has_variants_hints_symbols_and_readable_labels(row):
    _pid, kind, entity_ids, body = row
    assert set(body["ageBands"]) == set(BANDS)
    for band in BANDS:
        params = body["ageBands"][band]
        assert params["subject"] == "LITERACY"
        assert 3 <= len(params["variants"]) <= min(4, MAX_VARIANTS), band
        assert 1 <= len(params["hints"]) <= 4
        entities = params.get("optionEntities") or params.get("itemEntities")
        assert set(entities.values()) <= set(entity_ids)
        for variant in params["variants"]:
            choices = variant.get("options") or variant.get("items")
            assert {c["id"] for c in choices} == set(entities), (band, variant["id"])
            assert len({c["symbol"] for c in choices}) == len(choices)  # never colour alone
            for choice in choices:
                assert choice["symbol"] in SYMBOLS
                assert 0 < len(choice["label"]) <= MAX_LABEL
            assert len({c["label"] for c in choices}) == len(choices)
            if kind == "ORDER_SEQUENCE":
                assert sorted(variant["answer"]) == sorted(entities)
            else:
                assert variant["answer"] in entities


def test_band_sizes_match_the_design():
    sizes = {
        r[0]: [
            len(r[3]["ageBands"][b].get("optionEntities") or r[3]["ageBands"][b]["itemEntities"])
            for b in BANDS
        ]
        for r in ROWS
    }
    assert sizes == {
        "garden-flower-gate": [3, 3, 3],
        "garden-letter-leap": [3, 3, 4],
        "garden-word-blocks": [3, 3, 3],
        "garden-missing-page": [3, 3, 4],
    }


def test_letter_leap_spells_the_word_its_prompt_names():
    leap = ROWS[1][3]["ageBands"]
    for band in ("PATHFINDER", "EXPLORER"):
        for variant in leap[band]["variants"]:
            labels = {i["id"]: i["label"] for i in variant["items"]}
            word = "".join(labels[i] for i in variant["answer"]).lower()
            assert f"spell {word}." in variant["prompt"].lower(), variant["id"]
            assert len(set(word)) == len(word)  # no repeated letter: each stone is one letter


def test_no_order_variant_repeats_a_label():
    """LAI 06: the grader compares item ids, so two identical tiles (the O's in "moon") placed
    right by eye could be graded wrong. Keeps a later admin edit from adding such a word."""
    for _pid, kind, _e, body in ROWS:
        if kind != "ORDER_SEQUENCE":
            continue
        for band in BANDS:
            for variant in body["ageBands"][band]["variants"]:
                labels = [item["label"].lower() for item in variant["items"]]
                assert len(set(labels)) == len(labels), (band, variant["id"], labels)


def test_the_right_path_zig_zags_differently_across_variants():
    leap = ROWS[1][3]["ageBands"]["PATHFINDER"]["variants"]
    assert len({tuple(v["answer"]) for v in leap}) >= 3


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
