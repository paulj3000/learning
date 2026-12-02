"""Lava River Crossing's four puzzles (design section 7): existing kinds, every band, kind and safe.

No database for these: shape, symbols, skills, solvability and copy. The server rules themselves run
when the seed records each body as a published revision (`test_fp2_lava_river_play.py`).
"""

import json
from pathlib import Path

import pytest

from apps.regions import fp2_lava_river_content as content
from apps.regions import fp2_lava_river_layout as layout
from apps.regions import puzzles
from apps.regions.puzzles import MAX_VARIANTS, SYMBOLS, body_problems

BANDS = ("SPROUT", "PATHFINDER", "EXPLORER")
EXPORT = Path(__file__).resolve().parents[4] / "content" / "exported"
ROWS = content.puzzle_rows()
QUIZ = [r for r in ROWS if r[1] != "VALVE_SEQUENCE"]


def _catalog_objectives() -> set[str]:
    data = json.loads((EXPORT / "adventures.json").read_text())
    return {row["code"] for row in data["learningObjectives"]}


def test_four_puzzles_in_story_order_on_existing_kinds():
    assert [(r[0], r[1]) for r in ROWS] == [
        ("fp2-river-slab", "CHOOSE_ANSWER"),
        ("fp2-river-valves", "VALVE_SEQUENCE"),
        ("fp2-river-samples", "CHOOSE_ANSWER"),
        ("fp2-river-stones", "ORDER_SEQUENCE"),
    ]
    assert {r[1] for r in ROWS} <= set(puzzles.RULES)
    slab, valves, samples, stones = (r[3] for r in ROWS)
    k = layout.K
    assert [b["requiresChangeKeys"] for b in (slab, valves, samples, stones)] == [
        [],
        [k["slab"]],
        [k["steam"]],
        [k["samples"]],
    ]
    assert [b["worldChangeKey"] for b in (slab, valves, samples, stones)] == [
        k["slab"],
        k["steam"],
        k["samples"],
        k["safe"],
    ]
    assert stones["rewardRuleId"] == content.CHEST_REWARD_RULE_ID
    assert slab["rewardRuleId"] is valves["rewardRuleId"] is samples["rewardRuleId"] is None


@pytest.mark.parametrize("row", ROWS, ids=[r[0] for r in ROWS])
def test_every_body_passes_the_server_rules_for_every_band(row):
    _pid, kind, _entities, body = row
    assert body_problems(kind, body) == []
    assert set(body["ageBands"]) == set(BANDS)  # Sprout variants are authored (FP2-O4 is open)


@pytest.mark.parametrize("row", QUIZ, ids=[r[0] for r in QUIZ])
def test_every_band_has_variants_hints_and_symbols(row):
    _pid, kind, entity_ids, body = row
    for band in BANDS:
        params = body["ageBands"][band]
        assert 2 <= len(params["variants"]) <= min(4, MAX_VARIANTS), band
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
    slab, _v, samples, stones = (r[3]["ageBands"] for r in ROWS)
    assert [len(slab[b]["optionEntities"]) for b in BANDS] == [2, 3, 3]
    assert all(len(samples[b]["optionEntities"]) == 3 for b in BANDS)
    assert [len(stones[b]["itemEntities"]) for b in BANDS] == [3, 4, 5]


def test_explorers_slab_options_are_pairs_that_add_up_to_the_gap():
    """Each pair is one CHOOSE_ANSWER option (LAI 06, 2026-12-01); only one sums to the gap."""
    import re

    for variant in ROWS[0][3]["ageBands"]["EXPLORER"]["variants"]:
        gap = int(re.search(r"(\d+) m wide", variant["prompt"]).group(1))
        sums = {}
        for option in variant["options"]:
            a, b = (int(n) for n in re.findall(r"(\d+) m", option["label"]))
            sums[option["id"]] = a + b
        assert [oid for oid, total in sums.items() if total == gap] == [variant["answer"]]


def test_the_sprouts_have_a_valid_solved_and_a_wrong_path_for_every_puzzle():
    for pid, kind, _e, body in ROWS:
        params = body["ageBands"]["SPROUT"]
        if kind == "VALVE_SEQUENCE":
            order = puzzles.solve_valves(params)
            assert puzzles.grade(kind, params, {"sequence": order}) is True
            assert puzzles.grade(kind, params, {"sequence": []}) is False
            continue
        variant = params["variants"][0]
        if kind == "CHOOSE_ANSWER":
            ok = {"variantId": variant["id"], "choice": variant["answer"]}
            other = next(o["id"] for o in variant["options"] if o["id"] != variant["answer"])
            bad = {"variantId": variant["id"], "choice": other}
        else:
            ok = {"variantId": variant["id"], "order": variant["answer"]}
            bad = {"variantId": variant["id"], "order": list(reversed(variant["answer"]))}
        assert puzzles.grade(kind, params, ok) is True, pid
        assert puzzles.grade(kind, params, bad) is False, pid


@pytest.mark.parametrize("band", BANDS)
def test_the_valves_need_the_right_order_and_a_wrong_wheel_wastes_the_steam(band):
    params = ROWS[1][3]["ageBands"][band]
    solved = puzzles.solve_valves(params)
    assert solved and puzzles.grade("VALVE_SEQUENCE", params, {"sequence": solved}) is True
    wheels = [v["id"] for v in params["valves"]]
    assert set(solved) <= set(wheels) and len(solved) == {"SPROUT": 1}.get(band, 2)
    assert puzzles.grade("VALVE_SEQUENCE", params, {"sequence": []}) is False
    if band != "SPROUT":
        # A decoy wheel turned first wastes the steam; the grader says wrong, never an error.
        decoy = [w for w in wheels if w not in solved][0]
        assert puzzles.grade("VALVE_SEQUENCE", params, {"sequence": [decoy, *solved]}) is False


def test_every_skill_is_an_existing_catalog_objective():
    objectives = _catalog_objectives()
    for _pid, _kind, _e, body in ROWS:
        for band in BANDS:
            params = body["ageBands"][band]
            assert params["skill"] in objectives, params["skill"]
            for variant in params.get("variants", []):
                assert variant["skill"] in objectives, (band, variant["id"], variant["skill"])
    # The approved new codes are not in the catalog yet: the slice uses fallbacks.
    assert not {"data-and-graphs", "materials-and-properties"} & objectives


def test_copy_has_no_em_dash_and_fits_the_limits():
    for _pid, _kind, _e, body in ROWS:
        for band in BANDS:
            params = body["ageBands"][band]
            for hint in params["hints"]:
                assert "—" not in hint
            for variant in params.get("variants", []):
                for text in (variant["prompt"], variant["explanation"]):
                    assert "—" not in text and len(text) <= 200
            for ch in [*params.get("channels", []), *params.get("valves", [])]:
                assert "—" not in ch["label"]


def test_no_parameter_carries_dialogue():
    for _pid, _kind, _e, body in ROWS:
        for band in BANDS:
            assert not {"intro", "completeMessage", "scienceNote"} & set(body["ageBands"][band])


def test_replay_has_new_variants_for_every_quiz_puzzle():
    for _pid, _kind, _e, body in QUIZ:
        for band in BANDS:
            variants = body["ageBands"][band]["variants"]
            keys = {
                (v["prompt"], tuple(c["label"] for c in v.get("options") or v["items"]))
                for v in variants
            }
            assert len(keys) == len(variants)
