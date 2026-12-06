"""GitHub #112 / Trello #260: the authored content drafts are valid puzzle bodies and solvable.

The drafts are data only (not seeded, not placed). This keeps them true to the Django contracts so
the scenes can use them as soon as they exist: every band passes `body_problems`, the answer key
grades right, and a plainly wrong answer grades wrong.
"""

import json
from pathlib import Path

import pytest

from apps.regions import puzzles
from apps.regions.models import AgeBand

DRAFTS = Path(__file__).resolve().parents[1] / "content_drafts" / "treasure_rush_112.json"
PUZZLES = json.loads(DRAFTS.read_text())["puzzles"]
STEP = {"N": (0, -1), "E": (1, 0), "S": (0, 1), "W": (-1, 0)}


def _route(variant: dict) -> list[str]:
    """The shortest list of moves from start to goal around the blocked cells."""
    blocked = {tuple(cell) for cell in variant.get("blocked", [])}
    start, goal = tuple(variant["start"]), tuple(variant["goal"])
    frontier, seen = [(start, [])], {start}
    while frontier:
        (x, y), moves = frontier.pop(0)
        if (x, y) == goal:
            return moves
        for move, (dx, dy) in STEP.items():
            nxt = (x + dx, y + dy)
            inside = 0 <= nxt[0] < variant["columns"] and 0 <= nxt[1] < variant["rows"]
            if inside and nxt not in blocked and nxt not in seen:
                seen.add(nxt)
                frontier.append((nxt, [*moves, move]))
    raise AssertionError("unreachable goal")


def _right_and_wrong(kind: str, variant: dict) -> tuple[dict, dict]:
    vid = {"variantId": variant["id"]}
    if kind == "NAVIGATE_ROUTE":
        return {**vid, "moves": _route(variant)}, {**vid, "moves": []}
    if kind == "SORT_ITEMS":
        right = {item["id"]: item["bin"] for item in variant["items"]}
        first_bin = variant["bins"][0]["id"]
        return {**vid, "placements": right}, {
            **vid,
            "placements": {item_id: first_bin for item_id in right},
        }
    if kind == "SHARE_ITEMS":
        right = {c["id"]: c["target"] for c in variant["containers"]}
        first, *rest = right
        wrong = {first: variant["total"], **{cid: 0 for cid in rest}}
        return {**vid, "counts": right}, {**vid, "counts": wrong}
    if kind == "ORDER_SEQUENCE":
        return {**vid, "order": variant["answer"]}, {
            **vid,
            "order": list(reversed(variant["answer"])),
        }
    raise AssertionError(kind)


def test_four_kinds_for_every_band():
    assert [p["kind"] for p in PUZZLES] == [
        "NAVIGATE_ROUTE",
        "SORT_ITEMS",
        "SHARE_ITEMS",
        "ORDER_SEQUENCE",
    ]
    for body in PUZZLES:
        assert set(body["ageBands"]) == set(AgeBand.values), body["puzzleId"]


@pytest.mark.parametrize("body", PUZZLES, ids=[p["puzzleId"] for p in PUZZLES])
def test_drafts_pass_the_puzzle_contract(body):
    assert puzzles.body_problems(body["kind"], body) == []


@pytest.mark.parametrize("body", PUZZLES, ids=[p["puzzleId"] for p in PUZZLES])
def test_answer_keys_grade_right_and_a_wrong_answer_grades_wrong(body):
    for band, params in body["ageBands"].items():
        for variant in params["variants"]:
            right, wrong = _right_and_wrong(body["kind"], variant)
            where = f"{band}/{variant['id']}"
            assert puzzles.grade(body["kind"], params, right), where
            assert not puzzles.grade(body["kind"], params, wrong), where


def test_child_facing_text_reads_aloud():
    """No em dashes in child-facing copy (CLAUDE.md section 13); prompts stay short."""
    text = json.dumps(PUZZLES, ensure_ascii=False)
    assert "—" not in text
    for body in PUZZLES:
        for params in body["ageBands"].values():
            for variant in params["variants"]:
                assert len(variant["prompt"]) <= puzzles.MAX_PROMPT
