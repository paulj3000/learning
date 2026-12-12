"""Malformed model output, consolidated (`providers/structured.py`, pipeline step 7): what is
"not our reply", at the parser, for every provider and through the pipeline. Fake providers and a
stubbed Bedrock runtime only; nothing reaches a network.

Every non-ASCII or control character below is written as an escape, so the file stays ASCII.
"""

import json

import pytest

from apps.ai.models import AIInteractionAudit
from apps.ai.providers import override_model_client
from apps.ai.providers.base import InvalidModelResponse
from apps.ai.providers.structured import (
    MAX_DEPTH,
    check_values,
    parse_json_text,
    parse_structured_reply,
)
from apps.ai.tests.test_provider_routing import TURN, post
from apps.ai.tests.test_providers import Runtime, bedrock, converse_response, request

AUTHORED = "Count the gaps in the bridge."  # the HINT request's authoredBaseText


def nested(depth: int) -> object:
    value: object = "leaf"
    for _ in range(depth):
        value = [value]
    return value


# --- the parser --------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        "",
        "   ",
        "not json",
        '{"spokenText": "Count."',  # cut off
        '{"spokenText": "Count."} and some more',  # trailing text
        '{"a": NaN}',
        '{"a": Infinity}',
        '{"a": -Infinity}',
        '{"a": 1, "a": 2}',
        '{"choices": [{"label": "x", "label": "y"}]}',
        '"\\ud800"',  # an escaped lone surrogate
        '{"a": "x\\u0000y"}',  # an escaped NUL
        "[" * 100_000 + "]" * 100_000,  # RecursionError in json.loads
        json.dumps(nested(MAX_DEPTH + 1)),
    ],
)
def test_text_that_is_not_one_well_formed_json_value_is_an_invalid_reply(text):
    with pytest.raises(InvalidModelResponse):
        parse_json_text(text)


def test_well_formed_json_still_parses_with_or_without_a_fence():
    assert parse_json_text(json.dumps(TURN)) == TURN
    assert parse_json_text("```json\n" + json.dumps(TURN) + "\n```") == TURN
    assert parse_json_text(json.dumps(nested(MAX_DEPTH))) == nested(MAX_DEPTH)
    # Tabs and newlines inside strings are ordinary text, not malformed.
    assert parse_json_text('{"a": "one\\ttwo\\nthree\\r"}') == {"a": "one\ttwo\nthree\r"}


def test_the_prompt_mode_reply_parser_applies_the_same_rules():
    with pytest.raises(InvalidModelResponse):
        parse_structured_reply('{"a": 1, "a": 1}', {"type": "object"})


# --- check_values ------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "value",
    [
        {"spokenText": "Count \ud800 gaps."},
        {"spokenText": "Count\x00 gaps."},
        {"\udfff": "a surrogate key"},
        {"n": float("nan")},
        {"n": float("inf")},
        nested(MAX_DEPTH + 1),
    ],
)
def test_unencodable_or_absurd_values_are_refused_everywhere(value):
    with pytest.raises(InvalidModelResponse):
        check_values(value)
    with pytest.raises(InvalidModelResponse):
        check_values(value, child_facing=True)


@pytest.mark.parametrize(
    "text",
    [
        "Count\x07 gaps.",  # BEL
        "Count\x1b[31m gaps.",  # an ANSI escape
        "Count\x85 gaps.",  # a C1 control (NEL)
        "Count\x7f gaps.",
        "Count \u202e.spag eht",  # right-to-left override
        "Count \u202a gaps.",  # left-to-right embedding
    ],
)
def test_control_and_bidi_override_characters_are_refused_only_for_children(text):
    turn = {**TURN, "choices": [{"id": "a", "label": text}]}
    assert check_values(turn) is turn  # Studio drafts: a reviewer sees them
    with pytest.raises(InvalidModelResponse):
        check_values(turn, child_facing=True)


def test_ordinary_child_text_passes():
    turn = {
        **TURN,
        "spokenText": "Caf\u00e9 time!\nCount the gaps.\tThen tap \u2192.",
        "choices": [{"id": "a", "label": "\u00a1Hola!"}, {"id": "b", "label": "Na\u00efve"}],
    }
    assert check_values(turn, child_facing=True) is turn


# --- Bedrock: the parser is the one in front of every reply ------------------------------------


@pytest.mark.parametrize(
    "text", ['{"spokenText": "a", "spokenText": "b"}', '{"x": NaN}', '"\\ud83d"']
)
def test_a_bedrock_reply_that_is_not_well_formed_json_is_invalid(text):
    with pytest.raises(InvalidModelResponse):
        bedrock(Runtime(converse_response(text))).invoke(request())


# --- the pipeline: every provider, one outcome -------------------------------------------------


MALFORMED_TURNS = [
    {**TURN, "spokenText": "Count \ud800 gaps."},
    {**TURN, "spokenText": "Count\x00 gaps."},
    {**TURN, "spokenText": "Count\x1b[2J gaps."},
    {**TURN, "spokenText": "Count \u202e gaps."},
    {**TURN, "choices": [{"id": "a", "label": "Tap \u202d here"}]},
    {**TURN, "spokenText": float("nan")},
    {**TURN, "choices": nested(MAX_DEPTH + 1)},
]


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize("output", MALFORMED_TURNS)
def test_a_malformed_turn_from_any_provider_gets_authored_content_not_an_error(
    families, api, fake_model, output
):
    fake_model(output)
    response = post(api(families.a), families.a1)
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "FALLBACK"
    assert body["turn"]["spokenText"] == AUTHORED
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert (row.validation_status, row.failure_category) == ("INVALID_SCHEMA", "INVALID_RESPONSE")
    assert row.fallback_used


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_bedrock_reply_with_a_duplicate_key_gets_authored_content(families, api):
    text = json.dumps(TURN)[:-1] + ', "safetyDisposition": "ALLOW"}'
    with override_model_client(bedrock(Runtime(converse_response(text)))):
        response = post(api(families.a), families.a1)
    assert response.json()["source"] == "FALLBACK"
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert (row.validation_status, row.failure_category) == ("INVALID_SCHEMA", "INVALID_RESPONSE")


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_well_formed_turn_with_ordinary_text_is_still_served(families, api, fake_model):
    fake_model({**TURN, "spokenText": "Count the gaps.\nTap \u2192 when ready."})
    response = post(api(families.a), families.a1)
    assert response.json()["source"] == "AI"
