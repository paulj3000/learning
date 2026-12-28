"""The child-facing read route of the `wse.v0` port (LAI-10, ADR-087). Read only.

GET children/{id}/scenes/{scene}/checkpoint/?decision=continue&adventure=<slug>

The checkpoint a 3D scene should resume from (`wse.checkpoint_for`): the attempt's on Continue,
then the place's, then the entry (`checkpointId` null). The client still checks it against the
scene it builds (`chooseSafeSpawn`). With `LAI_WSE_ENABLED` off it answers `source` FALLBACK with
today's behaviour (the saved place checkpoint), so a client may call it whatever the flag.

Child-scoped, bearer-only, deny by default (`ChildScopedAPIView`): another family's child is 404,
and an `adventure` the child can neither start nor has attempted is 404 (`entry_adventure`).
"""

from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from apps.users.scoping import ChildScopedAPIView

from . import wse
from .lifecycle_views import entry_adventure
from .serializers import ClosedSerializer


class CheckpointQuery(ClosedSerializer):
    decision = serializers.ChoiceField(choices=wse.DECISIONS, required=False)
    adventure = serializers.SlugField(max_length=100, required=False)


class SceneCheckpointView(ChildScopedAPIView):
    def get(self, request, child_id, scene):
        query = CheckpointQuery(data=request.query_params.dict())
        query.is_valid(raise_exception=True)
        data = query.validated_data
        if not wse.SCENE_ID.match(scene):
            raise NotFound
        adventure = entry_adventure(self.child, data["adventure"]) if "adventure" in data else None
        return Response(
            wse.checkpoint_for(
                self.child, scene, decision=data.get("decision"), adventure=adventure
            )
        )
