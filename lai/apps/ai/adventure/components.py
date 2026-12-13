"""Authored AI Adventure Engine components (LAI-AI-02): the validated catalog and eligibility.

A component is staff-authored presentation for one kind of moment: the words for each age band,
an optional speaking NPC, a closed presentation cue and a one-word mood tag. **A component is
never progress.** Showing one grants, records and changes nothing.

`component_problems` is the one validator. It runs on every seed entry when the catalog loads and
is what a future Django Admin revision workflow (the castle's ADR-065 pattern) calls on save and
on publish. Copy rules are the AI output rules plus the castle's no-pressure rule, so an authored
line meets at least the bar a model's line must.

`eligible` and `default_component` are pure and deterministic: the same catalog, signal and age
band always give the same set and the same default (highest weight, then id). The model, when
allowed, only picks one id from `eligible`; it never sees the words.

Storage: `components.json` is the seed and, until a reviewed revision model exists, the only
source (docs/ai/AI_ADVENTURE_ENGINE.md section 6). The client keeps no catalog.
"""

from __future__ import annotations

import json
import logging
import re
from functools import cache
from pathlib import Path

from ..content_safety import (
    authored_copy_requests_personal_information,
    boundary_violations,
    contains_url,
)
from ..contracts import _NPC_GAMEPLAY_CLAIM
from ..jscompat import js_length, js_trim
from ..limits import MAX_SPOKEN_LENGTH_BY_AGE_BAND
from ..services.safety import _MASTERY_OR_REWARD
from . import contracts

logger = logging.getLogger("lai.ai")

SEED_PATH = Path(__file__).parent / "components.json"

BANDS = tuple(MAX_SPOKEN_LENGTH_BY_AGE_BAND)
TAGS = ("calm", "curious", "warm", "playful", "brave")
MIN_WEIGHT, MAX_WEIGHT = 1, 10

#: Which moments each kind may answer. A hint is offered only when help is wanted or a child is
#: retrying; encouragement never greets an arrival; ambience only sets a scene.
KIND_TRIGGERS: dict[str, frozenset[str]] = {
    "NARRATION": frozenset({"area.entered", "quest.step.started"}),
    "AMBIENT_CUE": frozenset({"area.entered"}),
    "HINT_OFFER": frozenset({"help.requested", "challenge.retried"}),
    "ENCOURAGEMENT": frozenset({"challenge.retried", "quest.step.completed"}),
}

BODY_KEYS = frozenset(
    {
        "id",
        "kind",
        "realmId",
        "adventureId",
        "areaId",
        "triggers",
        "bands",
        "weight",
        "npcId",
        "cue",
        "tag",
        "lines",
    }
)

#: Copy that pressures a child or implies something was earned (ADR-065's castle rule, widened).
_PRESSURE = re.compile(
    r"tomorrow|come back|streak|countdown|hurry|miss(ed)? you|reward|unlock|level(l?ed)? up"
    r"|time is running|before it'?s too late",
    re.IGNORECASE,
)
_EM_DASH = "—"


def copy_problems(text: str) -> list[str]:
    """Why an authored line may not reach a child (empty when it may). Never echoes the text."""
    problems = []
    if contains_url(text):
        problems.append("contains a URL")
    if authored_copy_requests_personal_information(text):
        problems.append("asks for personal information")
    for category in boundary_violations(text):
        problems.append(f"breaks the {category} boundary")
    if _EM_DASH in text:
        problems.append("contains an em dash")
    if _MASTERY_OR_REWARD.search(text) or _NPC_GAMEPLAY_CLAIM.search(text):
        problems.append("claims a reward, an unlock or a result")
    if _PRESSURE.search(text):
        problems.append("pressures the child or implies a reward")
    return problems


def _is_id(value: object) -> bool:
    return isinstance(value, str) and contracts.SEMANTIC_ID.fullmatch(value) is not None


