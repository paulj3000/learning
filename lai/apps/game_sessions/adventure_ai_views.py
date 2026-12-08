"""The AI Adventure Engine route (LAI-AI-02): child-scoped, bearer-only.

`POST children/<id>/adventure/director/` takes one `lai.adventure-signal` v1 and answers with one
`lai.adventure-decision` v1 (`game/src/contracts/adventureDirector.ts`). The server decides
everything: whether the engine runs for this realm, which authored components are eligible, and
which one is shown. The response is presentation only: authored lines, an NPC id and a cue, never
points, rewards, unlocks, progress or physics. Nothing here writes gameplay state; the only rows
are the AI pipeline's audit row and usage counters, and only when a model was asked. See
`apps/ai/services/adventure_director.py` and docs/ai/AI_ADVENTURE_ENGINE.md.
"""

from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from apps.ai.adventure import contracts
from apps.ai.services.adventure_director import decide
from apps.users.scoping import ChildScopedAPIView

from .models import AdventureSession


class AdventureDirectorView(ChildScopedAPIView):
    def post(self, request, child_id):
        signal = request.data
        issues = contracts.validate_signal(signal)
        if issues:
            # Paths and fixed messages only: never the submitted values.
            details: dict[str, list[str]] = {}
            for issue in issues:
                details.setdefault(issue.path or "non_field_errors", []).append(issue.message)
            raise ValidationError(details)
        session_ref = signal["sessionRef"]
        if (
            session_ref
            and not self.scoped(AdventureSession.objects).filter(pk=session_ref).exists()
        ):
            # Another child's session and a nonexistent one give the same 404.
            raise NotFound
        return Response(decide(self.child, signal))
