"""Adventure entry gate routes (LAI-ADV-LIFECYCLE-01a, ADR-085). Thin views over `lifecycle`.

Child-scoped, bearer-only, deny by default (`ChildScopedAPIView`): another child's id is 404, and
an adventure the child can neither start nor has an attempt of is 404.

GET  children/{id}/adventures/{slug}/entry/               the entry state (no side effects)
POST children/{id}/adventures/{slug}/entry/start/         {requestId}: first attempt (NEW only)
POST children/{id}/adventures/{slug}/entry/continue/      {requestId}: the open attempt
POST children/{id}/adventures/{slug}/entry/start-over/    {requestId, sessionId}: abandon, reopen
POST children/{id}/adventures/{slug}/entry/play-again/    {requestId}: a new attempt (COMPLETED)
POST children/{id}/adventures/{slug}/entry/checkpoint/    {sessionId, attempt, checkpointId}

Every refusal is 409 (or 404) `{"code", "entry"}` with the current entry state, so the client can
show the choice again. Go Back is client-only: no call, nothing changes.
"""

from django.conf import settings
from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from apps.users.scoping import ChildScopedAPIView

from . import lifecycle, services
from .adventure_views import _adventure, _in_play, _may_start
from .models import AdventureSession, SessionKind
from .serializers import ClosedSerializer
from .views import step_view_entry


class StartRequest(ClosedSerializer):
    requestId = serializers.UUIDField()


class ContinueRequest(ClosedSerializer):
    requestId = serializers.UUIDField()
    # Optional: the attempt the child was shown; a different open attempt is `stale_session`.
    sessionId = serializers.UUIDField(required=False)


class StartOverRequest(ClosedSerializer):
    requestId = serializers.UUIDField()
    sessionId = serializers.UUIDField()


class CheckpointRequest(ClosedSerializer):
    # The write sets a value, so a retry is safe; the request id is accepted for the client's
    # common write envelope ({sessionId, attempt, requestId}) and not stored.
    requestId = serializers.UUIDField(required=False)
    sessionId = serializers.UUIDField()
    attempt = serializers.IntegerField(min_value=1)
    checkpointId = serializers.RegexField(lifecycle.SCENE_CHECKPOINT_ID)


def may_start_new(child, adventure) -> bool:
    """A NEW attempt: the same rules as the existing start (`_in_play`, band, unlocks)."""
    return _in_play(adventure) and _may_start(child, adventure)


def _has_attempt(child, adventure) -> bool:
    return (
        AdventureSession.objects.for_child(child)
        .filter(kind=SessionKind.ADVENTURE, adventure=adventure)
        .exists()
    )


def entry_adventure(child, slug):
    """The adventure, if this child may see its entry: startable now, or already attempted."""
    adventure = _adventure(slug)
    if not (may_start_new(child, adventure) or _has_attempt(child, adventure)):
        raise NotFound
    return adventure


def entry_body(child, adventure) -> dict:
    return lifecycle.entry_state(child, adventure, may_start_new=may_start_new(child, adventure))


def refusal(child, adventure, error: lifecycle.LifecycleError) -> Response:
    body = {"code": error.code, "entry": entry_body(child, adventure)}
    return Response(body, status=error.status)


def backstop_refusal(child, adventure) -> Response | None:
    """With `LAI_LIFECYCLE_START_BACKSTOP` on, a legacy start of a COMPLETED adventure with no open
    attempt is refused (409 `lifecycle_choice_required`) instead of silently replaying."""
    if not getattr(settings, "LAI_LIFECYCLE_START_BACKSTOP", False):
        return None
    if lifecycle.state_of(child, adventure) != lifecycle.COMPLETED:
        return None
    return Response(
        {"code": "lifecycle_choice_required", "entry": entry_body(child, adventure)}, status=409
    )


class EntryView(ChildScopedAPIView):
    def get(self, request, child_id, slug):
        adventure = entry_adventure(self.child, slug)
        return Response(entry_body(self.child, adventure))


class _EntryAction(ChildScopedAPIView):
    request_serializer = StartRequest

    def run(self, adventure, data) -> lifecycle.Outcome:
        raise NotImplementedError

    def post(self, request, child_id, slug):
        body = self.request_serializer(data=request.data)
        body.is_valid(raise_exception=True)
        adventure = entry_adventure(self.child, slug)
        try:
            outcome = self.run(adventure, body.validated_data)
            session = step_view_entry(services.read_current_step(self.child, outcome.session.pk))
        except lifecycle.LifecycleError as error:
            return refusal(self.child, adventure, error)
        except services.ProgressError:
            return refusal(self.child, adventure, lifecycle.NotStartable())
        return Response(
            {
                "entry": entry_body(self.child, adventure),
                "session": session,
                "created": outcome.created,
                "replayed": outcome.replayed,
                **outcome.extra,
            },
            status=201 if outcome.created else 200,
        )


class EntryStartView(_EntryAction):
    def run(self, adventure, data):
        return lifecycle.start(
            self.child,
            adventure,
            request_id=data["requestId"],
            may_start_new=may_start_new(self.child, adventure),
        )


class EntryContinueView(_EntryAction):
    request_serializer = ContinueRequest

    def run(self, adventure, data):
        return lifecycle.continue_attempt(
            self.child, adventure, request_id=data["requestId"], session_id=data.get("sessionId")
        )


class EntryStartOverView(_EntryAction):
    request_serializer = StartOverRequest

    def run(self, adventure, data):
        return lifecycle.start_over(
            self.child,
            adventure,
            request_id=data["requestId"],
            session_id=data["sessionId"],
            may_start_new=may_start_new(self.child, adventure),
        )


class EntryPlayAgainView(_EntryAction):
    def run(self, adventure, data):
        return lifecycle.play_again(
            self.child,
            adventure,
            request_id=data["requestId"],
            may_start_new=may_start_new(self.child, adventure),
        )


class EntryCheckpointView(ChildScopedAPIView):
    """The attempt fence: only the open attempt's own writes land."""

    def post(self, request, child_id, slug):
        body = CheckpointRequest(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        adventure = entry_adventure(self.child, slug)
        try:
            session = lifecycle.save_checkpoint(
                self.child,
                adventure,
                session_id=data["sessionId"],
                attempt=data["attempt"],
                checkpoint_id=data["checkpointId"],
            )
        except lifecycle.LifecycleError as error:
            return refusal(self.child, adventure, error)
        return Response({"openSession": lifecycle.attempt_body(self.child, session)})
