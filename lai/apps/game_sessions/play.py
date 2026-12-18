"""Region play services (Treasure Rush TR-4, adapted in POST-MERGE-03): the transactional
boundary the play API (TR-5) calls, on the canonical session, catalog and progress models.

No HTTP here. Every function takes a `ChildProfile` already resolved through the parent
(`ChildScopedMixin`) and looks child-owned records up *with* that child, so another child's
session or attempt is indistinguishable from one that does not exist.

`submit_chest_answer` is the one place a chest opens. Grading, the attempt's outcome, skill
evidence, the chest's world change, the reward, and quest progress are written in one
transaction: if any part fails, none of it is kept and the attempt can be answered again.

TR-14 adds the rest of a multi-encounter adventure, under the same rules: a chest may be locked
(an earlier encounter, a key in the backpack) and then issues no challenge; `collect_pickup`
picks up a collectible (the key) once; `talk_to_npc` lets talking to a quest's giver complete
its `TALK_TO` objective; and every path that can finish a quest fires its `QUEST_COMPLETED`
reward rules in the same transaction.

Step-based adventures use `apps.game_sessions.services` (LAI-0601) instead; the lifecycle
actions here (pause, resume, complete, abandon) apply to REGION sessions only, because no rule
defines them for adventures yet.
"""

import secrets
from dataclasses import dataclass

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils.timezone import now

from apps.catalog import authoring
from apps.catalog.models import ContentRelease, RewardRule
from apps.core.content_status import ContentStatus
from apps.education.challenges import (
    ChallengeParameters,
    Correctness,
    ResponseMode,
    generate_challenge,
    grade_answer,
)
from apps.education.services import record_attempt_evidence, record_puzzle_evidence
from apps.inventory.services import RewardGrant, grant_reward_rule, owned_item_ids
from apps.progression.models import NpcRelationship, RelationshipLevel, WorldChange
from apps.progression.services import record_world_change
from apps.question_studio.selection import pick_bank_challenge
from apps.quests.models import QuestProgress, QuestStatus
from apps.quests.services import (
    CompletionReward,
    QuestUpdate,
    grant_quest_completion_rewards,
    refresh_active_quests,
)
from apps.regions import mechanics, puzzles
from apps.regions.models import (
    AreaPuzzle,
    ChestPresentation,
    TreasureChest,
    WorldObjectPlacement,
    WorldRegion,
)
from apps.users.services import lock_child_profile_for_system

from . import discovery
from .models import (
    OPEN_STATUSES,
    AdventureSession,
    AttemptStatus,
    ChallengeAttempt,
    EndedReason,
    PuzzleAttempt,
    SessionKind,
    SessionStatus,
)

CHEST_CHANGE_TYPE = "UNLOCK"
PICKUP_CHANGE_TYPE = "COLLECTIBLE_FOUND"
SEED_LIMIT = 2**31


class PlayError(Exception):
    """A request the play API refuses. `code` is stable and safe to show as an error code."""

    code = "play_error"


class ContentUnavailable(PlayError):
    code = "content_unavailable"


class SessionNotOpen(PlayError):
    code = "session_not_open"


class ChestAlreadyOpen(PlayError):
    code = "chest_already_open"


class AttemptNotFound(PlayError):
    code = "not_found"


class AttemptAlreadyAnswered(PlayError):
    code = "attempt_already_answered"


class ChestLocked(PlayError):
    """The chest's requirements do not hold yet. `reason` is `PROGRESS`, `ITEM` or `PUZZLE`."""

    code = "chest_locked"

    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


class LockReason:
    PROGRESS = "PROGRESS"
    ITEM = "ITEM"
    PUZZLE = "PUZZLE"
    """#102: a 3D Area puzzle opens this chest (the stage before it records the chest's key)."""


def _require_published_region(region: WorldRegion) -> None:
    # The region is seed content with a publication status; its location is a catalog row,
    # whose `active` flag is the catalog's equivalent of published.
    if region.status != ContentStatus.PUBLISHED or not region.location.active:
        raise ContentUnavailable


def may_visit_region(child, region: WorldRegion) -> bool:
    """The rules every region visit meets, new or resumed: an active child, the Area's age band,
    and a published Area in an active Place (`_require_published_region`)."""
    return (
        child.active
        and region.supports_band(child.age_band)
        and region.status == ContentStatus.PUBLISHED
        and region.location.active
    )


