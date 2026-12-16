"""EML-02: each puzzle kind's declared descriptor, beside its rules (owner D1, D2).

The descriptor only declares what the code already does. These tests pin that the kind sets
derived from it are exactly the sets the module used to list by hand, so nothing that grades,
records evidence or allows practice changes.
"""

import json
from pathlib import Path

import pytest

from apps.core import content_schema
from apps.regions import puzzles
from apps.regions.authoring_kinds import LIST_ENTITY_KEYS, MAP_ENTITY_KEYS
from apps.regions.models import PuzzleKind
from apps.users.models import AgeBand

QUIZ = {
    PuzzleKind.CHOOSE_ANSWER,
    PuzzleKind.ORDER_SEQUENCE,
    PuzzleKind.NAVIGATE_ROUTE,
    PuzzleKind.SORT_ITEMS,
    PuzzleKind.SHARE_ITEMS,
}


def test_every_kind_has_rules_and_a_descriptor():
    assert set(puzzles.RULES) == set(PuzzleKind.values)
    assert [d["kind"] for d in puzzles.describe_all()] == list(puzzles.RULES)


def test_the_derived_kind_sets_are_the_ones_listed_before():
    assert puzzles.SKILL_KINDS == QUIZ
    assert puzzles.OPTIONAL_SKILL_KINDS == {PuzzleKind.PLACE_PLATFORMS, PuzzleKind.VALVE_SEQUENCE}
    assert puzzles.EVIDENCE_KINDS == QUIZ | {PuzzleKind.PLACE_PLATFORMS, PuzzleKind.VALVE_SEQUENCE}


def test_the_derived_presentations_are_the_ones_listed_before():
    assert puzzles.PRESENTATIONS == {
        PuzzleKind.CHOOSE_ANSWER: {"PLATFORMS", "SAMPLES", "SHAPES", "PATHS", "CRYSTALS", "CARDS"},
        PuzzleKind.ORDER_SEQUENCE: {"SWITCHES", "CRYSTALS", "STORY", "PATH", "MAP_PIECES"},
        PuzzleKind.NAVIGATE_ROUTE: {"MAP", "GRID", "TRAIL"},
        PuzzleKind.SORT_ITEMS: {"BINS", "SHELVES", "NESTS"},
        PuzzleKind.SHARE_ITEMS: {"CHESTS", "BASKETS", "BARRELS"},
    }


def test_the_old_entity_key_lists_still_cover_what_they_did():
    assert LIST_ENTITY_KEYS == ("stones", "slots", "valves")
    # The two SORT and SHARE maps are new: the authoring check now covers them (EML-01 gap).
    assert MAP_ENTITY_KEYS == ("optionEntities", "itemEntities", "binEntities", "containerEntities")


def test_the_descriptors_are_json_data_without_graders_or_answers():
    # `configSchema` names the authored `answer` field's shape (EML-03); it never holds a value.
    rest = [{k: v for k, v in d.items() if k != "configSchema"} for d in puzzles.describe_all()]
    text = json.dumps(rest)
    assert "answer" not in text and "function" not in text
    for descriptor in puzzles.describe_all():
        assert descriptor["descriptorVersion"] == puzzles.DESCRIPTOR_VERSION
        assert descriptor["configSchemaVersion"] == 1
        assert descriptor["secretFields"] == [] and descriptor["assetSlots"] == {}
        assert "PANEL" in descriptor["commitMethods"]
        assert descriptor["ageBands"] == sorted(AgeBand.values)
        assert (descriptor["skillRule"] == "none") is (descriptor["evidence"] == "accomplishment")


def test_quiz_kinds_declare_variants_and_only_rendered_ones_declare_gameplay_commits():
    for kind, rules in puzzles.RULES.items():
        assert rules.variants is (kind in QUIZ)
    commits = {kind for kind, r in puzzles.RULES.items() if "LAND" in r.commit_methods}
    # Only the choice kinds can be answered by landing today (AreaPuzzleLayer); the issue #102
    # kinds have no client yet (#112).
    assert commits == {PuzzleKind.CHOOSE_ANSWER, PuzzleKind.ORDER_SEQUENCE}


