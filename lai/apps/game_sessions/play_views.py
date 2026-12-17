"""The region play API (Treasure Rush TR-5): thin views over `play.py` (writes) and
`play_state.py` (reads). Step-based adventure answers and hints are `views.py` (LAI-0601).

Every route is child-scoped (`ChildScopedAPIView`, LAI-0403): the child comes from the URL and is
resolved through the authenticated parent, and every nested record is looked up *with* that
child, so another child's session or attempt is the same 404 as one that does not exist.
No view grades, grants, or records anything itself.

The routes the game runtime needs also accept its game session cookie (`GameRuntimeAccessMixin`,
LAI-ANDROID-API-001), only for that session's child and region. `ProgressView` does not.
"""

from django.db import transaction
from rest_framework import exceptions, serializers
from rest_framework.response import Response

from apps.education.challenges import InvalidAnswer
from apps.quests.models import QuestStatus
from apps.quests.services import (
    QuestUnavailable,
    grant_quest_completion_rewards,
    refresh_quest,
    start_quest,
)
from apps.regions.models import PlacementKind, TreasureChest, WorldObjectPlacement, WorldRegion
from apps.users.scoping import ChildScopedAPIView

from . import discovery, play_state
from . import play as services
from .models import SessionKind
from .runtime_auth import GameRuntimeAccessMixin
from .serializers import (
    AnswerRequest,
    BootstrapSerializer,
    ChallengeResponseSerializer,
    ClosedSerializer,
    EmptyRequest,
    ItemSerializer,
    OutcomeSerializer,
    PickupSerializer,
    ProgressSerializer,
    PuzzleOutcomeSerializer,
    PuzzleSubmissionRequest,
    QuestEntrySerializer,
    SessionSerializer,
    SpawnSerializer,
    TalkSerializer,
)


class PlayConflict(exceptions.APIException):
    status_code = 409
    default_detail = "Conflict."


def _conflict(code: str) -> exceptions.APIException:
    # The error handler takes the code from the class, so each code gets its own class.
    return type(f"PlayConflict_{code}", (PlayConflict,), {"default_code": code})()


def api_error(error: Exception) -> exceptions.APIException:
    if isinstance(
        error,
        services.AttemptNotFound | services.SessionNotFound | services.PuzzleNotFound | LookupError,
    ):
        return exceptions.NotFound()
    if isinstance(error, QuestUnavailable):
        return _conflict("quest_unavailable")
    if isinstance(error, services.PlayError):
        return _conflict(error.code)
    raise error


def _empty_body(request) -> None:
    EmptyRequest(data=request.data or {}).is_valid(raise_exception=True)


def _status(created: bool) -> int:
    return 201 if created else 200


def region_session_body(session, child=None) -> dict:
    """The session body. With `LAI_WSE_ENABLED` on, a region session also carries its saved
    checkpoint (`checkpointId`, G2) and, while open, the visit's choices (`actions`, N8): Continue
    and Go Back always, Start Over only when a new visit may open now (G19 = NO, N7). Off, the
    body is exactly as before."""
    data = dict(SessionSerializer(session).data)
    if services.wse_enabled():
        data["checkpointId"] = session.checkpoint_id or None
        if session.kind == SessionKind.REGION and session.is_open and child is not None:
            region = (
                WorldRegion.objects.select_related("location")
                .filter(region_id=session.region_id)
                .first()
            )
            may_restart = region is not None and services.may_start_new_region_session(
                child, region
            )
            data["actions"] = (
                ["CONTINUE", "START_OVER", "GO_BACK"] if may_restart else ["CONTINUE", "GO_BACK"]
            )
    return data


class RegionView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """GET: everything the client needs to build the region for this child."""

    def get(self, request, child_id, region_id):
        try:
            region = play_state.published_region(region_id)
            if not region.supports_band(self.child.age_band):
                raise play_state.RegionNotFound  # not for this age band (FP-D2)
            if not services.has_open_region_session(
                self.child, region
            ) and not discovery.region_entry_open(self.child, region):
                raise play_state.RegionNotFound  # locked Place or Island (LAI-NAV-06)
        except play_state.RegionNotFound as error:
            raise api_error(error) from None
        state = play_state.region_bootstrap(self.child, region)
        data = BootstrapSerializer().to_representation(state)
        if services.wse_enabled():
            # G2 (ADR-087): every authored checkpoint of the Area, so the client can trigger and
            # resume at each one. Off, only the default `spawn` is sent, as before.
            data["checkpoints"] = SpawnSerializer(region.spawn_points.all(), many=True).data
            # The open visit, as the session route answers it (its checkpoint and choices).
            if state["session"] is not None:
                data["session"] = region_session_body(state["session"], self.child)
        return Response(data)