def has_open_region_session(child, region: WorldRegion) -> bool:
    """Whether the child already has an open (ACTIVE or PAUSED) session in `region`."""
    return AdventureSession.objects.filter(
        child=child,
        kind=SessionKind.REGION,
        region_id=region.region_id,
        status__in=OPEN_STATUSES,
    ).exists()


def start_or_resume_region_session(child, region: WorldRegion) -> tuple[AdventureSession, bool]:
    """The child's open session in `region`, or a new one. Returns (session, created).

    At most one open session per child and region (a partial unique constraint), so two
    concurrent starts end with one session. A paused session is resumed.
    """
    if not may_visit_region(child, region):
        raise ContentUnavailable
    lookup = {"child": child, "kind": SessionKind.REGION, "region_id": region.region_id}
    with transaction.atomic():
        session = (
            AdventureSession.objects.select_for_update()
            .filter(status__in=OPEN_STATUSES, **lookup)
            .first()
        )
        created = False
        if session is None:
            # A new session only where the map would let the child go (LAI-NAV-06): a deep link
            # to a locked Place or Island must not start one. An open session always resumes.
            if not discovery.region_entry_open(child, region):
                raise ContentUnavailable
            release = ContentRelease.objects.order_by("-imported_at", "-id").first()
            if release is None:
                raise ContentUnavailable
            at = now()
            try:
                with transaction.atomic():
                    session = AdventureSession.objects.create(
                        location_slug=region.location.slug,
                        content_release=release,
                        status=SessionStatus.ACTIVE,
                        started_at=at,
                        last_activity_at=at,
                        **lookup,
                    )
                    created = True
                    pin_region_content(session, region)
            except IntegrityError:
                session = AdventureSession.objects.select_for_update().get(
                    status__in=OPEN_STATUSES, **lookup
                )
        session.status = SessionStatus.ACTIVE
        session.last_activity_at = now()
        session.save(update_fields=["status", "last_activity_at"])
        return session, created


def pin_region_content(session: AdventureSession, region: WorldRegion) -> None:
    """LAI-0813: the content versions a region visit starts with. The 3D Area's copy, its
    puzzles, the NPCs placed in it, the quests it offers and its chests' challenge specs."""
    npcs = [p.npc for p in region.placements.select_related("npc") if p.npc_id is not None]
    specs = [
        spec
        for chest in region.chests.all()
        for spec in (chest.sprout_challenge, chest.pathfinder_challenge, chest.explorer_challenge)
        if spec is not None
    ]
    authoring.pin(
        session,
        [region, *region.puzzles.all(), *npcs, *region.offered_quests.all(), *specs],
    )


def end_session(session: AdventureSession, status: str = SessionStatus.COMPLETED) -> None:
    """Close an open session (a finished visit or a safety stop; never because of play time)."""
    if status in OPEN_STATUSES:
        raise ValueError("Use start_or_resume_region_session to open a session.")
    with transaction.atomic():
        session = AdventureSession.objects.select_for_update().get(pk=session.pk)
        if not session.is_open:
            return
        session.status = status
        session.last_activity_at = now()
        session.completed_at = (
            session.last_activity_at if status == SessionStatus.COMPLETED else None
        )
        session.save(update_fields=["status", "last_activity_at", "completed_at"])


def chest_is_open(child, chest: TreasureChest) -> bool:
    # A replay activity (TR-20) never opens: it can always be played again.
    if chest.presentation == ChestPresentation.REPLAY:
        return False
    return (
        WorldChange.objects.for_child(child)
        .filter(
            location_slug=chest.region.location.slug,
            change_key=chest.world_change_key,
        )
        .exists()
    )


def puzzle_opened_keys(region: WorldRegion) -> set[str]:
    """The world change keys this 3D Area's published puzzles record (#102)."""
    return set(
        region.puzzles.filter(status=ContentStatus.PUBLISHED).values_list(
            "world_change_key", flat=True
        )
    )


def chest_lock(
    child, chest: TreasureChest, *, keys=None, items=None, puzzle_keys=None
) -> str | None:
    """Why `chest` is locked for `child` now (a `LockReason`), or None when it may be opened.

    An earlier encounter comes first: a child who has not got that far is told to follow Pip's
    clues, not to look for a key. A chest whose world change a published puzzle in its region
    records is opened by solving that puzzle (#102), so it never issues its own challenge: the
    reason is `PUZZLE`. `keys`, `items` and `puzzle_keys` (`puzzle_opened_keys`) may be passed
    in to read state once for many chests.
    """
    location = chest.region.location.slug
    if chest.required_world_change_key:
        if keys is None:
            keys = set(
                WorldChange.objects.for_child(child)
                .filter(location_slug=location)
                .values_list("location_slug", "change_key")
            )
        if (location, chest.required_world_change_key) not in keys:
            return LockReason.PROGRESS
    if chest.required_item_id:
        if items is None:
            items = owned_item_ids(child)
        if chest.required_item.item_id not in items:
            return LockReason.ITEM
    if puzzle_keys is None:
        puzzle_keys = puzzle_opened_keys(chest.region)
    if chest.world_change_key in puzzle_keys:
        return LockReason.PUZZLE
    return None


