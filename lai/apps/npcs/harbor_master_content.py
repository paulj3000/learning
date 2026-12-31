"""The Harbor Master as NPC Manager content (NBDE-16 phase 1), Clockwork Harbor.

Seeded as a DRAFT character: a release carries only READY characters, so nothing here reaches a
child and no region changes behaviour. The client catalog (`islandNpcs.ts`/`clockworkHarborNpcs.ts`)
still serves every line; this module carries its lines word for word
(`test_harbor_npc_mirror.py` reads the client files) so staff can review, edit and promote them.

- Identity is the canonical `catalog.NpcDefinition` `harbor-master` from the content export; this
  module never creates or edits it.
- The placement is Place-level (`region` null) on the spot the bundled manifest stands them
  (`NPC_SPOTS in clockworkHarborRegion.ts`; the mirror test checks it). The layout stays in the
  TypeScript manifest (CLAUDE.md section 20).
- The model is the generated `npc-pip` stand-in the manifest uses.
- Quest offers, memory flags and relationship points stay on the client path: nothing here
  offers, grants, unlocks or completes anything. Choices only end or move on.

Copy is readable aloud and has no em dash.
"""

from __future__ import annotations

import math

from .pip_content import Choice, Dialogue, Node
from .vocabulary import BehaviorType, CharacterStatus, NpcRole

NPC_ID = "harbor-master"
PLACE_SLUG = "clockwork-harbor"
STATUS = CharacterStatus.DRAFT
MODEL_ASSET_ID = "npc-pip"
VARIANT_KEY = "stand-in"
VARIANT_NAME = "The Harbor Master (stand-in)"
PLACEMENT_KEY = "harbor-master-clockwork-harbor"
BEHAVIOR_KEY = "harbor-master-clockwork-harbor"
#: (x, z, yaw): where the bundled manifest stands them, facing the town (-Z).
SPOT = (0.0, 12.0, math.pi)
INTERACTION_RADIUS = 2.5
SORT_ORDER = 0
SPAWN_CONDITIONS: list[dict] = []
ANIMATION_MAP = {"idle": "Idle", "wave": "Wave"}
ROLE = NpcRole.GUIDE
PERSONALITY = {"traits": ["steady", "kind", "worried"], "tone": "calm", "catchphrases": []}
BEHAVIOR = {
    "display_name": "The Harbor Master at Clockwork Harbor",
    "type": BehaviorType.STATIONARY,
    "parameters": {"facePlayer": True},
}
REQUIRED_BEHAVIOURS: dict[str, tuple[str, ...]] = {
    "greet": ("on_interact",),
    "fallback": ("on_interact",),
}

#: SC world change the lighthouse repair writes (`CLOCKWORK_CHANGE_KEYS.LIGHTHOUSE_FIXED`).
LIGHTHOUSE_FIXED_KEY = "CLOCKWORK_LIGHTHOUSE_FIXED"

LEGACY_LINES: dict[str, str] = {
    "harbor-master-lighthouse-thanks": (
        "You got the old lamp turning! Ships have been coming in all morning. I will not forget it."
    ),
    "harbor-master-lighthouse-offer": (
        "I cannot open the gate while the lighthouse is dark. It would not be safe. "
        "The machine inside stopped, and I am no good with machines. Would you take a look?"
    ),
    "harbor-master-greeting": (
        "Welcome to Clockwork Harbor. It is quieter than it should be, I am afraid. "
        "Half the town has stopped ticking."
    ),
    "harbor-master-lighthouse-story": (
        "The lighthouse stopped, is what happened. No light, no safe way in, so the gate "
        "stays shut and the ships wait out there in the dark. The machine that turns it is "
        "inside, and it is beyond me."
    ),
}


def dialogues() -> tuple[Dialogue, ...]:
    """The Harbor Master's dialogues, most specific first."""
    return (
        Dialogue(
            "lighthouse-thanks",
            "The lighthouse is lit",
            "on_interact",
            (
                Node(
                    "thanks",
                    LEGACY_LINES["harbor-master-lighthouse-thanks"],
                    emotion="proud",
                    animation="wave",
                    choices=(Choice("glad", "I am glad it works!", action="END"),),  # legacy
                ),
            ),
            priority=30,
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
            "lighthouse-offer",
            "Would you take a look?",
            "on_interact",
            (
                Node(
                    "offer",
                    LEGACY_LINES["harbor-master-lighthouse-offer"],
                    emotion="thinking",
                    animation="talk",
                    choices=(
                        Choice("accept", "Yes, let us fix it!", action="END"),  # legacy
                        Choice("later", "Maybe later.", action="END"),  # legacy
                    ),
                ),
            ),
            priority=20,
            conditions=({"type": "RELATIONSHIP_AT_LEAST", "level": "ACQUAINTANCE"},),
            behaviour="greet",
        ),
        Dialogue(
            "fallback",
            "First meeting",
            "on_interact",
            (
                Node(
                    "hello",
                    LEGACY_LINES["harbor-master-greeting"],
                    emotion="thinking",
                    animation="wave",
                    choices=(
                        Choice("ask", "What happened here?", next="story"),  # legacy
                        Choice("look", "I will look around.", action="END"),  # legacy
                    ),
                ),
                Node(
                    "story",
                    LEGACY_LINES["harbor-master-lighthouse-story"],
                    emotion="thinking",
                    animation="talk",
                    choices=(
                        Choice("take-a-look", "I could take a look.", action="END"),
                    ),  # legacy
                ),
            ),
            priority=0,
            behaviour="fallback",
        ),
    )
