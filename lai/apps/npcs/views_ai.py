"""Hybrid AI hints and context-aware asks (workstream F, LAI-NPC-030/032/033; LAI-AI-05).

Contract: docs/NPC_MANAGER_CONTRACTS.md section 5.3.

GET  .../npcs/<npc_id>/interactions/<conversation_id>/hint/
200: {"contractVersion": 1, "asks": [{"ask": "HINT"|"NEXT_STEP"|"ABOUT_HERE", "label"}]}
     The constrained choices the child may tap at the current node (empty when the node does
     not allow hints). Read only: no model call, no audit row.

POST .../npcs/<npc_id>/interactions/<conversation_id>/hint/  body: {} or {"ask": "<ASK>"}
200: {"contractVersion": 1, "hint": {"text", "source": "AI"|"FALLBACK", "speech": null},
      "ask": "<ASK>"}
     `ask` defaults to HINT, so a v1 client posting `{}` is unchanged (it ignores `ask`).

Errors (same as the interaction routes): 400 for any other body field or an unknown ask, 404
`npc_not_found` / `conversation_not_found` / another family's child, 409 `conversation_ended`,
409 `dialogue_unavailable` when the node or the character's mode does not allow a hint, or the
ask is not available here (no active quest stage, no published place). AI off, rate limits,
provider failures and unsafe output are never errors: a static authored line comes back with
`source: "FALLBACK"`. Nothing here changes gameplay state.

`speech` is always null in contract v1: the existing approved-utterance path
(`apps.speech.integration.approve_turn`) is keyed to Chatty's and the tutor's voices and sources,
so it would voice an NPC hint as the wrong character. A per-NPC utterance needs workstream E.
"""

from __future__ import annotations

from rest_framework import serializers
from rest_framework.response import Response

from apps.ai.services.npc_hint import ASKS, DEFAULT_ASK
from apps.game_sessions.serializers import ClosedSerializer

from . import ai, state
from .api import NpcScopedView, npc_error
from .views_dialogue import _body
from .vocabulary import CONTRACT_VERSION


class AskRequest(ClosedSerializer):
    ask = serializers.ChoiceField(choices=ASKS, required=False, default=DEFAULT_ASK)


class InteractionHintView(NpcScopedView):
    """GET lists the asks at the current node; POST answers one (an AI hint where allowed)."""

    def _character(self, npc_id: str):
        self.published_character(npc_id)  # scope, age band and placement checks (404)
        release = self.release()
        character = release.characters.get(npc_id)
        if character is None:
            raise npc_error("npc_not_found", 404)
        return release, character

    def _conversation_errors(self, call):
        try:
            return call()
        except state.ConversationNotFound:
            raise npc_error("conversation_not_found", 404) from None
        except state.ConversationEnded:
            raise npc_error("conversation_ended", 409) from None
        except ai.HintUnavailable:
            raise npc_error("dialogue_unavailable", 409) from None

    def get(self, request, child_id, npc_id, conversation_id, **scope):
        release, character = self._character(npc_id)
        asks = self._conversation_errors(
            lambda: ai.available_asks(self.child, release, character, conversation_id, self.scope)
        )
        return Response({"contractVersion": CONTRACT_VERSION, "asks": asks})

    def post(self, request, child_id, npc_id, conversation_id, **scope):
        body = AskRequest(data=_body(request) if request.data else {})
        body.is_valid(raise_exception=True)
        ask = body.validated_data["ask"]
        release, character = self._character(npc_id)
        hint = self._conversation_errors(
            lambda: ai.request_hint(
                self.child, release, character, conversation_id, ask, self.scope
            )
        )
        return Response(
            {
                "contractVersion": CONTRACT_VERSION,
                "hint": {"text": hint.text, "source": hint.source, "speech": None},
                "ask": ask,
            }
        )
