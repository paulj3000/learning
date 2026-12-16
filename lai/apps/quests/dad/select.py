"""`select_next` (contract `dad.v0`, section 5.4): the deterministic fallback selection.

Composes what exists; adds no selector (D-AI-2):

1. **Adventure.** The ALE-classified ranking in `apps.education.director` (need weight per skill,
   completed and recent penalties, stable ties), best first. Its candidate filter checks only the
   Island's travel lock, so each candidate is then put through the Adventure entry gate's START
   rule (`WorldState.adventure_state(...)["mayStartNew"]`: Island, Place, seasons, band, unlock
   requirement). The first one the child may start is selected, so DAD never bypasses an unlock.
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

from django.utils import timezone

from apps.catalog.models import Adventure
from apps.education import director, mastery
from apps.education.models import SkillProgress
from apps.game_sessions.models import AdventureSession, SessionKind, SessionStatus
from apps.progression.services import world_change_keys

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
    world = world or ports.EntryGateWorldState()
    learning = ports.default_learning_engine() if learning is DEFAULT else learning
    registry = ports.default_registry() if registry is DEFAULT else registry

    chosen = _first_startable(child, _ranking(child, now), context, world)
    if chosen is None:
        return Selection(DETERMINISTIC, reasons=("NO_ELIGIBLE_ADVENTURE",))
    candidate, adventure = chosen
    reasons = ["RANKED_BY_NEED"]

    objective, difficulty = _objective(child, candidate.objective_ids, learning, reasons)
    mechanic_id = _mechanic(child.age_band, objective, registry)
    reasons.append("MECHANIC_REGISTERED" if mechanic_id else "NO_MECHANIC")
    return Selection(
        DETERMINISTIC,
        adventure_slug=adventure.slug,
        location_slug=adventure.location.slug if adventure.location_id else None,
        objective=objective,
        difficulty=difficulty,
        mechanic_id=mechanic_id,
        reasons=tuple(reasons),
    )


def _ranking(child, now: datetime | None) -> list[tuple[director.Candidate, int]]:
    """The director's full ranking (not cut to its three suggestions), from its own functions."""
    now_iso = (now or timezone.now()).isoformat()
    sessions = list(
        AdventureSession.objects.for_child(child)
        .filter(kind=SessionKind.ADVENTURE, adventure__isnull=False)
        .order_by("-last_activity_at", "-started_at")
        .values_list("adventure__slug", "status")
    )
    completed = {slug for slug, status in sessions if status == SessionStatus.COMPLETED}
    recent = [slug for slug, _ in sessions]
    skill_ids = director.skills_for_age_band(child.age_band)
    counts = {
        row.learning_objective_code: mastery.counts_of(row)
        for row in SkillProgress.objects.for_child(child).filter(
            learning_objective_code__in=skill_ids
        )
    }
    needs = director.need_weights(director.mastery_summaries(skill_ids, counts, now_iso))
    candidates = director.candidate_adventures(child.age_band, world_change_keys(child))
    by_slug = {c.slug: c for c in candidates}
    return [
        (by_slug[s.adventure_slug], s.score)
        for s in director.rank(candidates, needs, completed, recent)
    ]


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


def _objective(child, objective_ids, learning, reasons: list[str]):
    if not objective_ids:
        reasons.append("NO_OBJECTIVE")
        return None, None
    if learning is not None:
        answer = learning.recommend(child, {"objectives": list(objective_ids), "mechanics": []})
        recommended = (answer.get("recommendation") or {}) if isinstance(answer, Mapping) else {}
        if answer.get("source") == "ENGINE" and recommended.get("objective") in objective_ids:
            reasons.append("ALE_OBJECTIVE")
            return recommended["objective"], recommended.get("difficulty")
    reasons.append("AUTHORED_OBJECTIVE")
    return objective_ids[0], None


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
