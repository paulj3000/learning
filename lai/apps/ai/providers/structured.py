"""Provider-neutral structured output (LAI-AI-16).

Every AI contract is one JSON object described by a JSON schema (`apps.ai.contracts`). Providers
differ in how they enforce it:

* `NATIVE`: the provider constrains decoding to the schema (Bedrock `outputConfig.textFormat`).
* `PROMPT`: the prompt asks for JSON and the reply is parsed here (Bedrock with structured output
  switched off, and any adapter without schema enforcement).

Either way the reply is still untrusted: the route's contract validator and Django's output policy
decide whether it may reach a child. `check_shape` is only a cheap, provider-neutral first gate
for adapters without native enforcement, so a reply that is not even the right object fails as
INVALID_SCHEMA instead of reaching the validators.

Malformed output, in one place (LAI-09 audit item: malformed-output handling). A reply is "not
our reply" (`InvalidModelResponse`, audited INVALID_SCHEMA / INVALID_RESPONSE, authored content)
when:

* its text is empty, is not JSON, or holds trailing text (`parse_json_text`);
* the JSON uses NaN or Infinity (not JSON), repeats a key in one object (parsers disagree on
  which value wins, so the validators could see a different turn from the Guardrail), or nests
  deeper than `MAX_DEPTH` (Python's parser would otherwise raise RecursionError, which is not a
  parse failure);
* any string holds a lone UTF-16 surrogate or a NUL (`check_values`). These cannot be encoded
  as UTF-8 or stored in PostgreSQL; before this check, a surrogate in a turn made the response
  fail with HTTP 500;
* for child-facing turns (`check_values(..., child_facing=True)`, called by the pipeline for
  every provider and the cache), any string holds another control character (tab, newline and
  carriage return excepted) or a bidirectional embedding or override (U+202A to U+202E), which
  can make displayed text read differently from the text that was checked.

The route's contract validator then decides whether a well-formed object is a valid turn.
"""

import enum
import json
import math
import re

from .base import InvalidModelResponse


class StructuredOutputMode(enum.StrEnum):
    NATIVE = "native"
    PROMPT = "prompt"


# Every contract is a few levels deep (a turn, its choices, a choice); far deeper is not ours.
MAX_DEPTH = 16

_UNENCODABLE = re.compile("[\x00\ud800-\udfff]")
_NOT_FOR_A_CHILD = re.compile("[\x01-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e]")


def _unique_keys(pairs: list[tuple[str, object]]) -> dict:
    keys = [key for key, _ in pairs]
    if len(set(keys)) != len(keys):
        raise InvalidModelResponse
    return dict(pairs)


def _no_constant(_name: str):
    raise InvalidModelResponse  # NaN, Infinity, -Infinity


def check_values(value: object, *, child_facing: bool = False) -> object:
    """`value` unchanged when every string (keys included) and number in it is well formed
    and it nests at most `MAX_DEPTH` deep. Raises InvalidModelResponse otherwise. Iterative, so
    a deep value cannot exhaust the stack."""
    pending = [(value, 0)]
    while pending:
        item, depth = pending.pop()
        if depth > MAX_DEPTH:
            raise InvalidModelResponse
        if isinstance(item, str):
            if _UNENCODABLE.search(item) or (child_facing and _NOT_FOR_A_CHILD.search(item)):
                raise InvalidModelResponse
        elif isinstance(item, float):
            if not math.isfinite(item):
                raise InvalidModelResponse
        elif isinstance(item, dict):
            for key, child in item.items():
                pending.append((key, depth + 1))
                pending.append((child, depth + 1))
        elif isinstance(item, list | tuple):
            pending.extend((child, depth + 1) for child in item)
    return value


def parse_json_text(text: str) -> object:
    """The model's JSON value. Tolerates a Markdown code fence (prompt-instructed mode)."""
    body = text.strip()
    if body.startswith("```"):
        body = body.strip("`")
        if body[:4].lower() == "json":
            body = body[4:]
    try:
        value = json.loads(body, object_pairs_hook=_unique_keys, parse_constant=_no_constant)
    except (ValueError, RecursionError):
        raise InvalidModelResponse from None
    return check_values(value)


def check_shape(output: object, schema: dict) -> dict:
    """`output` as a dict when it is one object carrying the schema's required properties and,
    for a closed schema, nothing else. Raises InvalidModelResponse otherwise."""
    if not isinstance(output, dict):
        raise InvalidModelResponse
    properties = schema.get("properties") or {}
    if any(name not in output for name in schema.get("required") or ()):
        raise InvalidModelResponse
    if schema.get("additionalProperties") is False and any(k not in properties for k in output):
        raise InvalidModelResponse
    return output


def parse_structured_reply(text: str, schema: dict) -> dict:
    """Parse and shape-check a text reply in one step."""
    if not text.strip():
        raise InvalidModelResponse
    return check_shape(parse_json_text(text), schema)