def issue_chest_challenge(
    session: AdventureSession, chest: TreasureChest, *, seed: int | None = None
) -> tuple[ChallengeAttempt, bool]:
    """The challenge to show for `chest`. Returns (attempt, created).

    Asking again while a challenge is outstanding returns the same attempt, so a retried
    request never reshuffles the numbers. The seed is chosen here, never by the client.
    """
    child = session.child
    with transaction.atomic():
        # Serialises attempt numbering within the session.
        session = AdventureSession.objects.select_for_update().get(pk=session.pk)
        if not session.is_open or session.kind != SessionKind.REGION:
            raise SessionNotOpen
        if chest.region.region_id != session.region_id:
            raise ContentUnavailable
        _require_published_region(chest.region)
        if chest_is_open(child, chest):
            raise ChestAlreadyOpen
        reason = chest_lock(child, chest)
        if reason is not None:
            raise ChestLocked(reason)
        outstanding = ChallengeAttempt.objects.filter(
            session=session, target_entity_id=chest.entity_id, status=AttemptStatus.ISSUED
        ).first()
        if outstanding is not None:
            return outstanding, False
        previous = ChallengeAttempt.objects.filter(
            session=session, target_entity_id=chest.entity_id
        ).count()
        # A published Question Studio question wins when the chest has a usable pool (ADR-046);
        # otherwise the chest keeps its authored generator, exactly as before.
        bank = pick_bank_challenge(child.age_band, session, session.region_id, chest.entity_id)
        if bank is not None:
            attempt = _create_attempt_from_bank(session, chest, bank, previous + 1)
            session.last_activity_at = now()
            session.save(update_fields=["last_activity_at"])
            return attempt, True
        spec = chest.challenge_for(child.age_band)
        if spec is None or spec.status != ContentStatus.PUBLISHED:
            raise ContentUnavailable
        seed = secrets.randbelow(SEED_LIMIT) if seed is None else seed
        # LAI-0813: the spec as this visit started with it.
        pinned = authoring.body_for(session, spec)
        parameters = ChallengeParameters(
            skill_id=pinned["skillId"],
            min_value=pinned["minValue"],
            max_value=pinned["maxValue"],
            response_mode=ResponseMode(pinned["responseMode"]),
            choice_count=pinned["choiceCount"],
        )
        challenge = generate_challenge(parameters, child.age_band, seed)
        attempt = ChallengeAttempt.objects.create(
            child=child,
            session=session,
            region_id=session.region_id,
            target_entity_id=chest.entity_id,
            chest=chest,
            challenge_spec=spec,
            challenge_spec_slug=spec.slug,
            age_band=child.age_band,
            skill_id=parameters.skill_id,
            min_value=parameters.min_value,
            max_value=parameters.max_value,
            response_mode=parameters.response_mode.value,
            choice_count=parameters.choice_count,
            seed=seed,
            operation=challenge.operation,
            operands=list(challenge.operands),
            choices=list(challenge.choices),
            answer=challenge.answer,
            attempt_number=previous + 1,
        )
        session.last_activity_at = now()
        session.save(update_fields=["last_activity_at"])
        return attempt, True


def _create_attempt_from_bank(session, chest, bank, attempt_number: int) -> ChallengeAttempt:
    """Snapshot a published bank question as an attempt. Nothing here depends on the question
    row again: grading uses the snapshot, and later corrections never change it."""
    challenge = bank.challenge
    shown = (challenge.answer, *challenge.choices)
    return ChallengeAttempt.objects.create(
        child=session.child,
        session=session,
        region_id=session.region_id,
        target_entity_id=chest.entity_id,
        chest=chest,
        challenge_spec=None,
        challenge_spec_slug="",
        age_band=session.child.age_band,
        skill_id=challenge.skill_id,
        min_value=0,
        max_value=max(shown),
        response_mode=challenge.response_mode,
        choice_count=len(challenge.choices),
        seed=0,
        operation=challenge.operation,
        operands=list(challenge.operands),
        choices=list(challenge.choices),
        answer=challenge.answer,
        attempt_number=attempt_number,
        source="BANK",
        bank_revision_id=bank.revision.pk,
    )