def component_problems(body: object) -> list[str]:
    """Every reason `body` cannot be served as a component (empty when it can)."""
    if not isinstance(body, dict):
        return ["$: must be a JSON object"]
    problems: list[str] = []
    unknown, missing = set(body) - BODY_KEYS, BODY_KEYS - set(body)
    if unknown:
        problems.append(f"$: unknown fields {', '.join(sorted(unknown))}")
    if missing:
        problems.append(f"$: missing fields {', '.join(sorted(missing))}")
        return problems

    for key in ("id", "realmId"):
        if not _is_id(body[key]):
            problems.append(f"$.{key}: must be a semantic id")
    for key in ("adventureId", "areaId", "npcId"):
        if body[key] is not None and not _is_id(body[key]):
            problems.append(f"$.{key}: must be a semantic id or null")
    kind = body["kind"]
    if kind not in KIND_TRIGGERS:
        problems.append(f"$.kind: must be one of {', '.join(contracts.COMPONENT_KINDS)}")
    if body["cue"] is not None and body["cue"] not in contracts.CUES:
        problems.append(f"$.cue: must be one of {', '.join(contracts.CUES)} or null")
    if body["tag"] not in TAGS:
        problems.append(f"$.tag: must be one of {', '.join(TAGS)}")
    weight = body["weight"]
    if type(weight) is not int or not MIN_WEIGHT <= weight <= MAX_WEIGHT:
        problems.append(f"$.weight: must be an integer from {MIN_WEIGHT} to {MAX_WEIGHT}")

    triggers = body["triggers"]
    if not (isinstance(triggers, list) and triggers and len(set(triggers)) == len(triggers)):
        problems.append("$.triggers: must be a non-empty list without repeats")
    else:
        for trigger in triggers:
            if trigger not in contracts.SIGNAL_TYPES:
                problems.append(f"$.triggers: {trigger!r} is not a signal type")
            elif kind in KIND_TRIGGERS and trigger not in KIND_TRIGGERS[kind]:
                problems.append(f"$.triggers: a {kind} component cannot answer {trigger}")
        if body["areaId"] is not None and set(triggers) != {"area.entered"}:
            problems.append("$.areaId: only an area.entered component may name an area")

    bands = body["bands"]
    if not (
        isinstance(bands, list)
        and bands
        and set(bands) <= set(BANDS)
        and len(set(bands)) == len(bands)
    ):
        problems.append(f"$.bands: must be a non-empty list of {', '.join(BANDS)}")
        return problems
    lines = body["lines"]
    if not isinstance(lines, dict) or set(lines) != set(bands):
        problems.append("$.lines: must have exactly one entry per listed band")
        return problems
    for band in bands:
        band_lines = lines[band]
        where = f"$.lines.{band}"
        if not (
            isinstance(band_lines, list) and 1 <= len(band_lines) <= contracts.MAX_DECISION_LINES
        ):
            problems.append(f"{where}: must be 1 to {contracts.MAX_DECISION_LINES} lines")
            continue
        limit = MAX_SPOKEN_LENGTH_BY_AGE_BAND[band]
        for index, line in enumerate(band_lines):
            if not isinstance(line, str) or not js_trim(line):
                problems.append(f"{where}[{index}]: must be non-empty text")
                continue
            if js_length(line) > limit:
                problems.append(f"{where}[{index}]: longer than {limit} characters")
            problems.extend(f"{where}[{index}]: {p}" for p in copy_problems(line))
    return problems


@cache
def _seed() -> tuple[dict, ...]:
    data = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    served, seen = [], set()
    for body in data["components"]:
        problems = component_problems(body)
        component_id = body.get("id") if isinstance(body, dict) else None
        if component_id in seen:
            problems.append("$.id: duplicate")
        if problems:
            # Ids only: never the copy (it could be the thing that failed a safety rule).
            logger.error(
                "ai.adventure invalid component skipped",
                extra={"component_id": str(component_id)[:128], "problems": len(problems)},
            )
            continue
        seen.add(component_id)
        served.append(body)
    return tuple(served)


def catalog() -> tuple[dict, ...]:
    """The servable components: every seed entry that passes `component_problems`."""
    return _seed()


def eligible(components: tuple[dict, ...], signal: dict, band: str) -> list[dict]:
    """The components that may answer this valid signal for this age band, best default first.

    Eligibility is the server's alone: realm, adventure, area, trigger and band must all match.
    A component with no adventure (or no area) applies throughout its realm.
    """
    area = contracts.area_of(signal)
    matches = [
        c
        for c in components
        if c["realmId"] == signal["realmId"]
        and c["adventureId"] in (None, signal["adventureId"])
        and c["areaId"] in (None, area)
        and signal["type"] in c["triggers"]
        and band in c["bands"]
    ]
    return sorted(matches, key=lambda c: (-c["weight"], c["id"]))


def default_component(eligible_components: list[dict]) -> dict | None:
    """The deterministic default: the first of `eligible`'s order, or None when nothing fits."""
    return eligible_components[0] if eligible_components else None


def public_component(component: dict, band: str) -> dict:
    """The wire shape (`contracts.COMPONENT_KEYS`) for one age band."""
    return {
        "componentId": component["id"],
        "kind": component["kind"],
        "npcId": component["npcId"],
        "cue": component["cue"],
        "lines": list(component["lines"][band]),
    }
