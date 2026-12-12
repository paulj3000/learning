"""Hybrid AI hints for NPCs (workstream F, LAI-NPC-030, LAI-NPC-032, LAI-NPC-033).

Contract: docs/NPC_MANAGER_CONTRACTS.md section 5.3. The hint context is built here, on the
server, from the ACTIVE release snapshot only: the character's persona, the current node's
`allowedTopic` and authored text, and the child's age band. No client text is accepted. The turn
runs through the one shared AI pipeline (`apps.ai.services.pipeline.run_turn` via
`apps.ai.services.npc_hint`), which owns the parent switch, `LAI_AI_PROVIDER=disabled`, usage
limits and the kill switch, the provider and its timeouts, the Guardrail, output validation,
`boundary_violations`, the audit row (never text) and the fallbacks.

Context-aware asks (LAI-AI-05): at a node that allows a hint, the child may tap one of a closed
set of asks (`available_asks`): HINT, NEXT_STEP (grounded in the child's own active quest stage)
or ABOUT_HERE (grounded in the published Island, Place and 3D Area titles). The persona's
approved hint lines go to the model as `approvedHints`. Every ask has a static authored fallback
(`grounded_fallback`), so AI off still answers. There is no free text and no open chat.

This module only reads `NpcConversationState` (it never moves the cursor) and writes nothing
else: no progress, quest, inventory, world change, relationship or session row. A hint is words.
"""

from __future__ import annotations

from dataclasses import dataclass

from apps.ai.limits import MAX_SPOKEN_LENGTH_BY_AGE_BAND
from apps.ai.services.npc_hint import (
    ASKS,
    DEFAULT_ASK,
    NpcHintContext,
    grounded_fallback,
    max_length_for,
    request_npc_hint,
)
from apps.catalog.models import Location
from apps.core.content_status import ContentStatus
from apps.quests.models import QuestProgress, QuestStatus
from apps.regions.models import WorldRegion

from . import dialogue
from .models import NpcConversationState
from .published import PublishedRelease
from .state import ConversationEnded, ConversationNotFound
from .vocabulary import DialogueMode

#: Character modes that may ask a model for a hint. AUTHORED never calls a model.
HINT_MODES = frozenset({DialogueMode.HYBRID, DialogueMode.AI})

#: The child-facing label of each constrained choice (LAI-AI-05). Fixed, short, readable aloud
#: and the same for every age band; the child taps one, there is no text box.
ASK_LABELS = {
    "HINT": "Can I have a hint?",
    "NEXT_STEP": "What do I do next?",
    "ABOUT_HERE": "Where am I?",
}

#: Bounds on what the quest context reads and sends.
MAX_ACTIVE_QUESTS = 5
MAX_OBJECTIVES = 3


class HintUnavailable(LookupError):
    """The current node does not allow an AI hint (409 `dialogue_unavailable`)."""

    code = "dialogue_unavailable"


@dataclass(frozen=True)
class Hint:
    text: str
    source: str  # "AI" or "FALLBACK"


def current_node(child, release: PublishedRelease, character: dict, conversation_id) -> dict:
    """The node the child's open conversation with this NPC is at. Read only.

    `conversation_id` may be a `uuid.UUID` (path converter) or a str. Raises
    `ConversationNotFound` (not this child's current conversation) or `ConversationEnded`
    (ended, or started on a release that is no longer active).
    """
    npc_id = character["npcId"]
    state = (
        NpcConversationState.objects.filter(child=child, npc_id=npc_id)
        .only("conversation_id", "release_number", "dialogue_key", "node_key")
        .first()
    )
    wanted = str(conversation_id).lower()
    if state is None or state.conversation_id is None or str(state.conversation_id) != wanted:
        raise ConversationNotFound(wanted)
    if not state.node_key or state.release_number != release.number:
        raise ConversationEnded(wanted)
    current = release.dialogue(npc_id, state.dialogue_key)
    node = dialogue.node_by_key(current, state.node_key) if current else None
    if node is None:
        raise ConversationEnded(wanted)
    return {"dialogue": current, "node": node}


def _persona_serves(persona: dict, age_band: str) -> bool:
    bands = persona.get("ageBands") or []
    return not bands or age_band in bands


def quest_context(child, npc_id: str) -> dict | None:
    """The child's own active quest as authored copy only, or None.

    A quest this NPC gives comes first, then the most recently active one. Only the quest title,
    the current stage's title and its required objective labels leave here: no ids, counts,
    timestamps or anything another child could have written.
    """
    progress = list(
        QuestProgress.objects.for_child(child)
        .filter(status=QuestStatus.ACTIVE, quest__active=True)
        .select_related("quest")
        .order_by("-last_updated_at")[:MAX_ACTIVE_QUESTS]
    )
    progress.sort(key=lambda p: p.quest.giver_npc_id != npc_id)  # stable: recency kept
    for row in progress:
        source = row.quest.source if isinstance(row.quest.source, dict) else {}
        stage = next(
            (
                s
                for s in source.get("stages") or []
                if isinstance(s, dict) and s.get("id") == row.current_stage_id
            ),
            None,
        )
        if stage is None:
            continue  # the child is between stages or the quest changed: say nothing invented
        objectives = [
            o["label"].strip()
            for o in stage.get("objectives") or []
            if isinstance(o, dict)
            and not o.get("optional")
            and isinstance(o.get("label"), str)
            and o["label"].strip()
        ][:MAX_OBJECTIVES]
        title = stage.get("title")
        return {
            "title": row.quest.title,
            "stageTitle": title.strip() if isinstance(title, str) and title.strip() else None,
            "objectives": objectives,
        }
    return None