@dataclass(frozen=True)
class ChestOutcome:
    attempt: ChallengeAttempt
    correct: bool
    chest_opened: bool = False
    """True only on the answer that opened the chest; a replay of that state is impossible."""
    reward: RewardGrant | None = None
    quest_updates: tuple[QuestUpdate, ...] = ()
    completion_rewards: tuple[CompletionReward, ...] = ()


def _refresh_and_reward(child, session) -> tuple[tuple, tuple]:
    """Walk the child's quests forward and fire the rewards for any just completed."""
    updates = tuple(refresh_active_quests(child, source_session=session))
    rewards = tuple(grant_quest_completion_rewards(child, updates, source_session=session))
    return updates, rewards


def submit_chest_answer(
    child, attempt_id, raw_answer: object, *, hint_level: int = 0, duration_ms: int | None = None
) -> ChestOutcome:
    """Grade an outstanding attempt and apply everything a correct answer earns, atomically.

    Raises `AttemptNotFound` for an unknown attempt or another child's, `AttemptAlreadyAnswered`
    for a replay, and TR-1 `InvalidAnswer` for malformed input (nothing is written, the
    attempt stays open). Correctness comes only from `grade_answer` on the stored snapshot.
    """
    with transaction.atomic():
        try:
            attempt = (
                ChallengeAttempt.objects.for_child(child).select_for_update().get(pk=attempt_id)
            )
        except (ChallengeAttempt.DoesNotExist, ValueError, ValidationError):
            raise AttemptNotFound from None
        if attempt.status == AttemptStatus.ANSWERED:
            raise AttemptAlreadyAnswered
        session = AdventureSession.objects.select_for_update().get(pk=attempt.session_id)
        if not session.is_open:
            raise SessionNotOpen

        correctness = grade_answer(attempt.challenge(), raw_answer)
        attempt.status = AttemptStatus.ANSWERED
        attempt.submitted_answer = raw_answer
        attempt.correctness = correctness
        attempt.hint_level = hint_level
        attempt.duration_ms = duration_ms
        attempt.answered_at = now()
        attempt.save()
        record_attempt_evidence(attempt)
        mechanics.report_chest_attempt(attempt)
        session.last_activity_at = attempt.answered_at
        session.save(update_fields=["last_activity_at"])

        if correctness != Correctness.CORRECT:
            return ChestOutcome(attempt=attempt, correct=False)

        chest = attempt.chest
        if chest is None:  # deleted by an administrator after the challenge was shown
            raise ContentUnavailable
        if chest.presentation == ChestPresentation.REPLAY:
            # TR-20: practice only. The attempt and its skill evidence are recorded above; nothing
            # permanent is written, so repeating the activity can never pay out twice.
            return ChestOutcome(attempt=attempt, correct=True)
        _, opened = record_world_change(
            child,
            location_slug=chest.region.location.slug,
            change_type=CHEST_CHANGE_TYPE,
            change_key=chest.world_change_key,
            payload={"regionId": chest.region.region_id, "entityId": chest.entity_id},
            source_session=session,
        )
        reward = (
            grant_reward_rule(child, chest.reward_rule, source_session=session)
            if chest.reward_rule is not None
            else None
        )
        quest_updates, completion_rewards = _refresh_and_reward(child, session)
        return ChestOutcome(
            attempt=attempt,
            correct=True,
            chest_opened=opened,
            reward=reward,
            quest_updates=quest_updates,
            completion_rewards=completion_rewards,
        )


# --- Pickups and talking (TR-14) -----------------------------------------------------------------


class NotAPickup(PlayError):
    code = "not_found"


@dataclass(frozen=True)
class PickupOutcome:
    placement: WorldObjectPlacement
    picked_up: bool
    """True only on the request that picked it up; a repeat finds it already in the backpack."""
    reward: RewardGrant | None = None
    quest_updates: tuple[QuestUpdate, ...] = ()
    completion_rewards: tuple[CompletionReward, ...] = ()


def _open_region_session(session: AdventureSession) -> AdventureSession:
    session = AdventureSession.objects.select_for_update().get(pk=session.pk)
    if not session.is_open or session.kind != SessionKind.REGION:
        raise SessionNotOpen
    return session


