"""W-6: DAD's selection on a child route (`GET children/<id>/dad/next/`).

- **Flag off** (`LAI_DAD_ENABLED`, default): 404, exactly as `main`, where the route does not
  exist. Nothing is read.
- **On:** 200 with `select_next(self.child, ...).as_dict()` (`dad.v0`): codes, slugs and ids
  only, never a name or text. Read only: DAD writes nothing; a model call (only with
  `LAI_DAD_AI_SELECTION_ENABLED`) writes only the AI pipeline's own audit, safety and usage rows.
- **Scope:** `ChildScopedAPIView` resolves the child through its owner (a parent token or the
  child's own session, `users/child_session.py`); a sibling's or another family's child is 404.
- **Query:** optional `world=<slug>` limits the choice to one Island; or `region=<id>` asks for
  the next chest challenge in that 3D Area (Phase 4, `cove.select_challenge`). Not both; anything
  else is 400; no other client value reaches DAD.
"""

from __future__ import annotations

import re

from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from apps.users.scoping import ChildScopedAPIView

from .cove import select_challenge
from .flags import dad_enabled
from .select import select_next

SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{0,79}$")
QUERY_KEYS = frozenset({"world", "region"})


class DadNextView(ChildScopedAPIView):
    def get(self, request, child_id):
        if not dad_enabled():
            raise NotFound()
        extra = set(request.query_params) - QUERY_KEYS
        world = request.query_params.get("world")
        region = request.query_params.get("region")
        bad = [v for v in (world, region) if v is not None and not SLUG.match(v)]
        if extra or bad or (world and region):
            raise ValidationError({"detail": "Unsupported query."})
        if region:
            return Response(select_challenge(self.child, region).as_dict())
        context = {"worldSlug": world} if world else {}
        return Response(select_next(self.child, context).as_dict())