def place_context(release: PublishedRelease, character: dict, scope=None) -> dict | None:
    """Published titles of where this NPC stands in the child's scope, or None.

    The placement comes from the ACTIVE release; titles come from active catalog rows and a
    published 3D Area only, so a draft name never reaches a child.
    """
    npc_id = character["npcId"]
    here = (
        release.placements(place=scope.place, area=scope.area)
        if scope is not None
        else release.placements()
    )
    placement = next((p for p in here if p["npcId"] == npc_id), None)
    if placement is None:
        return None
    location = (
        Location.objects.filter(slug=placement["place"], active=True, world__active=True)
        .select_related("world")
        .first()
    )
    if location is None:
        return None
    context = {"islandTitle": location.world.title, "placeTitle": location.title}
    if placement.get("area"):
        area = WorldRegion.objects.filter(
            region_id=placement["area"], location=location, status=ContentStatus.PUBLISHED
        ).first()
        if area is not None:
            context["areaTitle"] = area.title
    return context


def _hint_node(child, release: PublishedRelease, character: dict, conversation_id):
    """The current node when it allows AI hints at all, else `HintUnavailable`."""
    found = current_node(child, release, character, conversation_id)
    node = found["node"]
    if (
        character.get("dialogueMode") not in HINT_MODES
        or not node.get("allowAiHint")
        or not (node.get("allowedTopic") or "").strip()
        or not isinstance(character.get("persona"), dict)
    ):
        raise HintUnavailable
    return found


def available_asks(
    child, release: PublishedRelease, character: dict, conversation_id, scope=None
) -> list[dict]:
    """The constrained choices the child may tap at the current node, with authored labels.

    Empty when the node does not allow hints. NEXT_STEP needs an active quest stage and
    ABOUT_HERE a published place; HINT is always offered where hints are allowed.
    """
    try:
        _hint_node(child, release, character, conversation_id)
    except HintUnavailable:
        return []
    asks = ["HINT"]
    if quest_context(child, character["npcId"]):
        asks.append("NEXT_STEP")
    if place_context(release, character, scope):
        asks.append("ABOUT_HERE")
    return [{"ask": ask, "label": ASK_LABELS[ask]} for ask in asks]


def hint_context(
    child,
    release: PublishedRelease,
    character: dict,
    conversation_id,
    ask: str = DEFAULT_ASK,
    scope=None,
) -> NpcHintContext:
    """The server-built context for an ask at the current node, or `HintUnavailable`."""
    if ask not in ASKS:
        raise HintUnavailable
    found = _hint_node(child, release, character, conversation_id)
    node, current = found["node"], found["dialogue"]
    persona = character["persona"]
    quest = quest_context(child, character["npcId"]) if ask == "NEXT_STEP" else None
    place = place_context(release, character, scope) if ask == "ABOUT_HERE" else None
    if (ask == "NEXT_STEP" and quest is None) or (ask == "ABOUT_HERE" and place is None):
        raise HintUnavailable
    return NpcHintContext(
        npc_id=character["npcId"],
        character_name=character.get("displayName") or character["npcId"],
        release=release.number,
        dialogue_key=current["dialogueKey"],
        node_key=node["nodeKey"],
        allowed_topic=node["allowedTopic"].strip(),
        authored_base_text=node.get("text") or "",
        persona_version=int(persona.get("version") or 0),
        personality_prompt=persona.get("personalityPrompt") or "",
        personality=dict(character.get("personality") or {}),
        max_response_chars=int(persona.get("maxResponseChars") or 0),
        fallback_lines=tuple(persona.get("fallbackLines") or ()),
        conversation_id=str(conversation_id).lower(),
        ask=ask,
        quest=quest,
        place=place,
    )


def request_hint(
    child,
    release: PublishedRelease,
    character: dict,
    conversation_id,
    ask: str = DEFAULT_ASK,
    scope=None,
) -> Hint:
    """An answer to one ask at the child's current node: AI when allowed and safe, else a static
    authored line (`grounded_fallback`)."""
    ctx = hint_context(child, release, character, conversation_id, ask, scope)
    if not _persona_serves(character["persona"], child.age_band) or ctx.max_response_chars <= 0:
        # The persona was not approved for this band: authored words, no model call.
        limit = MAX_SPOKEN_LENGTH_BY_AGE_BAND[child.age_band]
        if ctx.max_response_chars > 0:
            limit = max_length_for(child.age_band, ctx.max_response_chars)
        return Hint(grounded_fallback(ctx, limit), "FALLBACK")
    result = request_npc_hint(child, ctx)
    return Hint(result.turn["spokenText"], result.source)