def collect_pickup(session: AdventureSession, placement: WorldObjectPlacement) -> PickupOutcome:
    """Pick up a collectible: record its world change and fire its reward rule, once each.

    Idempotent: a second pickup (a retry, another tab) records and grants nothing new and
    returns `picked_up=False`. What the child carries comes from the inventory, never the client.
    """
    if not placement.is_pickup:
        raise NotAPickup
    with transaction.atomic():
        session = _open_region_session(session)
        region = placement.region
        if region.region_id != session.region_id:
            raise ContentUnavailable
        _require_published_region(region)
        child = session.child
        _, picked_up = record_world_change(
            child,
            location_slug=region.location.slug,
            change_type=PICKUP_CHANGE_TYPE,
            change_key=placement.pickup_change_key,
            payload={"regionId": region.region_id, "entityId": placement.entity_id},
            source_session=session,
        )
        reward = (
            grant_reward_rule(child, placement.pickup_reward_rule, source_session=session)
            if placement.pickup_reward_rule is not None
            else None
        )
        quest_updates, completion_rewards = _refresh_and_reward(child, session)
        session.last_activity_at = now()
        session.save(update_fields=["last_activity_at"])
        return PickupOutcome(
            placement=placement,
            picked_up=picked_up,
            reward=reward,
            quest_updates=quest_updates,
            completion_rewards=completion_rewards,
        )


class NotAnNpc(PlayError):
    code = "not_found"


@dataclass(frozen=True)
class TalkOutcome:
    flags_set: tuple[str, ...] = ()
    quest_updates: tuple[QuestUpdate, ...] = ()
    completion_rewards: tuple[CompletionReward, ...] = ()


def talk_to_npc(session: AdventureSession, placement: WorldObjectPlacement) -> TalkOutcome:
    """The child talked to an NPC in the region. Completes `TALK_TO` objectives it can.

    Only an objective of an active quest's *current* stage counts, so returning to Pip before
    the treasure is found changes nothing; the flag is set on the child's `NpcRelationship`
    (the store the client's NPC engine uses) and the quests are walked forward. Idempotent.
    """
    if placement.npc is None:
        raise NotAnNpc
    npc_id = placement.npc.npc_id
    with transaction.atomic():
        session = _open_region_session(session)
        if placement.region.region_id != session.region_id:
            raise ContentUnavailable
        _require_published_region(placement.region)
        child = session.child
        flags = []
        active = (
            QuestProgress.objects.for_child(child)
            .filter(status=QuestStatus.ACTIVE)
            .select_related("quest")
            .order_by("pk")
        )
        for progress in active:
            stage = next(
                (
                    s
                    for s in progress.quest.source.get("stages", [])
                    if s.get("id") == progress.current_stage_id
                ),
                None,
            )
            for objective in (stage or {}).get("objectives", []):
                if objective.get("kind") == "TALK_TO" and objective.get("npcId") == npc_id:
                    flags.append(objective.get("memoryFlag"))
        flags = [flag for flag in dict.fromkeys(flags) if isinstance(flag, str) and flag]
        if not flags:
            return TalkOutcome()
        at = now()
        relationship, _ = NpcRelationship.objects.select_for_update().get_or_create(
            child=child,
            npc_id=npc_id,
            defaults={
                "relationship_level": RelationshipLevel.STRANGER,
                "memory_flags": {},
                "first_met_at": at,
                "last_interacted_at": at,
            },
        )
        memory = dict(relationship.memory_flags or {})
        memory.update({flag: True for flag in flags})
        relationship.memory_flags = memory
        relationship.last_interacted_at = at
        relationship.save(update_fields=["memory_flags", "last_interacted_at"])
        quest_updates, completion_rewards = _refresh_and_reward(child, session)
        session.last_activity_at = at
        session.save(update_fields=["last_activity_at"])
        return TalkOutcome(
            flags_set=tuple(flags),
            quest_updates=quest_updates,
            completion_rewards=completion_rewards,
        )


# --- Session lifecycle by id (TR-5) --------------------------------------------------------------


class SessionNotFound(PlayError):
    code = "not_found"


class InvalidTransition(PlayError):
    code = "invalid_transition"


# action -> (statuses it may start from, status it ends in). Asking for the status a session
# already has is a no-op, so a retried request succeeds; anything else is refused.
SESSION_ACTIONS = {
    "pause": ((SessionStatus.ACTIVE,), SessionStatus.PAUSED),
    "resume": ((SessionStatus.PAUSED,), SessionStatus.ACTIVE),
    "complete": (OPEN_STATUSES, SessionStatus.COMPLETED),
    "abandon": (OPEN_STATUSES, SessionStatus.ABANDONED),
}


