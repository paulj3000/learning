"""My Living Island routes (MLI-03 and MLI-05). Flag off: 404 after authentication; every route is
child-scoped (a sibling and a stranger are the same 404)."""

from django.conf import settings
from django.http import Http404
from rest_framework import status
from rest_framework.response import Response

from apps.users import child_session, recent_auth
from apps.users.rate_limits import CentralUserRateThrottle
from apps.users.scoping import ChildScopedAPIView

from . import selection, snapshot


class IslandThrottle(CentralUserRateThrottle):
    scope = "my_island"


def _refusal(refused: selection.Refused, child=None) -> Response:
    body = {"code": refused.code, "message": selection.MESSAGES[refused.code]}
    if refused.status == status.HTTP_409_CONFLICT and child is not None:
        body["snapshot"] = snapshot.build_snapshot(child, snapshot.default_evaluator())
    return Response(body, status=refused.status)


class _IslandView(ChildScopedAPIView):
    throttle_classes = [IslandThrottle]

    def initial(self, request, *args, **kwargs):
        # Authentication and child scoping first, so a refused caller gets the same 401 or 403
        # with the flag on or off, never a revealing 404.
        super().initial(request, *args, **kwargs)
        if not getattr(settings, "LAI_MY_ISLAND_ENABLED", False):
            raise Http404

    def _snapshot_response(self) -> Response:
        try:
            body = snapshot.build_snapshot(self.child, snapshot.default_evaluator())
        except snapshot.IslandUnavailable:
            raise Http404 from None
        response = Response(body)
        response["Cache-Control"] = "private, no-cache"
        return response


class _ChangeView(_IslandView):
    """A write. A child session needs the parent's switch, read from the database now."""

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if child_session.grant_of(request) is not None and not selection.child_may_change(
            self.child
        ):
            raise selection.Refused("child_change_not_allowed", status=403)

    def handle_exception(self, exc):
        if isinstance(exc, selection.Refused):
            return _refusal(exc, getattr(self, "child", None))
        return super().handle_exception(exc)


class IslandSnapshotView(_IslandView):
    def get(self, request, child_id):
        return self._snapshot_response()


class IslandSlotView(_ChangeView):
    def put(self, request, child_id, slot_id):
        data = request.data if isinstance(request.data, dict) else {}
        selection.choose(
            self.child,
            slot_id,
            data.get("variantKey"),
            data.get("expectedRevision"),
            snapshot.default_evaluator(),
        )
        return self._snapshot_response()


class IslandResetView(_ChangeView):
    def post(self, request, child_id):
        selection.reset(self.child)
        return self._snapshot_response()


class IslandSettingsView(ChildScopedAPIView):
    """The parent's switch (D15). Not on the child-session allowlist: a child session gets 401."""

    throttle_classes = [IslandThrottle]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if not getattr(settings, "LAI_MY_ISLAND_ENABLED", False):
            raise Http404

    def get(self, request, child_id):
        return Response({"childMayChange": selection.child_may_change(self.child)})

    def put(self, request, child_id):
        data = request.data if isinstance(request.data, dict) else {}
        value = data.get("childMayChange")
        if set(data) != {"childMayChange"} or not isinstance(value, bool):
            return Response(
                {"code": "bad_request", "message": selection.MESSAGES["bad_request"]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if value:  # widening what a child may do needs a recent sign-in
            recent_auth.require_recent_authentication(request)
        return Response({"childMayChange": selection.set_child_may_change(self.child, value)})
