"""The avatar options and selection routes (CAE-04; contract section 7).

A parent's bearer token always works. A child's own session (ADR-075) reaches the options and
selection routes only while the parent has switched `avatar_customization_enabled` on for that
child, and only for the child's own selection (owner decision 2026-12-30, ADR-097). The
game-runtime cookie is never accepted. Child-scoped like every child route: another family's
child is a 404. Flag off is a 404, so the routes do not exist until the owner turns CAE on.
"""

from django.conf import settings
from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.users import child_session
from apps.users.scoping import ChildScopedAPIView

from . import customization, selection
from .models import AvatarChangeActor

REFUSAL_MESSAGE = "That choice is not available right now."


class CustomizationOff(PermissionDenied):
    """A child session while the parent's switch is off: a 403 that says why, so the picker can
    tell "ask a grown-up" from "this feature is not on" (a 404)."""

    default_code = "avatar_customization_off"
    default_detail = "Ask a grown-up to turn this on."


def _actor(request) -> str:
    return (
        AvatarChangeActor.CHILD
        if child_session.grant_of(request) is not None
        else AvatarChangeActor.PARENT
    )


class _CaeView(ChildScopedAPIView):
    def initial(self, request, *args, **kwargs):
        # Authentication and child scoping first: a refused caller (a child session, no token)
        # gets the same 401 or 403 whether the flag is on or off, never a revealing 404.
        super().initial(request, *args, **kwargs)
        if not settings.LAI_CAE_ENABLED:
            raise Http404
        if child_session.grant_of(request) is not None and not customization.child_may_change(
            self.child
        ):
            raise CustomizationOff


class AvatarOptionsView(_CaeView):
    def get(self, request, child_id):
        response = Response(selection.options(self.child))
        response["Cache-Control"] = "private, no-cache"
        return response


class AvatarSelectionView(_CaeView):
    def put(self, request, child_id):
        data = request.data if isinstance(request.data, dict) else {}
        try:
            saved = selection.save_selection(self.child, data.get("parts"), actor=_actor(request))
        except selection.SelectionRefused as refused:
            return Response(
                {"code": refused.code, "message": REFUSAL_MESSAGE},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(saved)

    def delete(self, request, child_id):
        selection.reset_selection(self.child, actor=_actor(request))
        return Response(status=status.HTTP_204_NO_CONTENT)


class AvatarCustomizationView(ChildScopedAPIView):
    """The parent's switch. Not on the child-session allowlist: a child session gets 401."""

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if not settings.LAI_CAE_ENABLED:
            raise Http404

    def get(self, request, child_id):
        return Response({"childMayChange": customization.child_may_change(self.child)})

    def put(self, request, child_id):
        data = request.data if isinstance(request.data, dict) else {}
        value = data.get("childMayChange")
        if set(data) != {"childMayChange"} or not isinstance(value, bool):
            return Response(
                {"code": "invalid_request", "message": "Send childMayChange as true or false."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({"childMayChange": customization.set_child_may_change(self.child, value)})
