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
"""

import enum
import json

from .base import InvalidModelResponse


class StructuredOutputMode(enum.StrEnum):
    NATIVE = "native"
    PROMPT = "prompt"


def parse_json_text(text: str) -> object:
    """The model's JSON object. Tolerates a Markdown code fence (prompt-instructed mode)."""
    body = text.strip()
    if body.startswith("```"):
        body = body.strip("`")
        if body[:4].lower() == "json":
            body = body[4:]
    try:
        return json.loads(body)
    except ValueError:
        raise InvalidModelResponse from None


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
