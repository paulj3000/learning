"""The avatar options and selection routes (CAE-04; contract section 7).

Parent bearer token only: the game-runtime cookie is not accepted, and a child session writes
nothing (section 14, B5). Child-scoped like every child route: another family's child is a 404.
Flag off is a 404, so the routes do not exist until the owner turns CAE on.
"""

from django.conf import settings
from django.http import Http404
from rest_framework import status
from rest_framework.response import Response

from apps.users.scoping import ChildScopedAPIView

from . import selection

REFUSAL_MESSAGE = "That choice is not available right now."


class _CaeView(ChildScopedAPIView):
    def initial(self, request, *args, **kwargs):
        # Authentication and child scoping first: a refused caller (a child session, no token)
        # gets the same 401 or 403 whether the flag is on or off, never a revealing 404.
        super().initial(request, *args, **kwargs)
        if not settings.LAI_CAE_ENABLED:
            raise Http404


class AvatarOptionsView(_CaeView):
    def get(self, request, child_id):
        response = Response(selection.options(self.child))
        response["Cache-Control"] = "private, no-cache"
        return response


class AvatarSelectionView(_CaeView):
    def put(self, request, child_id):
        data = request.data if isinstance(request.data, dict) else {}
        try:
            saved = selection.save_selection(self.child, data.get("parts"))
        except selection.SelectionRefused as refused:
            return Response(
                {"code": refused.code, "message": REFUSAL_MESSAGE},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(saved)

    def delete(self, request, child_id):
        selection.reset_selection(self.child)
        return Response(status=status.HTTP_204_NO_CONTENT)