class RegionSessionView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """POST: start or resume this child's session in the region (201 new, 200 resumed)."""

    def post(self, request, child_id, region_id):
        _empty_body(request)
        try:
            region = play_state.published_region(region_id)
            session, created = services.start_or_resume_region_session(self.child, region)
        except (play_state.RegionNotFound, services.PlayError) as error:
            raise api_error(error) from None
        return Response(region_session_body(session, self.child), status=_status(created))


class SessionView(GameRuntimeAccessMixin, ChildScopedAPIView):
    def get(self, request, child_id, session_id):
        try:
            session = services.get_child_session(self.child, session_id)
        except services.PlayError as error:
            raise api_error(error) from None
        return Response(SessionSerializer(session).data)


class RegionCheckpointRequest(ClosedSerializer):
    checkpointId = serializers.RegexField(r"^[a-z0-9][a-z0-9-]{0,48}:[a-z0-9][a-z0-9-]{0,48}$")


class RegionStartOverRequest(ClosedSerializer):
    requestId = serializers.UUIDField()


#: The WSE region-session operations (ADR-087), served only with `LAI_WSE_ENABLED` on. Off, their
#: paths reach the lifecycle actions below exactly as before (409 `invalid_transition`).
WSE_ACTIONS = ("checkpoint", "start-over")


class SessionActionView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """POST pause | resume | complete | abandon. Repeating the current state is a no-op.

    With `LAI_WSE_ENABLED` on, also `checkpoint` ({checkpointId}: the authored checkpoint the
    child reached in their open region session, G2) and `start-over` ({requestId}: end this
    open visit and open a new one at the entry, only when a new visit may open, G19)."""

    def post(self, request, child_id, session_id, action):
        if action in WSE_ACTIONS and services.wse_enabled():
            return self._wse(request, session_id, action)
        _empty_body(request)
        try:
            session = services.change_session_status(self.child, session_id, action)
        except services.PlayError as error:
            raise api_error(error) from None
        return Response(SessionSerializer(session).data)

    def _wse(self, request, session_id, action):
        if action == "checkpoint":
            body = RegionCheckpointRequest(data=request.data)
            body.is_valid(raise_exception=True)
            try:
                session = services.save_region_checkpoint(
                    self.child, session_id, body.validated_data["checkpointId"]
                )
            except services.PlayError as error:
                raise api_error(error) from None
            return Response(region_session_body(session, self.child))
        body = RegionStartOverRequest(data=request.data)
        body.is_valid(raise_exception=True)
        try:
            current = services.get_child_session(self.child, session_id)
            if current.kind != SessionKind.REGION:
                raise services.InvalidTransition
            region = WorldRegion.objects.select_related("location").get(region_id=current.region_id)
            outcome = services.start_over_region_session(
                self.child,
                region,
                session_id=session_id,
                request_id=body.validated_data["requestId"],
            )
        except WorldRegion.DoesNotExist:
            raise api_error(services.StartOverNotAllowed()) from None
        except services.PlayError as error:
            raise api_error(error) from None
        return Response(
            {
                "session": region_session_body(outcome.session, self.child),
                "created": outcome.created,
                "replayed": not outcome.created,
                "abandonedSessionId": outcome.abandoned_session_id,
            },
            status=_status(outcome.created),
        )


class ChestChallengeView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """POST: the challenge for a chest (201 new, 200 the one already outstanding)."""

    def post(self, request, child_id, session_id, entity_id):
        _empty_body(request)
        try:
            session = services.get_child_session(self.child, session_id)
            chest = (
                TreasureChest.objects.select_related("region__location")
                .filter(region__region_id=session.region_id, entity_id=entity_id)
                .first()
            )
            if chest is None:
                raise exceptions.NotFound
            attempt, created = services.issue_chest_challenge(session, chest)
        except services.PlayError as error:
            raise api_error(error) from None
        return Response(
            ChallengeResponseSerializer().to_representation(attempt), status=_status(created)
        )


class AttemptAnswerView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """POST {answer, hintLevel?, durationMs?}: graded on the server, never by the client."""

    def post(self, request, child_id, attempt_id):
        body = AnswerRequest(data=request.data)
        body.is_valid(raise_exception=True)
        try:
            outcome = services.submit_chest_answer(
                self.child,
                attempt_id,
                body.validated_data["answer"],
                hint_level=body.validated_data["hint_level"],
                duration_ms=body.validated_data.get("duration_ms"),
            )
        except InvalidAnswer:
            raise exceptions.ValidationError(
                {"answer": [exceptions.ErrorDetail("Not a possible answer.", "invalid_answer")]}
            ) from None
        except services.PlayError as error:
            raise api_error(error) from None
        context = {}
        if outcome.reward and outcome.reward.granted:
            chest = outcome.attempt.chest
            rule = chest.reward_rule if chest else None
            if rule is not None:
                context = {
                    "items": ItemSerializer(rule.items.order_by("item_id"), many=True).data,
                    "reward_message": rule.message,
                }
        return Response(OutcomeSerializer(context=context).to_representation(outcome))


