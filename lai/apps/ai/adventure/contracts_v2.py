"""Django mirror of the bounded director decision, version 2 (LAI-AI-26; D1 for LAI-AI-06).

`game/src/contracts/adventureDirectorV2.ts` is the source of truth; both validators test against
`tests/contracts/adventure-director-v2.json`, and an issue path here equals the TypeScript one.

v2 sits beside v1 (`contracts.py`), which is unchanged and remains the only decision any route
sends. **Nothing in Django produces or consumes v2 yet.** A v2 decision is a v1 decision plus two
bounded, presentation-only fields:

* `pacing`: `STEADY`, `GENTLER`, `SUPPORT_IN_PLACE` or null. Calmer or the same, never faster:
  there is no time pressure for children. `SUPPORT_IN_PLACE` means slow the activity down and
  offer calm support where the child already is. **No pacing value may end, pause, time-limit or
  suggest leaving play**: a host must never map one to a "take a break" prompt, a stop, a
  countdown, a session end or a navigation away (ADR-053; CLAUDE.md section 11, item 11).
* `hintOffer`: `{"componentId": <semantic id>}` or null, a reference to an authored `HINT_OFFER`
  component. Never words, never an answer.

`DISABLED` carries neither. The shared fields are checked by running the v1 validator on the v1
subset, so the versions cannot drift on what they share.
"""

from __future__ import annotations

from ..contracts import DISPOSITIONS, Invalid, Valid
from .contracts import SEMANTIC_ID, Issue, validate_decision

VERSION = 2
PACING = ("STEADY", "GENTLER", "SUPPORT_IN_PLACE")

V1_KEYS = ("schema", "version", "signalId", "source", "component")
DECISION_KEYS = (*V1_KEYS, "pacing", "hintOffer")
HINT_OFFER_KEYS = ("componentId",)


def _join(path: str, key: str) -> str:
    return f"{path}.{key}" if path else key


def _strict_keys(value: dict, allowed: tuple[str, ...], path: str, issues: list[Issue]) -> None:
    for key in value:
        if key not in allowed:
            issues.append(Issue(_join(path, str(key)), "is not part of the v2 contract"))
    for key in allowed:
        if key not in value:
            issues.append(Issue(_join(path, key), "is required"))


def validate_decision_v2(raw: object) -> list[Issue]:
    """Every reason `raw` is not a v2 bounded director decision (empty when it is). Never raises."""
    if not isinstance(raw, dict):
        return [Issue("", "must be an object")]
    issues: list[Issue] = []
    _strict_keys(raw, DECISION_KEYS, "", issues)

    # JSON `true` is a Python bool (an int subclass) and must not pass as version 2.
    if not (type(raw.get("version")) is int and raw.get("version") == VERSION):
        issues.append(Issue("version", f"must be {VERSION}"))
    # The shared fields, by the v1 rules (its own key check sees only the v1 subset).
    v1_view = {key: raw[key] for key in V1_KEYS if key != "version" and key in raw}
    v1_view["version"] = 1
    # A missing top-level key is already reported by the v2 key check above; only that issue is
    # dropped here. A missing nested field (`component.npcId`) is reported, as v1 does.
    for issue in validate_decision(v1_view):
        if not (issue.message == "is required" and issue.path in V1_KEYS and issue.path not in raw):
            issues.append(issue)

    disabled = raw.get("source") == "DISABLED"
    pacing = raw.get("pacing")
    if pacing is not None:
        if disabled:
            issues.append(Issue("pacing", "must be null when source is DISABLED"))
        elif not isinstance(pacing, str) or pacing not in PACING:
            issues.append(Issue("pacing", "must be STEADY, GENTLER, SUPPORT_IN_PLACE or null"))

    offer = raw.get("hintOffer")
    if offer is not None:
        if disabled:
            issues.append(Issue("hintOffer", "must be null when source is DISABLED"))
        elif not isinstance(offer, dict):
            issues.append(Issue("hintOffer", "must be an object or null"))
        else:
            _strict_keys(offer, HINT_OFFER_KEYS, "hintOffer", issues)
            component_id = offer.get("componentId")
            if "componentId" in offer and (
                not isinstance(component_id, str) or SEMANTIC_ID.fullmatch(component_id) is None
            ):
                issues.append(Issue("hintOffer.componentId", "must be a semantic id"))
    return issues


# --- the model's pacing reply (slice D3; Django only, never on the wire to a client) -------------

PACING_CHOICE_OUTPUT_SCHEMA_VERSION = 1

PACING_CHOICE_OUTPUT_SCHEMA = {
    "type": "object",
    "properties": {
        "pacing": {
            "type": "string",
            "enum": list(PACING),
            "description": "One value copied from the options.",
        },
        "safetyDisposition": {"type": "string", "enum": ["ALLOW", "REDIRECT", "STOP"]},
    },
    "required": ["pacing", "safetyDisposition"],
    "additionalProperties": False,
}


def pacing_turn(value: str, disposition: str = "ALLOW") -> dict:
    """The pipeline turn for one pacing value. It has no words for a child (`spokenText` is
    empty), so the output policy has nothing to pass or fail."""
    return {"pacing": value, "spokenText": "", "safetyDisposition": disposition}


def validate_pacing_choice(
    raw: object, *, eligible: tuple[str, ...], default: str
) -> Valid | Invalid:
    """The model's pick must be exactly one of the values the server marked eligible.

    The shape is closed. A REDIRECT or STOP is a valid answer that needs no value (the pipeline
    then records a safety event and keeps `default`). Same rules as `contracts.validate_choice`.
    """
    if not isinstance(raw, dict) or set(raw) != {"pacing", "safetyDisposition"}:
        return Invalid("Response did not have exactly pacing and safetyDisposition.")
    disposition = raw["safetyDisposition"]
    if disposition not in DISPOSITIONS:
        return Invalid("safetyDisposition was not a known value.")
    if disposition != "ALLOW":
        return Valid(pacing_turn(default, disposition))
    value = raw["pacing"]
    if not isinstance(value, str) or value not in eligible:
        return Invalid("pacing was not one of the options.")
    return Valid(pacing_turn(value))
