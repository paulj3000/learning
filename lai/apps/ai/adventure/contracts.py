"""Django side of the AI Adventure Engine contracts v1 (LAI-AI-02).

`game/src/contracts/adventureDirector.ts` is the source of truth; this module mirrors its two
validators, and both test against `tests/contracts/adventure-director-v1.json`. An issue path
here equals the TypeScript one, so the golden file tells them apart if they drift.

A signal is a request for presentation, never a claim to be scored: nothing that reads one may
write progress, rewards, unlocks or mastery. A decision has no field that could carry any of
those (the key sets are closed).
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from ..contracts import DISPOSITIONS, Invalid, Valid
from ..jscompat import js_length, js_trim

SIGNAL_SCHEMA = "lai.adventure-signal"
DECISION_SCHEMA = "lai.adventure-decision"
VERSION = 1

SEMANTIC_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")
UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)
SIGNAL_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]{7,63}$")

MAX_DECISION_LINE_LENGTH = 320
MAX_DECISION_LINES = 3

PAYLOAD_FIELDS: dict[str, tuple[str, ...]] = {
    "area.entered": ("areaId",),
    "quest.step.started": ("questId", "stepId"),
    "quest.step.completed": ("questId", "stepId"),
    "help.requested": ("challengeId",),
    "challenge.retried": ("challengeId",),
}
SIGNAL_TYPES = tuple(PAYLOAD_FIELDS)

COMPONENT_KINDS = ("NARRATION", "HINT_OFFER", "ENCOURAGEMENT", "AMBIENT_CUE")
CUES = ("sparkle", "gentle-chime", "soft-glow", "wave", "nod", "point")
SOURCES = ("AI", "FALLBACK", "DISABLED")

SIGNAL_KEYS = (
    "schema",
    "version",
    "signalId",
    "realmId",
    "adventureId",
    "sessionRef",
    "type",
    "payload",
)
DECISION_KEYS = ("schema", "version", "signalId", "source", "component")
COMPONENT_KEYS = ("componentId", "kind", "npcId", "cue", "lines")


@dataclass(frozen=True)
class Issue:
    path: str
    message: str


def _join(path: str, key: str) -> str:
    return f"{path}.{key}" if path else key


def _strict_keys(value: dict, allowed: tuple[str, ...], path: str, issues: list[Issue]) -> None:
    for key in value:
        if key not in allowed:
            issues.append(Issue(_join(path, str(key)), "is not part of the v1 contract"))
    for key in allowed:
        if key not in value:
            issues.append(Issue(_join(path, key), "is required"))


def _is_id(value: object) -> bool:
    return isinstance(value, str) and SEMANTIC_ID.fullmatch(value) is not None


def _check_id(value: object, path: str, issues: list[Issue], nullable: bool = False) -> None:
    if value is None and nullable:
        return
    if not _is_id(value):
        issues.append(
            Issue(path, "must be a semantic id or null" if nullable else "must be a semantic id")
        )


def _is_exact_int(value: object, expected: int) -> bool:
    # JSON `true` is a Python bool (an int subclass) and must not pass as version 1.
    return type(value) is int and value == expected


def _check_envelope(raw: dict, schema: str, issues: list[Issue]) -> None:
    if raw.get("schema") != schema:
        issues.append(Issue("schema", f'must be "{schema}"'))
    if not _is_exact_int(raw.get("version"), VERSION):
        issues.append(Issue("version", f"must be {VERSION}"))
    signal_id = raw.get("signalId")
    if not isinstance(signal_id, str) or SIGNAL_ID.fullmatch(signal_id) is None:
        issues.append(Issue("signalId", "must be 8 to 64 letters, digits or hyphens"))


def validate_signal(raw: object) -> list[Issue]:
    """Every reason `raw` is not a v1 adventure signal (empty when it is). Never raises."""
    if not isinstance(raw, dict):
        return [Issue("", "must be an object")]
    issues: list[Issue] = []
    _strict_keys(raw, SIGNAL_KEYS, "", issues)
    _check_envelope(raw, SIGNAL_SCHEMA, issues)
    _check_id(raw.get("realmId"), "realmId", issues)
    if "adventureId" in raw:
        _check_id(raw["adventureId"], "adventureId", issues, nullable=True)
    session_ref = raw.get("sessionRef")
    if session_ref is not None and (
        not isinstance(session_ref, str) or UUID.fullmatch(session_ref) is None
    ):
        issues.append(Issue("sessionRef", "must be a UUID or null"))
    kind = raw.get("type")
    payload = raw.get("payload")
    if not isinstance(kind, str) or kind not in PAYLOAD_FIELDS:
        issues.append(Issue("type", "is not a v1 adventure signal type"))
    elif not isinstance(payload, dict):
        issues.append(Issue("payload", "must be an object"))
    else:
        fields = PAYLOAD_FIELDS[kind]
        _strict_keys(payload, fields, "payload", issues)
        for field in fields:
            if field in payload:
                _check_id(payload[field], f"payload.{field}", issues)
    return issues


def _check_component(value: object, issues: list[Issue]) -> None:
    path = "component"
    if not isinstance(value, dict):
        issues.append(Issue(path, "must be an object or null"))
        return
    _strict_keys(value, COMPONENT_KEYS, path, issues)
    _check_id(value.get("componentId"), f"{path}.componentId", issues)
    if value.get("kind") not in COMPONENT_KINDS:
        issues.append(Issue(f"{path}.kind", "is not a v1 component kind"))
    _check_id(value.get("npcId"), f"{path}.npcId", issues, nullable=True)
    cue = value.get("cue")
    if cue is not None and cue not in CUES:
        issues.append(Issue(f"{path}.cue", "must be a v1 cue or null"))
    lines = value.get("lines")
    if not (
        isinstance(lines, list)
        and 1 <= len(lines) <= MAX_DECISION_LINES
        and all(
            isinstance(line, str)
            and js_trim(line)
            and js_length(line) <= MAX_DECISION_LINE_LENGTH
            for line in lines
        )
    ):
        issues.append(
            Issue(
                f"{path}.lines",
                f"must be 1 to {MAX_DECISION_LINES} non-empty lines of at most "
                f"{MAX_DECISION_LINE_LENGTH} characters",
            )
        )


def validate_decision(raw: object) -> list[Issue]:
    """Every reason `raw` is not a v1 adventure decision (empty when it is). Never raises."""
    if not isinstance(raw, dict):
        return [Issue("", "must be an object")]
    issues: list[Issue] = []
    _strict_keys(raw, DECISION_KEYS, "", issues)
    _check_envelope(raw, DECISION_SCHEMA, issues)
    source = raw.get("source")
    if source not in SOURCES:
        issues.append(Issue("source", "must be AI, FALLBACK or DISABLED"))
    component = raw.get("component")
    if component is not None:
        if source == "DISABLED":
            issues.append(Issue("component", "must be null when source is DISABLED"))
        _check_component(component, issues)
    return issues


# --- the model's reply (Django only; never on the wire to a client) ----------------------------

CHOICE_OUTPUT_SCHEMA_VERSION = 1

CHOICE_OUTPUT_SCHEMA = {
    "type": "object",
    "properties": {
        "componentId": {"type": "string", "description": "One id copied from the candidates."},
        "safetyDisposition": {"type": "string", "enum": ["ALLOW", "REDIRECT", "STOP"]},
    },
    "required": ["componentId", "safetyDisposition"],
    "additionalProperties": False,
}


def validate_choice(
    raw: object, *, eligible: dict[str, dict], default_turn: dict
) -> Valid | Invalid:
    """The model's pick must be exactly an id in the server's eligible set.

    `eligible` maps each eligible id to its authored turn (`{componentId, spokenText,
    safetyDisposition}`); the turn returned is that authored one, never anything the model wrote.
    The shape is closed. A REDIRECT or STOP is a valid answer that needs no id (the pipeline then
    records a safety event and shows the default). Same rules as `validate_castle_choice`.
    """
    if not isinstance(raw, dict) or set(raw) != {"componentId", "safetyDisposition"}:
        return Invalid("Response did not have exactly componentId and safetyDisposition.")
    disposition = raw["safetyDisposition"]
    if disposition not in DISPOSITIONS:
        return Invalid("safetyDisposition was not a known value.")
    if disposition != "ALLOW":
        return Valid({**default_turn, "safetyDisposition": disposition})
    component_id = raw["componentId"]
    if not isinstance(component_id, str) or component_id not in eligible:
        return Invalid("componentId was not one of the candidates.")
    return Valid({**eligible[component_id], "safetyDisposition": "ALLOW"})


def area_of(signal: dict) -> str | None:
    """The 3D Area a valid signal names, if it names one."""
    return signal["payload"].get("areaId")


def decision(signal_id: str, source: str, component: dict | None) -> dict:
    """A v1 decision. `component` is already in the wire shape (`COMPONENT_KEYS`)."""
    return {
        "schema": DECISION_SCHEMA,
        "version": VERSION,
        "signalId": signal_id,
        "source": source,
        "component": component,
    }
