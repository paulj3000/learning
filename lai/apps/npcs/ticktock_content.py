"""Professor Ticktock as NPC Manager content (NBDE-16 phase 1), Clockwork Harbor.

Seeded as a DRAFT character: a release carries only READY characters, so nothing here reaches a
child and no region changes behaviour. The client catalog (`islandNpcs.ts`/`clockworkHarborNpcs.ts`)
still serves every line; this module carries its lines word for word
(`test_harbor_npc_mirror.py` reads the client files) so staff can review, edit and promote them.

- Identity is the canonical `catalog.NpcDefinition` `professor-ticktock` from the content export;
  this module never creates or edits it.
- The placement is Place-level (`region` null) on the spot the bundled manifest stands them
  (`NPC_SPOTS in clockworkHarborRegion.ts`; the mirror test checks it). The layout stays in the
  TypeScript manifest (CLAUDE.md section 20).
- The model is the generated `npc-quill` stand-in the manifest uses.
- Quest offers, memory flags and relationship points stay on the client path: nothing here
  offers, grants, unlocks or completes anything. Choices only end or move on.

Copy is readable aloud and has no em dash.
"""

from __future__ import annotations

from .pip_content import Choice, Dialogue, Node
from .vocabulary import BehaviorType, CharacterStatus, NpcRole

NPC_ID = "professor-ticktock"
PLACE_SLUG = "clockwork-harbor"
STATUS = CharacterStatus.DRAFT
MODEL_ASSET_ID = "npc-quill"
VARIANT_KEY = "stand-in"
VARIANT_NAME = "Professor Ticktock (stand-in)"
PLACEMENT_KEY = "professor-ticktock-clockwork-harbor"
BEHAVIOR_KEY = "professor-ticktock-clockwork-harbor"
#: (x, z, yaw): where the bundled manifest stands them, facing +Z.
SPOT = (2.0, -3.0, 0.0)
INTERACTION_RADIUS = 2.5
SORT_ORDER = 0
SPAWN_CONDITIONS: list[dict] = []
ANIMATION_MAP = {"idle": "Idle", "wave": "Wave"}
ROLE = NpcRole.TEACHER
PERSONALITY = {"traits": ["curious", "fussy", "kind"], "tone": "calm", "catchphrases": []}
BEHAVIOR = {
    "display_name": "Professor Ticktock at Clockwork Harbor",
    "type": BehaviorType.STATIONARY,
    "parameters": {"facePlayer": True},
}
REQUIRED_BEHAVIOURS: dict[str, tuple[str, ...]] = {
    "greet": ("on_interact",),
    "fallback": ("on_interact",),
}

LIGHTHOUSE_FIXED_KEY = "CLOCKWORK_LIGHTHOUSE_FIXED"

LEGACY_LINES: dict[str, str] = {
    "ticktock-after-lighthouse": (
        "The lamp is turning! Good. But listen - that is not the real trouble. Something much "
        "older, much further down, is running badly. Can you hear it?"
    ),
    "ticktock-greeting": (
        "Gears, gears, gears. Everything here runs on them, and lately they run backward, or "
        "not at all. I have three notebooks full of it and no answer yet."
    ),
}


def dialogues() -> tuple[Dialogue, ...]:
    """Ticktock's dialogues, most specific first."""
    return (
        Dialogue(
            "after-lighthouse",
            "After the lighthouse",
            "on_interact",
            (
                Node(
                    "older",
                    LEGACY_LINES["ticktock-after-lighthouse"],
                    emotion="curious",
                    animation="talk",
                    choices=(Choice("listen", "I can hear it.", action="END"),),  # legacy
                ),
            ),
            priority=20,
            conditions=(
                {
                    "type": "WORLD_CHANGE",
                    "key": LIGHTHOUSE_FIXED_KEY,
                    "place": PLACE_SLUG,
                    "present": True,
                },
            ),
            behaviour="greet",
        ),
        Dialogue(
            "fallback",
            "First meeting",
            "on_interact",
            (
                Node(
                    "gears",
                    LEGACY_LINES["ticktock-greeting"],
                    emotion="curious",
                    animation="talk",
                    choices=(
                        Choice("ask", "What do the notebooks say?", action="END"),  # legacy
                        Choice("work", "I will let you work.", action="END"),  # legacy
                    ),
                ),
            ),
            priority=0,
            behaviour="fallback",
        ),
    )
