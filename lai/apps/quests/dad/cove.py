"""Phase 4 reference (Treasure Cove, N5): DAD names the next chest challenge in a 3D Area.

`select_challenge(child, region_id)` answers which chest the child should try next, and nothing
else. It never opens a session, issues an attempt, grades, scores or writes. The child plays it
through the existing panels and routes (`regions/<id>/session/`, then
`sessions/<id>/chests/<entity>/challenge/` and `attempts/<id>/answer/`), whose outcome the server
grades and records as skill evidence (`record_attempt_evidence`). Uses the region's existing
layout and content only.

The rule, deterministic:

1. **Flag.** `LAI_DAD_ENABLED` off: `FALLBACK`, `DISABLED`, nothing read.
2. **Area open.** The region must be open for this child in `wse.v0` (`world_state` unlocks,
   `destination_access`); otherwise `AREA_NOT_OPEN`.
3. **Chests in authored order** (`sort_order`, then id: Pip's story order). A chest is eligible
   when the server's own rules say it is not yet opened and not locked (`chest_lock`: PROGRESS,
   ITEM, PUZZLE; `ports.PlayChestRules`), it is not a replay (practice) chest, and it has a
   published challenge for the child's age band whose EML mechanic
   (`challenge:<operation>`, registered under N10) is registered, serves the band, practises the
   challenge's skill and needs no jump. The first eligible chest is chosen. Adaptive play never
   reorders the chests (the locks already enforce the story); it only sets the starting hint.
4. **Hint.** ALE's `startingHintLevel` (0 or 1) when ALE answers from the ENGINE for the
   challenge's skill; otherwise none. So adaptive off (M2) and ALE off give no hint and the same
   chest.
5. **Next activity.** No eligible chest left (`NO_ELIGIBLE_CHALLENGE`; some may still be locked):
   `next` is `select_next` for the child, the next adventure by the director's ranking and the
   entry gate's START rule.

No model call happens here, so AI unavailable (M3) changes nothing in this answer.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field

from . import ports
from .flags import dad_enabled
from .select import AI, DETERMINISTIC, FALLBACK, HINT_LEVELS, Selection, select_next
from .validate import _jump_only, _serves_band

CHALLENGE_FAMILY = "challenge"
REASONS = (
    "DISABLED",
    "AREA_NOT_OPEN",
    "AUTHORED_ORDER",
    "MECHANIC_REGISTERED",
    "ALE_HINT",
    "NO_ELIGIBLE_CHALLENGE",
)


@dataclass(frozen=True)
class ChallengeSelection:
    source: str
    region_id: str
    chest_id: str | None = None
    mechanic_id: str | None = None
    objective: str | None = None
    starting_hint_level: int | None = None
    reasons: tuple[str, ...] = field(default_factory=tuple)
    next: Selection | None = None

    def as_dict(self) -> dict:
        return {
            "contract": "dad.v0",
            "source": self.source,
            "regionId": self.region_id,
            "challenge": (
                {
                    "chestId": self.chest_id,
                    "mechanicId": self.mechanic_id,
                    "objective": self.objective,
                }
                if self.chest_id
                else None
            ),
            "startingHintLevel": self.starting_hint_level,
            "reasons": list(self.reasons),
            "next": self.next.as_dict() if self.next else None,
        }


_UNSET = object()


def select_challenge(
    child,
    region_id: str,
    *,
    registry=_UNSET,
    learning=_UNSET,
    world=None,
    chests: ports.ChestRules | None = None,
    next_world=None,
) -> ChallengeSelection:
    """The next chest challenge in `region_id` for `child` (already scoped by the caller)."""
    if not dad_enabled():
        return ChallengeSelection(FALLBACK, region_id, reasons=("DISABLED",))
    wse = world or ports.default_world_state()
    unlocks = wse.world_state(child).get("unlocks") or {}
    if region_id not in (unlocks.get("regions") or ()):
        return ChallengeSelection(DETERMINISTIC, region_id, reasons=("AREA_NOT_OPEN",))
    registry = ports.default_registry() if registry is _UNSET else registry
    learning = ports.default_learning_engine() if learning is _UNSET else learning
    rules = chests or ports.PlayChestRules()

    for chest, spec, mechanic_id in _eligible(child, region_id, registry, rules):
        reasons = ["AUTHORED_ORDER", "MECHANIC_REGISTERED"]
        hint = _hint(child, spec.skill_id, learning)
        if hint is not None:
            reasons.append("ALE_HINT")
        return ChallengeSelection(
            DETERMINISTIC,
            region_id,
            chest_id=chest.entity_id,
            mechanic_id=mechanic_id,
            objective=spec.skill_id,
            starting_hint_level=hint,
            reasons=tuple(reasons),
        )
    following = select_next(child, learning=learning, registry=registry, world=next_world)
    source = AI if following.source == AI else DETERMINISTIC
    return ChallengeSelection(source, region_id, reasons=("NO_ELIGIBLE_CHALLENGE",), next=following)


def _eligible(child, region_id: str, registry, rules: ports.ChestRules):
    """Eligible chests in authored order, each with its band spec and mechanic id."""
    from apps.core.content_status import ContentStatus
    from apps.education.challenges import SKILL_RULES
    from apps.regions.models import ChestPresentation, TreasureChest

    if registry is None:
        return
    chests = (
        TreasureChest.objects.filter(
            region__region_id=region_id, region__status=ContentStatus.PUBLISHED
        )
        .select_related("region__location", "required_item")
        .order_by("sort_order", "entity_id")
    )
    for chest in chests:
        if chest.presentation == ChestPresentation.REPLAY:
            continue
        spec = chest.challenge_for(child.age_band)
        if spec is None or spec.status != ContentStatus.PUBLISHED:
            continue
        rule = SKILL_RULES.get(spec.skill_id)
        if rule is None:
            continue
        mechanic_id = f"{CHALLENGE_FAMILY}:{rule.operation}"
        try:
            definition = registry.definition(mechanic_id)
        except LookupError:
            continue
        if (
            definition is None
            or not _serves_band(definition, child.age_band)
            or _jump_only(definition)
            or spec.skill_id not in tuple(definition.skill_codes)
        ):
            continue
        if rules.chest_is_open(child, chest) or rules.chest_lock(child, chest) is not None:
            continue
        yield chest, spec, mechanic_id


def _hint(child, skill_id: str, learning) -> int | None:
    if learning is None:
        return None
    # Only the skill: naming the mechanic would add its other codes as candidates (LAI-09).
    answer = learning.recommend(child, {"objectives": [skill_id], "mechanics": []})
    answer = answer if isinstance(answer, Mapping) else {}
    recommended = answer.get("recommendation")
    recommended = recommended if isinstance(recommended, Mapping) else {}
    if answer.get("source") != "ENGINE" or recommended.get("objective") != skill_id:
        return None
    hint = recommended.get("startingHintLevel")
    return hint if type(hint) is int and hint in HINT_LEVELS else None
