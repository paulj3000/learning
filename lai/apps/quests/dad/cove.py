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
3. **Puzzles, then chests, each in authored order** (`sort_order`, then id: Pip's story order).
   - A published 3D Area puzzle (Pip's stages) is eligible when WSE says it is neither solved
     nor locked (`wse.v0` `region_state` puzzles), it has parameters for the child's band, and
     its `puzzle:<kind>` mechanic is registered, serves the band and needs no jump.
   - A chest is eligible when WSE says it is not opened and not locked (`region_state` chests,
     from the play orchestrator's `chest_is_open` and `chest_lock`: PROGRESS, ITEM, PUZZLE), it
     is not a replay (practice) chest, and it has a published challenge for the child's band
     whose `challenge:<operation>` mechanic (registered under N10) serves the band, practises
     the challenge's skill and needs no jump.
   - When the stages are published they open the chests, which are then PUZZLE-locked. The
     first eligible one is chosen. Adaptive play never reorders them (the locks enforce the
     story); it only sets the starting hint.
4. **Hint.** ALE's `startingHintLevel` (0 or 1) when ALE answers from the ENGINE for the
   challenge's skill; otherwise none. So adaptive off (M2) and ALE off give no hint and the same
   chest.
5. **Next activity.** No eligible challenge left (`NO_ELIGIBLE_CHALLENGE`), with
   `AREA_IN_PROGRESS` when something is still locked behind a step DAD does not name (picking up
   a key) or `AREA_COMPLETE` when everything is done. `next` is `select_next` for the child: the
   next adventure by the director's ranking and the entry gate's START rule.

Without `wse.v0` `region_state` (until LAI-10 adds it), no Area challenge is named
(`REGION_STATE_UNAVAILABLE`) and the next adventure is still offered. DAD never imports the play
orchestrator (`game_sessions.play`), the write path.

No model call happens here, so AI unavailable (M3) changes nothing in this answer.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field

from . import ports
from .flags import dad_enabled
from .select import AI, DETERMINISTIC, FALLBACK, HINT_LEVELS, Selection, select_next
from .validate import PUZZLE_FAMILY, _jump_only, _serves_band

CHALLENGE_FAMILY = "challenge"
REASONS = (
    "DISABLED",
    "AREA_NOT_OPEN",
    "AUTHORED_ORDER",
    "MECHANIC_REGISTERED",
    "ALE_HINT",
    "NO_ELIGIBLE_CHALLENGE",
    "AREA_IN_PROGRESS",
    "AREA_COMPLETE",
    "MECHANICS_UNAVAILABLE",
    "REGION_STATE_UNAVAILABLE",
)


class _State:
    """A `wse.v0` region state read once, indexed; malformed entries are dropped (fail closed)."""

    def __init__(self, view):
        view = view if isinstance(view, Mapping) else {}
        self.chests = _index(view.get("chests"), "entityId", {"open", "lockReason"})
        self.puzzles = _index(view.get("puzzles"), "puzzleId", {"solved", "locked"})


def _index(rows, key: str, fields: set[str]) -> dict[str, dict]:
    found = {}
    for row in rows if isinstance(rows, list) else ():
        if isinstance(row, Mapping) and isinstance(row.get(key), str) and fields <= set(row):
            found[row[key]] = dict(row)
    return found


@dataclass(frozen=True)
class ChallengeSelection:
    source: str
    region_id: str
    kind: str | None = None  # "PUZZLE" or "CHEST"
    entity_id: str | None = None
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
                    "kind": self.kind,
                    "entityId": self.entity_id,
                    "mechanicId": self.mechanic_id,
                    "objective": self.objective,
                }
                if self.entity_id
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
    region_state=_UNSET,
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
    source_of_state = ports.default_region_state() if region_state is _UNSET else region_state
    state = _State(source_of_state.region_state(child, region_id)) if source_of_state else None

    candidates = (
        [
            *_eligible_puzzles(child, region_id, registry, state),
            *_eligible(child, region_id, registry, state),
        ]
        if state is not None
        else []
    )
    for kind, entity_id, mechanic_id, skill in candidates[:1]:
        reasons = ["AUTHORED_ORDER", "MECHANIC_REGISTERED"]
        hint = _hint(child, skill, learning) if skill else None
        if hint is not None:
            reasons.append("ALE_HINT")
        return ChallengeSelection(
            DETERMINISTIC,
            region_id,
            kind=kind,
            entity_id=entity_id,
            mechanic_id=mechanic_id,
            objective=skill,
            starting_hint_level=hint,
            reasons=tuple(reasons),
        )
    if registry is None:  # EML off: no challenge can be judged, so none is named or counted
        progress = "MECHANICS_UNAVAILABLE"
    elif state is None:  # wse.v0 offers no region_state yet: fail closed
        progress = "REGION_STATE_UNAVAILABLE"
    elif _remaining(child, region_id, registry, state):
        progress = "AREA_IN_PROGRESS"
    else:
        progress = "AREA_COMPLETE"
    following = select_next(child, learning=learning, registry=registry, world=next_world)
    source = AI if following.source == AI else DETERMINISTIC
    return ChallengeSelection(
        source, region_id, reasons=("NO_ELIGIBLE_CHALLENGE", progress), next=following
    )


def _remaining(child, region_id: str, registry, state: _State) -> bool:
    """Whether a challenge this child could play is still to do but locked now (waiting on a step
    DAD does not name, such as picking up a key): the same rules as the selection, but locks
    count as pending. Content with no version for the child's band never counts."""
    return any(
        True
        for source in (_eligible_puzzles, _eligible)
        for _ in source(child, region_id, registry, state, pending=True)
    )


def _eligible(child, region_id: str, registry, state: _State, *, pending=False):
    """Eligible chests in authored order. `pending`: also those locked now."""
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
        known = state.chests.get(chest.entity_id)
        if known is None or known["open"] is not False:
            continue  # unknown to WSE, or open: never named
        if not pending and known["lockReason"] is not None:
            continue
        yield "CHEST", chest.entity_id, mechanic_id, spec.skill_id


def _eligible_puzzles(child, region_id: str, registry, state: _State, *, pending=False):
    """Eligible 3D Area puzzles in authored order (Pip's stages when published). `pending`: also
    those locked now."""
    from apps.catalog import authoring
    from apps.core.content_status import ContentStatus
    from apps.regions.models import AreaPuzzle

    if registry is None:
        return
    puzzles = (
        AreaPuzzle.objects.filter(
            region__region_id=region_id,
            region__status=ContentStatus.PUBLISHED,
            status=ContentStatus.PUBLISHED,
        )
        .select_related("region__location")
        .order_by("sort_order", "puzzle_id")
    )
    for puzzle in puzzles:
        mechanic_id = f"{PUZZLE_FAMILY}:{puzzle.kind}"
        try:
            definition = registry.definition(mechanic_id)
        except LookupError:
            continue
        if (
            definition is None
            or not _serves_band(definition, child.age_band)
            or _jump_only(definition)
        ):
            continue
        body = authoring.body_for(None, puzzle)  # the published content body
        bands = body.get("ageBands")
        params = bands.get(child.age_band) if isinstance(bands, Mapping) else None
        if not isinstance(params, Mapping):
            continue  # no authored version for this band
        known = state.puzzles.get(puzzle.puzzle_id)
        if known is None or known["solved"] is not False:
            continue
        if not pending and known["locked"] is not False:
            continue
        skill = params.get("skill")
        yield "PUZZLE", puzzle.puzzle_id, mechanic_id, skill if isinstance(skill, str) else None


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