def get_child_session(child, session_id, *, lock: bool = False) -> AdventureSession:
    """One of this child's sessions, or `SessionNotFound` (also for another child's)."""
    queryset = AdventureSession.objects.for_child(child)
    if lock:
        queryset = queryset.select_for_update()
    try:
        return queryset.get(pk=session_id)
    except (AdventureSession.DoesNotExist, ValueError, ValidationError):
        raise SessionNotFound from None


def change_session_status(child, session_id, action: str) -> AdventureSession:
    if action not in SESSION_ACTIONS:
        raise InvalidTransition
    allowed_from, target = SESSION_ACTIONS[action]
    with transaction.atomic():
        session = get_child_session(child, session_id, lock=True)
        if session.status == target:
            return session
        if session.kind != SessionKind.REGION or session.status not in allowed_from:
            raise InvalidTransition
        if action == "resume" and session.kind == SessionKind.REGION:
            region = WorldRegion.objects.filter(region_id=session.region_id).first()
            if region is None:
                raise ContentUnavailable
            _require_published_region(region)
        session.status = target
        session.last_activity_at = now()
        session.completed_at = (
            session.last_activity_at if target == SessionStatus.COMPLETED else None
        )
        session.save(update_fields=["status", "last_activity_at", "completed_at"])
        return session


# --- World State Engine: region checkpoints and Start Over (ADR-087, LAI_WSE_ENABLED) -----------
#
# The play orchestrator stays the single gameplay write path (nge.v0 section 4.1): the WSE read
# port (`wse.py`) never writes, and these are the only WSE writes for region sessions. Both are
# refused as not found while `LAI_WSE_ENABLED` is off, so with the flag off nothing changes.
#
# A region session's place checkpoint is its own `checkpoint_id` (migration 0011, no new column):
# one per open visit, so a Treasure Cove checkpoint never overwrites the island's
# `WorldState.last_checkpoint_id` and the reverse (G2). Start Over ends the open visit, kept as
# ABANDONED with `ended_reason` START_OVER, and opens a new one at the entry. Like an adventure
# attempt's, it is allowed only when a NEW session may open now (owner decision G19 = NO, N7), and
# it never touches world changes, items, quests, mastery or scoring (ADR-085, directive 6).


class WseDisabled(PlayError):
    """The WSE write routes do not exist while `LAI_WSE_ENABLED` is off (answered as 404)."""

    code = "not_found"


class UnknownCheckpoint(PlayError):
    code = "unknown_checkpoint"


class StaleSession(PlayError):
    code = "stale_session"


class StartOverNotAllowed(PlayError):
    code = "start_over_not_allowed"


def wse_enabled() -> bool:
    return bool(getattr(settings, "LAI_WSE_ENABLED", False))


def _require_wse() -> None:
    if not wse_enabled():
        raise WseDisabled


def region_checkpoint_ids(region: WorldRegion) -> set[str]:
    """The authored checkpoints of a region (`SpawnPoint`), as `<region>:<spot>` ids."""
    return {
        f"{region.region_id}:{spot}"
        for spot in region.spawn_points.values_list("checkpoint_id", flat=True)
    }


def save_region_checkpoint(child, session_id, checkpoint_id: str) -> AdventureSession:
    """Record the authored checkpoint the child reached in their open region session (G2).

    Only an authored checkpoint of that region is stored, never coordinates. Saving the same value
    again is a no-op, so a retried save is safe. A closed session, or another child's, is refused.
    """
    _require_wse()
    with transaction.atomic():
        session = get_child_session(child, session_id, lock=True)
        if session.kind != SessionKind.REGION or session.status not in OPEN_STATUSES:
            raise SessionNotOpen
        region = WorldRegion.objects.filter(region_id=session.region_id).first()
        if region is None or checkpoint_id not in region_checkpoint_ids(region):
            raise UnknownCheckpoint
        if session.checkpoint_id != checkpoint_id:
            session.checkpoint_id = checkpoint_id
            session.last_activity_at = max(now(), session.last_activity_at)
            session.save(update_fields=["checkpoint_id", "last_activity_at"])
        return session


