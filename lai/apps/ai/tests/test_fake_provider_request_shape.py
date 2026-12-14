"""The fake provider refuses a malformed `ModelRequest`, loudly (LAI-09 follow-up to #458).

A real provider reads every field of the request: `bedrock.converse_arguments` and
`privacy.review` walk `content` as `ContentPart`s. The fake used to read only `fake_hints`, so on
#458 a request whose `content` was a `str` passed every test, and would have raised
`AttributeError` live. The fake now checks the request's shape first.

The failure is a `MalformedModelRequest`, which is **not** an `Exception`: a caller's broad
`except Exception` fallback (assembly, Studio, the pipeline's last resort) cannot turn a caller's
bug into a quiet fallback that a test then accepts.
"""

import dataclasses

import pytest

from apps.ai.providers.base import ContentPart, ModelRequest
from apps.ai.providers.fake import FakeModelClient, MalformedModelRequest, check_request_shape


def good(**changes) -> ModelRequest:
    request = ModelRequest(
        route="companion",
        system_prompt="You are a test.",
        content=(ContentPart("Context."), ContentPart("child text", untrusted=True)),
        output_schema={"type": "object"},
        schema_name="test",
        max_output_tokens=300,
        temperature=0.4,
        fake_hints={"intent": "NARRATE"},
    )
    # `replace` would run no check of its own; the fields are set as a caller would set them.
    return dataclasses.replace(request, **changes)


def test_a_well_formed_request_is_answered():
    fake = FakeModelClient()
    response = fake.invoke(good())
    assert response.output is not None
    assert fake.requests == [good()]


@pytest.mark.parametrize(
    "deadline",
    [None, 12.5, 3],
    ids=["no-deadline", "float", "int"],
)
def test_a_deadline_may_be_none_or_a_number(deadline):
    FakeModelClient().invoke(good(deadline=deadline))


MALFORMED = [
    # The #458 bug: content as one string.
    ("content", "Catalog ids and authored copy"),
    ("content", ["a list", "of strings"]),
    ("content", [ContentPart("a list, not a tuple")]),
    ("content", ()),
    ("content", ("a str inside the tuple",)),
    ("content", ({"text": "a dict"},)),
    ("content", (ContentPart(b"bytes"),)),
    ("content", (ContentPart("x", untrusted="yes"),)),
    ("content", (ContentPart("x", guarded=1),)),
    ("route", ""),
    ("route", None),
    ("system_prompt", None),
    ("system_prompt", ("a", "tuple")),
    ("output_schema", '{"type": "object"}'),
    ("output_schema", None),
    ("schema_name", None),
    ("max_output_tokens", "300"),
    ("max_output_tokens", 0),
    ("max_output_tokens", True),
    ("max_output_tokens", 300.0),
    ("temperature", "0.4"),
    ("temperature", None),
    ("temperature", False),
    ("fake_hints", None),
    ("fake_hints", ["candidateIds"]),
    ("deadline", "soon"),
    ("deadline", True),
]


@pytest.mark.parametrize(
    ("field", "value"), MALFORMED, ids=[f"{f}-{i}" for i, (f, _) in enumerate(MALFORMED)]
)
def test_a_malformed_request_fails_loudly(field, value):
    fake = FakeModelClient()
    with pytest.raises(MalformedModelRequest, match=field):
        fake.invoke(good(**{field: value}))
    assert fake.requests == []  # never treated as sent


def test_the_failure_is_not_swallowed_by_a_broad_fallback():
    """What #458's `except Exception` did with the AttributeError a real provider raised."""
    fake = FakeModelClient()

    def caller():
        try:
            return fake.invoke(good(content="a str"))
        except Exception:  # noqa: BLE001 - the pattern under test
            return "quiet fallback"

    with pytest.raises(MalformedModelRequest):
        caller()
    assert not issubclass(MalformedModelRequest, Exception)


def test_a_scripted_reply_does_not_skip_the_check():
    """Scripted tests are where a malformed request is most likely to hide."""
    fake = FakeModelClient(responses=[{"candidateId": "c1"}])
    with pytest.raises(MalformedModelRequest):
        fake.invoke(good(content="a str"))


def test_the_check_names_every_problem_at_once():
    with pytest.raises(MalformedModelRequest) as raised:
        check_request_shape(good(content="a str", temperature="hot", schema_name=None))
    message = str(raised.value)
    assert "content" in message and "temperature" in message and "schema_name" in message


def test_the_message_holds_no_request_text():
    """The text may hold a child's words: only field names and type names are reported."""
    with pytest.raises(MalformedModelRequest) as raised:
        check_request_shape(good(content="my name is Sam and I live at 4 Elm Road"))
    assert "Sam" not in str(raised.value) and "Elm" not in str(raised.value)
