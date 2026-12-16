"""EML-03: each puzzle kind's declarative band schema (ADR-082 decision 4, EML-01 section 9.2).

The schema states a band's field shape for editors, engine adapters and quest generation. The
kind's `band_problems` stays the authority for cross-field rules, and a body must pass both. The
schema must never refuse content the game already ships: the tests below check every shipped
body, every realm's seeded puzzle and the #112 drafts.
"""

import dataclasses
import json
from pathlib import Path

import pytest

from apps.catalog import authoring
from apps.catalog.importer import import_content
from apps.core import content_schema
from apps.regions import (
    crocodile_creek_seed,
    firepeak_heart_seed,
    firepeak_seed,
    north_pole_seed,
    puzzles,
    treasure_rush_seed,
)
from apps.regions.models import AreaPuzzle, PuzzleKind
from apps.users.models import AgeBand

DRAFTS = Path(puzzles.__file__).resolve().parent / "content_drafts" / "treasure_rush_112.json"


def _schema_errors(kind: str, params: object) -> list[str]:
    return puzzles.band_schema_problems(kind, params, "$")


def _keywords(schema: object):
    if isinstance(schema, dict):
        yield from schema
        for key, value in schema.items():
            if key == "properties":
                for child in value.values():
                    yield from _keywords(child)
            elif key in ("items", "oneOf"):
                yield from _keywords(value)
    elif isinstance(schema, list):
        for child in schema:
            yield from _keywords(child)


@pytest.mark.parametrize("kind", list(puzzles.RULES))
def test_every_kind_publishes_a_versioned_schema_for_every_band(kind):
    document = puzzles.describe(kind)["configSchema"]
    assert document == puzzles.config_schema(kind)
    assert document["kind"] == kind and document["version"] == 1
    assert set(document["bands"]) == set(AgeBand.values)
    json.dumps(document)
    for schema in document["bands"].values():
        # Only keywords the subset validates, so no part of the schema is silently ignored.
        assert set(_keywords(schema)) <= content_schema.SUPPORTED
        assert schema["additionalProperties"] is False  # closed, like `_common`


def test_the_descriptor_version_records_the_new_field():
    assert puzzles.DESCRIPTOR_VERSION == "1.1.0"


@pytest.mark.parametrize(
    ("kind", "params", "error"),
    [
        (PuzzleKind.COLLECT_OBJECT, {"discoveryMessage": 3}, "$.discoveryMessage: expected string"),
        (
            PuzzleKind.PLACE_PLATFORMS,
            {"stones": [], "slots": [], "showOutlines": "yes"},
            "$.showOutlines: expected boolean",
        ),
        (
            PuzzleKind.CHOOSE_ANSWER,
            {"presentation": "TV", "subject": "LOGIC", "skill": "x", "variants": []},
            "$.presentation: not one of",
        ),
        (
            PuzzleKind.SHARE_ITEMS,
            {
                "presentation": "CHESTS",
                "subject": "LOGIC",
                "skill": "x",
                "variants": [{"id": "a", "prompt": "Share", "total": 99, "containers": []}],
            },
            "$.variants[0].total: above 20",
        ),
        (
            PuzzleKind.NAVIGATE_ROUTE,
            {
                "presentation": "MAP",
                "subject": "LOGIC",
                "skill": "x",
                "variants": [
                    {
                        "id": "a",
                        "prompt": "Go",
                        "columns": 3,
                        "rows": 3,
                        "start": [0, 0],
                        "goal": [2, 2],
                        "maxMoves": 4,
                        "speed": 2,
                    }
                ],
            },
            "$.variants[0]: unknown field speed",
        ),
    ],
)
def test_the_schema_states_the_field_shape(kind, params, error):
    assert any(e.startswith(error) for e in _schema_errors(kind, params))


def test_a_schema_refusal_is_reported_with_the_band_path(monkeypatch):
    """`body_problems` runs the schema after `band_problems` passes. A schema stricter than the
    rules would show up here, at the band's path; the shipped-content tests keep that from
    happening."""
    rules = puzzles.RULES[PuzzleKind.COLLECT_OBJECT]
    stricter = {
        **rules.band_schema,
        "properties": {"discoveryMessage": {"type": "string", "maxLength": 3}},
    }
    monkeypatch.setitem(
        puzzles.RULES, PuzzleKind.COLLECT_OBJECT, dataclasses.replace(rules, band_schema=stricter)
    )
    body = {
        "puzzleId": "look",
        "kind": PuzzleKind.COLLECT_OBJECT,
        "title": "Find it",
        "requiresChangeKeys": [],
        "worldChangeKey": "COVE_FOUND",
        "rewardRuleId": None,
        "ageBands": {"PATHFINDER": {"discoveryMessage": "You found it."}},
    }
    assert puzzles.body_problems(PuzzleKind.COLLECT_OBJECT, body) == [
        "$.ageBands.PATHFINDER.discoveryMessage: longer than 3"
    ]


def _bands(body: dict):
    for band, params in body["ageBands"].items():
        yield f"{body['puzzleId']}/{band}", body["kind"], params


DRAFT_BANDS = [
    entry for body in json.loads(DRAFTS.read_text())["puzzles"] for entry in _bands(body)
]


@pytest.mark.parametrize(("where", "kind", "params"), DRAFT_BANDS, ids=[b[0] for b in DRAFT_BANDS])
def test_every_112_draft_band_matches_its_schema(where, kind, params):
    assert _schema_errors(kind, params) == []


@pytest.mark.postgres
@pytest.mark.django_db
def test_every_seeded_realm_puzzle_matches_its_schema():
    """Every realm that seeds Area puzzles: Treasure Cove (and its stages), Firepeak Volcano, the
    Heart of Firepeak, North Pole and Crocodile Creek."""
    import_content()
    for seed in (
        treasure_rush_seed.seed_treasure_rush,
        firepeak_seed.seed_firepeak,
        firepeak_heart_seed.seed_firepeak_heart,
        north_pole_seed.seed_north_pole,
        crocodile_creek_seed.seed_crocodile_creek,
    ):
        seed()
    seen, problems = set(), []
    for puzzle in AreaPuzzle.objects.all():
        body = authoring.current_body(puzzle)
        seen.add(puzzle.kind)
        problems += [f"{puzzle.puzzle_id}: {p}" for p in puzzles.body_problems(puzzle.kind, body)]
        for where, kind, params in _bands(body):
            problems += [f"{where}: {e}" for e in _schema_errors(kind, params)]
    assert problems == []
    assert len(seen) >= 6, seen  # the check really covered the shipped kinds
