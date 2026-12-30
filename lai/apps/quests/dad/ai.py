"""DAD's optional, bounded model choice of the next adventure (LAI-AI-06 and AI-07, N9).

The deterministic path (`select.select_next`) ranks the adventures (the director's one ranking,
N3 included) and keeps only those the entry gate's START rule lets the child start. This module
may let a model pick one of the first `MAX_OPTIONS` of them, and nothing else:

1. **When.** `LAI_DAD_ENABLED` and `LAI_DAD_AI_SELECTION_ENABLED` are on, ALE reports that the
   parent left adaptive play on (`ale.v0` `adaptive_enabled(child) is True`, N3), and there is
   more than one option. `None` (ALE off or unavailable) counts as not on, so **the AI selection
   runs only with `LAI_ALE_ENABLED` on too (mode M1)**; with ALE off it fails closed to the
   deterministic choice (section 12), and production never depends on ALE.
   Otherwise no call is made and the deterministic first option stands.
2. **How.** One `TurnSpec` through the one shared pipeline (`run_turn`), the D3 pattern of
   `apps.ai.services.director_pacing`: the parent's AI switch, provider and kill switches, usage
   limits and budgets, breaker, Guardrail, audit and metrics apply unchanged. The route is the
   director's (`RouteName.ADVENTURE_DIRECTOR`), so no new route or migration.
3. **What the model sees.** Closed values only: the age band and the options (adventure slugs
   and their objective codes, from the catalog). Never a name, id, session, history or text.
4. **What is used.** `validate_selection` accepts only a slug among the options; any failure,
   REDIRECT or STOP gives the deterministic first option. The model cannot add an adventure, so
   it cannot bypass an unlock, a destination, an age band or the parent's settings, and it
   writes nothing (the pipeline writes its audit row, safety event and usage counters only).

No time pressure and no rewards: the reply is one slug, and nothing here schedules, times,
scores or awards anything.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from functools import partial

from apps.ai.contracts import DISPOSITIONS, Invalid, Valid
from apps.ai.models import ContextSource, RouteName
from apps.ai.prompts import ADVENTURE_SELECTION_PERSONA
from apps.ai.services.pipeline import TurnSpec, run_turn

from .flags import ai_selection_enabled

#: How many eligible adventures, best first, the model may choose among.
MAX_OPTIONS = 3

INPUT_CATEGORY = "ADVENTURE_DIRECTOR_SELECTION"
SCHEMA_VERSION = 1
REPLY_FIELDS = (
    "adventureSlug (string, copied exactly from options), "
    "safetyDisposition (ALLOW, REDIRECT or STOP)."
)


@dataclass(frozen=True)
class Option:
    """One eligible adventure: catalog values only."""

    slug: str
    objectives: tuple[str, ...]


@dataclass(frozen=True)
class Choice:
    source: str  # "AI" or "DETERMINISTIC"
    slug: str


def output_schema(options: Sequence[Option]) -> dict:
    return {
        "type": "object",
        "properties": {
            "adventureSlug": {
                "type": "string",
                "enum": [o.slug for o in options],
                "description": "One adventureSlug copied from the options.",
            },
            "safetyDisposition": {"type": "string", "enum": list(DISPOSITIONS)},
        },
        "required": ["adventureSlug", "safetyDisposition"],
        "additionalProperties": False,
    }


def selection_turn(slug: str, disposition: str = "ALLOW") -> dict:
    """The pipeline turn for one slug. No words for a child, so the output policy has nothing to
    pass or fail."""
    return {"adventureSlug": slug, "spokenText": "", "safetyDisposition": disposition}


def validate_selection(raw: object, *, eligible: tuple[str, ...], default: str) -> Valid | Invalid:
    """Exactly `adventureSlug` and `safetyDisposition`; the slug one of `eligible`."""
    if not isinstance(raw, dict) or set(raw) != {"adventureSlug", "safetyDisposition"}:
        return Invalid("Response did not have exactly adventureSlug and safetyDisposition.")
    disposition = raw["safetyDisposition"]
    if disposition not in DISPOSITIONS:
        return Invalid("safetyDisposition was not a known value.")
    if disposition != "ALLOW":
        return Valid(selection_turn(default, disposition))
    slug = raw["adventureSlug"]
    if not isinstance(slug, str) or slug not in eligible:
        return Invalid("adventureSlug was not one of the options.")
    return Valid(selection_turn(slug))


def build_spec(child, options: Sequence[Option]) -> TurnSpec:
    slugs = tuple(o.slug for o in options)
    default = slugs[0]
    return TurnSpec(
        route="adventure",
        route_name=RouteName.ADVENTURE_DIRECTOR,
        persona=ADVENTURE_SELECTION_PERSONA,
        output_schema=output_schema(options),
        schema_name="adventure_director_selection",
        output_schema_version=SCHEMA_VERSION,
        input_category=INPUT_CATEGORY,
        disposition_category="adventure-director-selection",
        context_source=ContextSource.DJANGO_CATALOG,
        # The age band is a closed enum; slugs and objective codes are catalog values that
        # passed the server's own eligibility. No client value, no text.
        trusted_context={
            "ageBand": child.age_band,
            "options": [
                {"adventureSlug": o.slug, "objectives": list(o.objectives)} for o in options
            ],
        },
        untrusted_context={},
        reply_fields=REPLY_FIELDS,
        validate=partial(validate_selection, eligible=slugs, default=default),
        fallback=lambda _reuse: selection_turn(default),
        redirect=lambda disposition: selection_turn(default, disposition),
        fake_hints={"selectionOptions": list(slugs)},
        step_id="dad:select",
        cacheable=True,
    )


def adaptive_from(learning) -> Callable[[object], bool]:
    """Whether ALE says adaptive play is on for a child; False without ALE or a clear True."""

    def adaptive(child) -> bool:
        if learning is None:
            return False
        return learning.adaptive_enabled(child) is True

    return adaptive


def choose(child, options: Sequence[Option], *, adaptive: Callable[[object], bool]) -> Choice:
    """The adventure among `options` (eligible, best first; at least one). `adaptive` is asked
    only when a model call could otherwise run, so a deterministic choice reads nothing more."""
    options = tuple(options)[:MAX_OPTIONS]
    default = options[0].slug
    if len(options) < 2 or not ai_selection_enabled():
        return Choice("DETERMINISTIC", default)
    if not adaptive(child):
        return Choice("DETERMINISTIC", default)
    result = run_turn(child, build_spec(child, options))
    picked = result.turn.get("adventureSlug")
    allowed = result.turn.get("safetyDisposition") == "ALLOW"
    if result.source == "AI" and allowed and picked in {o.slug for o in options}:
        return Choice("AI", picked)
    return Choice("DETERMINISTIC", default)