def may_start_new_region_session(child, region: WorldRegion) -> bool:
    """The rules a NEW region session must meet: every visit's (`may_visit_region`) plus the
    map's (`region_entry_open`), exactly as `start_or_resume_region_session` applies them."""
    return may_visit_region(child, region) and discovery.region_entry_open(child, region)


@dataclass(frozen=True)
class RegionStartOver:
    session: AdventureSession
    created: bool
    abandoned_session_id: str | None


def start_over_region_session(
    child, region: WorldRegion, *, session_id, request_id
) -> RegionStartOver:
    """End the open visit the child confirmed and open a new one at the region's entry.

    `session_id` is the visit the child was shown: a newer one opened elsewhere is
    `stale_session`. `request_id` makes it idempotent: a repeat returns the visit it opened.
    Refused, with nothing changed, when a new session may not open now (G19 = NO).
    """
    _require_wse()
    lookup = {"child": child, "kind": SessionKind.REGION, "region_id": region.region_id}
    with transaction.atomic():
        lock_child_profile_for_system(child.pk)
        replayed = AdventureSession.objects.filter(
            lifecycle_request_id=request_id, **lookup
        ).first()
        if replayed is not None:
            return RegionStartOver(replayed, created=False, abandoned_session_id=None)
        if not may_start_new_region_session(child, region):
            raise StartOverNotAllowed
        session = (
            AdventureSession.objects.select_for_update()
            .filter(status__in=OPEN_STATUSES, **lookup)
            .first()
        )
        if session is None:
            raise SessionNotOpen
        if str(session.pk) != str(session_id):
            raise StaleSession
        session.status = SessionStatus.ABANDONED
        session.ended_reason = EndedReason.START_OVER
        session.last_activity_at = max(now(), session.last_activity_at)
        session.save(update_fields=["status", "ended_reason", "last_activity_at"])
        fresh, created = start_or_resume_region_session(child, region)
        if not created:  # the child lock makes this unreachable; never reuse a visit silently
            raise StaleSession
        fresh.lifecycle_request_id = request_id
        fresh.save(update_fields=["lifecycle_request_id"])
        return RegionStartOver(fresh, created=True, abandoned_session_id=str(session.pk))


# --- 3D Area puzzles (ADR-047 F, LAI-0812) -------------------------------------------------------

PUZZLE_CHANGE_TYPE = "PUZZLE_SOLVED"


class PuzzleNotFound(PlayError):
    code = "not_found"


class PuzzleLocked(PlayError):
    """An earlier stage is not done yet (its change key is missing)."""

    code = "puzzle_locked"


class InvalidSubmission(PlayError):
    code = "invalid_submission"


def puzzle_body(session: AdventureSession | None, puzzle: AreaPuzzle) -> dict:
    """The puzzle as this visit started with it (LAI-0813), or as published."""
    return authoring.body_for(session, puzzle)


def puzzle_is_solved(child, puzzle: AreaPuzzle, body: dict) -> bool:
    return (
        WorldChange.objects.for_child(child)
        .filter(location_slug=puzzle.region.location.slug, change_key=body["worldChangeKey"])
        .exists()
    )


def puzzle_is_locked(child, puzzle: AreaPuzzle, body: dict) -> bool:
    required = set(body.get("requiresChangeKeys", []))
    if not required:
        return False
    have = set(
        WorldChange.objects.for_child(child)
        .filter(location_slug=puzzle.region.location.slug, change_key__in=required)
        .values_list("change_key", flat=True)
    )
    return not required <= have


@dataclass(frozen=True)
class PuzzleOutcome:
    attempt: PuzzleAttempt | None
    correct: bool
    solved_now: bool = False
    """True only on the submission that solved it; a repeat of a solved puzzle is not."""
    already_solved: bool = False
    practice: bool = False
    """FPV-D6: a graded replay of a solved choose/order puzzle; nothing was recorded."""
    failed_attempts: int = 0
    reward: RewardGrant | None = None
    quest_updates: tuple[QuestUpdate, ...] = ()


#: FPV-D6: kinds a solved puzzle can still be graded for practice (feedback only). Every quiz
#: kind, the issue #102 route, sort and share kinds included, since their variants vary a replay.
PRACTICE_KINDS = puzzles.SKILL_KINDS


