"""My Living Island routes (MLI-03). Flag off: 404 after authentication; every route is
child-scoped (a sibling and a stranger are the same 404)."""

from django.conf import settings
from django.http import Http404
from rest_framework.response import Response

from apps.users.rate_limits import CentralUserRateThrottle
from apps.users.scoping import ChildScopedAPIView

from . import snapshot


class IslandThrottle(CentralUserRateThrottle):
    scope = "my_island"


class _IslandView(ChildScopedAPIView):
    throttle_classes = [IslandThrottle]

    def initial(self, request, *args, **kwargs):
        # Authentication and child scoping first, so a refused caller gets the same 401 or 403
        # with the flag on or off, never a revealing 404.
        super().initial(request, *args, **kwargs)
        if not getattr(settings, "LAI_MY_ISLAND_ENABLED", False):
            raise Http404


class IslandSnapshotView(_IslandView):
    def get(self, request, child_id):
        try:
            body = snapshot.build_snapshot(self.child, snapshot.default_evaluator())
        except snapshot.IslandUnavailable:
            raise Http404 from None
        response = Response(body)
        response["Cache-Control"] = "private, no-cache"
        return response