class QuestAcceptView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """POST: the child accepts a quest (201 accepted, 200 already accepted or finished)."""

    def post(self, request, child_id, quest_id):
        _empty_body(request)
        try:
            quest = play_state.published_quest(quest_id)
            with transaction.atomic():
                progress, created = start_quest(self.child, quest)
                # TR-14: credit what the child already did (a chest opened before accepting).
                if progress.status == QuestStatus.ACTIVE:
                    update = refresh_quest(progress)
                    grant_quest_completion_rewards(self.child, [update])
        except (LookupError, QuestUnavailable) as error:
            raise api_error(error) from None
        if created:
            # A child may have done some of the work before accepting (Firepeak: explored the
            # telescope first). Walk the new quest forward against server state at once, so
            # nothing they already did is lost and a finished quest completes now.
            refresh_quest(progress)
        [entry] = play_state.quest_entries(self.child, [quest])
        return Response(QuestEntrySerializer().to_representation(entry), status=_status(created))


def _session_placement(child, session_id, entity_id, kind: str):
    session = services.get_child_session(child, session_id)
    placement = (
        WorldObjectPlacement.objects.select_related("region__location", "npc", "pickup_reward_rule")
        .filter(region__region_id=session.region_id, entity_id=entity_id, kind=kind)
        .first()
    )
    if placement is None:
        raise exceptions.NotFound
    return session, placement


class PickupView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """POST: pick up a collectible (TR-14). 201 picked up now, 200 already in the backpack."""

    def post(self, request, child_id, session_id, entity_id):
        _empty_body(request)
        try:
            session, placement = _session_placement(
                self.child, session_id, entity_id, PlacementKind.COLLECTIBLE
            )
            outcome = services.collect_pickup(session, placement)
        except services.PlayError as error:
            raise api_error(error) from None
        return Response(
            PickupSerializer().to_representation(outcome), status=_status(outcome.picked_up)
        )


class NpcTalkView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """POST: the child talked to an NPC here (TR-14); may complete a TALK_TO objective."""

    def post(self, request, child_id, session_id, entity_id):
        _empty_body(request)
        try:
            session, placement = _session_placement(
                self.child, session_id, entity_id, PlacementKind.NPC
            )
            outcome = services.talk_to_npc(session, placement)
        except services.PlayError as error:
            raise api_error(error) from None
        return Response(TalkSerializer().to_representation(outcome))


class ProgressView(ChildScopedAPIView):
    """GET: the child's sessions, world changes, chests, inventory, quests, and practice."""

    def get(self, request, child_id):
        return Response(
            ProgressSerializer().to_representation(play_state.child_progress(self.child))
        )


class PuzzleSolveView(GameRuntimeAccessMixin, ChildScopedAPIView):
    """POST {submission, hintsUsed?, commitMethod?}: one attempt at a 3D Area puzzle, graded on
    the server (LAI-0812; hintsUsed, issue #102; commitMethod, TR2-06, analytics only).

    200 with `correct` either way; 400 `invalid_submission` for a malformed one (nothing is
    recorded); 409 `puzzle_locked` before the earlier stage is done, `session_not_open`, or
    `content_unavailable`; 404 for an unknown puzzle or another child's session.
    """

    def post(self, request, child_id, session_id, puzzle_id):
        body = PuzzleSubmissionRequest(data=request.data)
        body.is_valid(raise_exception=True)
        try:
            outcome = services.solve_puzzle(
                self.child,
                session_id,
                puzzle_id,
                body.validated_data["submission"],
                hints_used=body.validated_data.get("hints_used"),
                commit_method=body.validated_data.get("commit_method", ""),
            )
        except services.InvalidSubmission:
            raise exceptions.ValidationError(
                {
                    "submission": [
                        exceptions.ErrorDetail("Not a possible answer.", "invalid_submission")
                    ]
                }
            ) from None
        except services.PlayError as error:
            raise api_error(error) from None
        context = {}
        if outcome.reward and outcome.reward.granted:
            rule = services.RewardRule.objects.filter(
                rule_id=outcome.attempt.revision.body.get("rewardRuleId")
            ).first()
            if rule is not None:
                context = {
                    "items": ItemSerializer(rule.items.order_by("item_id"), many=True).data,
                    "reward_message": rule.message,
                }
        return Response(PuzzleOutcomeSerializer(context=context).to_representation(outcome))