@pytest.mark.parametrize("kind", list(puzzles.RULES))
def test_a_submission_key_outside_the_declared_set_is_refused(kind):
    rules = puzzles.RULES[kind]
    submission = {key: None for key in rules.submission_keys} | {"undeclared": 1}
    with pytest.raises(puzzles.InvalidSubmission):
        puzzles.grade(kind, {}, submission)


def _body(**extra):
    return {
        "puzzleId": "look",
        "kind": PuzzleKind.COLLECT_OBJECT,
        "title": "Find it",
        "requiresChangeKeys": [],
        "worldChangeKey": "COVE_FOUND",
        "rewardRuleId": None,
        "ageBands": {"PATHFINDER": {"discoveryMessage": "You found it."}},
        **extra,
    }


def test_a_body_without_a_config_schema_version_reads_as_version_one():
    assert puzzles.body_problems(PuzzleKind.COLLECT_OBJECT, _body()) == []
    assert puzzles.body_problems(PuzzleKind.COLLECT_OBJECT, _body(configSchemaVersion=1)) == []


@pytest.mark.parametrize("version", [2, 0, "1", True, None, 1.0])
def test_an_unknown_config_schema_version_is_refused(version):
    problems = puzzles.body_problems(PuzzleKind.COLLECT_OBJECT, _body(configSchemaVersion=version))
    assert problems == ["$.configSchemaVersion: must be 1 (the version COLLECT_OBJECT reads)"]


def _check(schema: dict, value: object) -> list[str]:
    try:
        content_schema.validate_record("s", value, schema={"$defs": {"s": schema}})
    except content_schema.ContentSchemaError as error:
        return error.errors
    return []


EXAMPLES = {
    PuzzleKind.OBSERVE_FEATURES: {"observed": ["shell"]},
    PuzzleKind.PLACE_PLATFORMS: {"placements": {"gap-a": "stone-a"}},
    PuzzleKind.VALVE_SEQUENCE: {"sequence": ["valve-a"]},
    PuzzleKind.COLLECT_OBJECT: {},
    PuzzleKind.RETURN_TO_NPC: {},
    PuzzleKind.CHOOSE_ANSWER: {"variantId": "v1", "choice": "a"},
    PuzzleKind.ORDER_SEQUENCE: {"variantId": "v1", "order": ["a", "b"]},
    PuzzleKind.NAVIGATE_ROUTE: {"variantId": "v1", "moves": ["N", "E"]},
    PuzzleKind.SORT_ITEMS: {"variantId": "v1", "placements": {"conch": "bucket"}},
    PuzzleKind.SHARE_ITEMS: {"variantId": "v1", "counts": {"pip": 2}},
}


@pytest.mark.parametrize("kind", list(puzzles.RULES))
def test_the_submission_schema_is_closed_and_in_the_content_schema_subset(kind):
    schema = puzzles.describe(kind)["submissionSchema"]
    assert schema["additionalProperties"] is False
    assert set(schema["properties"]) == puzzles.RULES[kind].submission_keys
    assert _check(schema, EXAMPLES[kind]) == []
    assert _check(schema, EXAMPLES[kind] | {"undeclared": 1}) == ["$: unknown field undeclared"]


def test_the_route_schema_names_exactly_the_moves_the_grader_accepts():
    moves = puzzles.describe(PuzzleKind.NAVIGATE_ROUTE)["submissionSchema"]["properties"]["moves"]
    assert moves["items"]["enum"] == sorted(puzzles.MOVES)


def test_describe_returns_a_copy_a_caller_cannot_use_to_change_the_rules():
    puzzles.describe(PuzzleKind.CHOOSE_ANSWER)["submissionSchema"]["properties"].clear()
    assert puzzles.RULES[PuzzleKind.CHOOSE_ANSWER].submission_keys == {"variantId", "choice"}


def test_the_engine_capability_is_the_id_the_engine_declares():
    """Ties the descriptor's capability string to `TARGET_COMMITS_CAPABILITY_ID` (LAI-17 N4)."""
    source = (
        Path(__file__).resolve().parents[4] / "game" / "src" / "components" / "targetCommits.ts"
    ).read_text()
    assert f"TARGET_COMMITS_CAPABILITY_ID = '{puzzles.TARGETS_CAPABILITY}';" in source
