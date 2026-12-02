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


# --- no answer leaks (LAI 03 review): a child compares and observes ---

LENGTH_WORDS = ("long", "short")  # also catches longer, shorter, length


def _slab_bands():
    return ROWS[0][3]["ageBands"]


def test_no_slab_option_label_names_a_length_word():
    """Labels that say long or short let a Sprout match the word instead of comparing lengths."""
    for band in BANDS:
        for variant in _slab_bands()[band]["variants"]:
            for option in variant["options"]:
                label = option["label"].lower()
                assert not any(word in label for word in LENGTH_WORDS), (band, option)


def test_no_sprout_prompt_or_label_contains_the_answer_in_any_quiz_puzzle():
    for _pid, _kind, _e, body in QUIZ:
        for variant in body["ageBands"]["SPROUT"]["variants"]:
            choices = variant.get("options") or variant["items"]
            answers = (
                [variant["answer"]]
                if "options" in variant
                else []  # an order's answer is the order
            )
            prompt = variant["prompt"].lower()
            for answer_id in answers:
                label = next(c["label"] for c in choices if c["id"] == answer_id).lower()
                assert label not in prompt, (variant["id"], label)
                # No label may carry the answer's name either (every label is neutral).
                assert "correct" not in " ".join(c["label"].lower() for c in choices)


def test_the_sprout_slab_options_are_neutral_a_colour_and_a_symbol_each():
    for variant in _slab_bands()["SPROUT"]["variants"]:
        labels = [(o["label"], o["symbol"]) for o in variant["options"]]
        assert labels == [("Red slab", "triangle"), ("Blue slab", "circle")]


def test_the_correct_sprout_slab_varies_so_position_does_not_give_it_away():
    answers = [v["answer"] for v in _slab_bands()["SPROUT"]["variants"]]
    assert set(answers) == {"a", "b"}


def test_slab_and_sample_labels_are_the_same_physical_thing_in_every_variant():
    """The slabs and the rock samples are fixed objects in the scene, so an option id keeps its
    label from one variant to the next (otherwise the mark on a pad would contradict its object)."""
    for puzzle in (ROWS[0], ROWS[2]):
        for band in ("SPROUT", "PATHFINDER"):
            seen = {}
            for variant in puzzle[3]["ageBands"][band]["variants"]:
                for option in variant["options"]:
                    assert seen.setdefault(option["id"], option["label"]) == option["label"]


def test_pathfinder_slab_labels_match_the_footprint_marks_drawn_on_the_slabs():
    for letter, footprints in layout.SLAB_FOOTPRINTS.items():
        label = next(
            o["label"]
            for v in _slab_bands()["PATHFINDER"]["variants"]
            for o in v["options"]
            if o["id"] == letter
        )
        assert label == f"{footprints} footprints"
        marks = [
            p for p in layout.placements() if p["entity_id"].startswith(f"fp2-slab-{letter}-foot-")
        ]
        assert len(marks) == footprints
    gaps = {v["id"]: v["prompt"] for v in _slab_bands()["PATHFINDER"]["variants"]}
    answers = {v["id"]: v["answer"] for v in _slab_bands()["PATHFINDER"]["variants"]}
    for vid, prompt in gaps.items():
        wanted = layout.SLAB_FOOTPRINTS[answers[vid]]
        assert f"{wanted} footprints wide" in prompt


def test_the_slabs_and_samples_look_different_in_the_scene():
    placements = {p["entity_id"]: p for p in layout.placements()}
    lengths = [placements[layout.SLAB_IDS[n]]["size"][0] for n in "abc"]
    assert lengths == sorted(lengths) and len(set(lengths)) == 3
    assert lengths[1] - lengths[0] >= 0.75  # clearly different at a glance
    stand_ins = {s["entityId"]: s for s in layout.effects()["standIns"]}
    slab_colours = {stand_ins[layout.SLAB_IDS[n]]["color"] for n in "abc"}
    sample_colours = {stand_ins[layout.SAMPLE_IDS[n]]["color"] for n in "abc"}
    assert len(slab_colours) == 3 and len(sample_colours) == 3


def test_each_rock_answer_is_a_different_pad_and_the_question_is_not_the_label():
    for band in BANDS:
        variants = ROWS[2][3]["ageBands"][band]["variants"]
        assert len({v["answer"] for v in variants}) == 3
        for variant in variants:
            names = [o["label"].lower() for o in variant["options"]]
            assert not any(name in variant["prompt"].lower() for name in names), variant["id"]
