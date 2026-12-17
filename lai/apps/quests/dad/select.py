"""`select_next` (contract `dad.v0`, section 5.4): the deterministic fallback selection.

Composes what exists; adds no selector (D-AI-2):

1. **Adventure.** The ALE-classified ranking in `apps.education.director`, read whole through its
   one function `ranked_candidates` (need weight per skill unless the parent turned adaptive play
   off, N3; completed and recent penalties; stable ties), best first. Its candidate filter checks
   only the Island's travel lock, so each candidate is then put through the Adventure entry gate's
   START rule (`WorldState.adventure_state(...)["mayStartNew"]`: Island, Place, seasons, band,
   unlock requirement). The first one the child may start is selected, so DAD never bypasses an
   unlock.
2. **Objective.** ALE's recommendation among the adventure's objectives when ALE answered
   (`source` `ENGINE`); otherwise the adventure's first authored objective.
3. **Mechanic.** The first registered EML puzzle mechanic (by id) that practises that objective,
   serves the band and needs no jump; none when the registry is unavailable. Only the `puzzle:`
   family: `step:` and `challenge:` ids are flag-only until owner decision N10.

Deterministic for a given database state, ports and `now`. No AI (`source` is never `AI` in this
slice), no writes, no child data in the result. With `LAI_DAD_ENABLED` off nothing is selected
(`source` `FALLBACK`, reason `DISABLED`).

DAD names an adventure only when the server's START rule (`mayStartNew`) allows a new attempt. It
makes no lifecycle decision: which action the child takes (Continue, Start Over, Play Again) and
when Start Over is offered (gap G19, open) stay with the entry gate and WSE.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import datetime

from apps.catalog.models import Adventure
from apps.education import director

from . import ports
from .flags import dad_enabled
from .validate import PUZZLE_FAMILY, _jump_only, _serves_band

CONTRACT = "dad.v0"
DETERMINISTIC = "DETERMINISTIC"
FALLBACK = "FALLBACK"

REASONS = (
    "DISABLED",
    "NO_ELIGIBLE_ADVENTURE",
    "RANKED_BY_NEED",
    "ALE_OBJECTIVE",
    "AUTHORED_OBJECTIVE",
    "NO_OBJECTIVE",
    "MECHANIC_REGISTERED",
    "NO_MECHANIC",
)

DEFAULT = object()


@dataclass(frozen=True)
class Selection:
    source: str
    adventure_slug: str | None = None
    location_slug: str | None = None
    objective: str | None = None
    difficulty: str | None = None
    mechanic_id: str | None = None
    starting_hint_level: int | None = None
    reasons: tuple[str, ...] = field(default_factory=tuple)

    def as_dict(self) -> dict:
        return {
            "contract": CONTRACT,
            "source": self.source,
            "adventure": (
                {"slug": self.adventure_slug, "locationSlug": self.location_slug}
                if self.adventure_slug
                else None
            ),
            "objective": self.objective,
            "difficulty": self.difficulty,
            "mechanicId": self.mechanic_id,
            "startingHintLevel": self.starting_hint_level,
            "reasons": list(self.reasons),
        }


def select_next(
    child,
    context: Mapping | None = None,
    *,
    learning=DEFAULT,
    registry=DEFAULT,
    world: ports.WorldState | None = None,
    now: datetime | None = None,
) -> Selection:
    """The next adventure, objective and mechanic for `child` (already scoped by the caller).

    `context` may restrict the choice to one Island (`{"worldSlug": ...}`, realm-specific
    restrictions) and leave out adventures (`{"exclude": [slug, ...]}`).
    """
    if not dad_enabled():
        return Selection(FALLBACK, reasons=("DISABLED",))
    context = context if isinstance(context, Mapping) else {}
    world = world or ports.default_world_state()
    learning = ports.default_learning_engine() if learning is DEFAULT else learning
    registry = ports.default_registry() if registry is DEFAULT else registry

    chosen = _first_startable(child, _ranking(child, now), context, world)
    if chosen is None:
        return Selection(DETERMINISTIC, reasons=("NO_ELIGIBLE_ADVENTURE",))
    candidate, adventure = chosen
    reasons = ["RANKED_BY_NEED"]

    objective, difficulty, hint_level = _objective(
        child, candidate.objective_ids, learning, reasons
    )
    mechanic_id = _mechanic(child.age_band, objective, registry)
    reasons.append("MECHANIC_REGISTERED" if mechanic_id else "NO_MECHANIC")
    return Selection(
        DETERMINISTIC,
        adventure_slug=adventure.slug,
        location_slug=adventure.location.slug if adventure.location_id else None,
        objective=objective,
        difficulty=difficulty,
        mechanic_id=mechanic_id,
        starting_hint_level=hint_level,
        reasons=tuple(reasons),
    )


def _ranking(child, now: datetime | None) -> list[tuple[director.Candidate, int]]:
    """The director's single full ranking (`director.ranked_candidates`, with its N3 guard)."""
    return [(c, s.score) for c, s in director.ranked_candidates(child, now=now)]


def _first_startable(child, ranking, context: Mapping, world: ports.WorldState):
    exclude = set(context.get("exclude") or ())
    world_slug = context.get("worldSlug")
    slugs = [c.slug for c, _ in ranking if c.slug not in exclude]
    adventures = {
        a.slug: a
        for a in Adventure.objects.filter(slug__in=slugs).select_related("location__world", "world")
    }
    for candidate, _score in ranking:
        adventure = adventures.get(candidate.slug)
        if adventure is None:
            continue
        if world_slug is not None and _world_slug(adventure) != world_slug:
            continue
        if world.adventure_state(child, adventure).get("mayStartNew") is True:
            return candidate, adventure
    return None


def _world_slug(adventure) -> str | None:
    if adventure.location_id and adventure.location.world_id:
        return adventure.location.world.slug
    return adventure.world.slug if getattr(adventure, "world_id", None) else None


#: ALE's `startingHintLevel` values DAD passes on (ale.v0): never raised, anything else dropped.
HINT_LEVELS = (0, 1)


def _objective(child, objective_ids, learning, reasons: list[str]):
    """(objective, difficulty, startingHintLevel). ALE's answer is used only from the ENGINE and
    for an offered objective; its information-only fields (curriculum, progression, realms, gaps)
    are not read, so they can never lock or refuse (nge.v0 section 4.1 rule 5)."""
    if not objective_ids:
        reasons.append("NO_OBJECTIVE")
        return None, None, None
    if learning is not None:
        answer = learning.recommend(child, {"objectives": list(objective_ids), "mechanics": []})
        answer = answer if isinstance(answer, Mapping) else {}
        recommended = answer.get("recommendation")
        recommended = recommended if isinstance(recommended, Mapping) else {}
        objective, difficulty = recommended.get("objective"), recommended.get("difficulty")
        if answer.get("source") == "ENGINE" and objective in objective_ids:
            reasons.append("ALE_OBJECTIVE")
            hint = recommended.get("startingHintLevel")
            hint = hint if type(hint) is int and hint in HINT_LEVELS else None
            return objective, difficulty if isinstance(difficulty, str) else None, hint
    reasons.append("AUTHORED_OBJECTIVE")
    return objective_ids[0], None, None


def _mechanic(band: str, objective: str | None, registry) -> str | None:
    if registry is None or objective is None:
        return None
    fitting = [
        d
        for d in registry.registry()
        if d.mechanic_id.startswith(f"{PUZZLE_FAMILY}:")
        and objective in tuple(d.skill_codes)
        and _serves_band(d, band)
        and not _jump_only(d)
    ]
    return min((d.mechanic_id for d in fitting), default=None)