def solve_puzzle(
    child,
    session_id,
    puzzle_id: str,
    submission: object,
    *,
    hints_used: int | None = None,
    commit_method: str = "",
) -> PuzzleOutcome:
    """Grade one submission and apply everything solving it earns, in one transaction.

    The server is the only judge: the submission is graded with `puzzles.grade` against the
    revision this session pinned. The stage order (`requiresChangeKeys`) is enforced here. A
    puzzle already solved records nothing new and grants nothing again (resume and retry safe).
    Rewards resolve against the reward rule's current published version at grant time.

    `hints_used` (issue #102; None when the client did not count them) is capped at the band's
    hint count and only marks the evidence as supported; correctness, the world change, rewards
    and XP never depend on it.

    `commit_method` (TR2-06, ADR-076) is how a gameplay commit chose the answer, stored on the
    attempt for analytics only. Nothing here reads it: the same submission grades, records
    evidence and earns exactly the same whatever it says.
    """
    with transaction.atomic():
        session = get_child_session(child, session_id, lock=True)
        if not session.is_open or session.kind != SessionKind.REGION:
            raise SessionNotOpen
        region = (
            WorldRegion.objects.select_related("location")
            .filter(region_id=session.region_id)
            .first()
        )
        if region is None:
            raise ContentUnavailable
        _require_published_region(region)
        puzzle = region.puzzles.filter(puzzle_id=puzzle_id).first()
        if puzzle is None or puzzle.status != ContentStatus.PUBLISHED:
            raise PuzzleNotFound
        body = puzzle_body(session, puzzle)
        params = body.get("ageBands", {}).get(child.age_band)
        if params is None:
            raise ContentUnavailable
        if puzzle_is_solved(child, puzzle, body):
            if puzzle.kind in PRACTICE_KINDS:
                # FPV-D6: grade for feedback only; no attempt, world change or grant.
                try:
                    correct = puzzles.grade(puzzle.kind, params, submission)
                except puzzles.InvalidSubmission:
                    raise InvalidSubmission from None
                return PuzzleOutcome(
                    attempt=None, correct=correct, already_solved=True, practice=True
                )
            return PuzzleOutcome(attempt=None, correct=True, already_solved=True)
        if puzzle_is_locked(child, puzzle, body):
            raise PuzzleLocked
        try:
            correct = puzzles.grade(puzzle.kind, params, submission)
        except puzzles.InvalidSubmission:
            raise InvalidSubmission from None

        previous = PuzzleAttempt.objects.filter(session=session, puzzle_key=puzzle_id)
        attempts_before = previous.count()
        failed_before = previous.filter(correct=False).count()
        at = now()
        attempt = PuzzleAttempt.objects.create(
            child=child,
            session=session,
            region_id=region.region_id,
            puzzle_key=puzzle_id,
            area_puzzle=puzzle,
            revision=_pinned_revision(session, puzzle),
            age_band=child.age_band,
            submission=submission,
            correct=correct,
            attempt_number=attempts_before + 1,
            hints_used=(
                None
                if hints_used is None
                else min(max(hints_used, 0), len(params.get("hints") or []))
            ),
            commit_method=commit_method,
            submitted_at=at,
        )
        # FPV-D10: the learning evidence for this attempt, right or wrong (parent by-skill view).
        skill = puzzles.skill_for(puzzle.kind, params, submission)
        record_puzzle_evidence(attempt, skill, failed_before=failed_before)
        mechanics.report_puzzle_attempt(attempt, puzzle.kind, skill)
        session.last_activity_at = at
        session.save(update_fields=["last_activity_at"])
        if not correct:
            return PuzzleOutcome(
                attempt=attempt,
                correct=False,
                failed_attempts=failed_before + 1,
            )

        _, recorded = record_world_change(
            child,
            location_slug=region.location.slug,
            change_type=PUZZLE_CHANGE_TYPE,
            change_key=body["worldChangeKey"],
            payload={"regionId": region.region_id, "puzzleId": puzzle_id},
            source_session=session,
        )
        rule_id = body.get("rewardRuleId")
        rule = RewardRule.objects.filter(rule_id=rule_id).first() if rule_id else None
        reward = grant_reward_rule(child, rule, source_session=session) if rule else None
        quest_updates = tuple(refresh_active_quests(child, source_session=session))
        return PuzzleOutcome(
            attempt=attempt,
            correct=True,
            solved_now=recorded,
            reward=reward,
            quest_updates=quest_updates,
        )


def _pinned_revision(session: AdventureSession, puzzle: AreaPuzzle):
    pinned = session.pinned_revisions.filter(kind="area-puzzle", object_id=str(puzzle.pk)).first()
    if pinned is not None:
        return pinned
    if puzzle.published_revision is None:
        raise ContentUnavailable
    return puzzle.published_revision
