"""Bolt as NPC Manager content (NBDE-16 phase 1), Bolt's Workshop.

Seeded as a DRAFT character: a release carries only READY characters, so nothing here reaches a
child and no region changes behaviour. The client catalog (`islandNpcs.ts`/`clockworkHarborNpcs.ts`)
still serves every line; this module carries its lines word for word
(`test_harbor_npc_mirror.py` reads the client files) so staff can review, edit and promote them.

- Identity is the canonical `catalog.NpcDefinition` `bolt` from the content export; this
  module never creates or edits it.
- The placement is Place-level (`region` null) on the spot the bundled manifest stands them
  (`BOLT in boltsWorkshopRegion.ts`; the mirror test checks it). The layout stays in the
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

NPC_ID = "bolt"
PLACE_SLUG = "bolts-workshop"
STATUS = CharacterStatus.DRAFT
MODEL_ASSET_ID = "npc-pip"
VARIANT_KEY = "stand-in"
VARIANT_NAME = "Bolt (stand-in)"
PLACEMENT_KEY = "bolt-bolts-workshop"
BEHAVIOR_KEY = "bolt-bolts-workshop"
#: (x, z, yaw): where the bundled manifest stands them, facing the door (-X).
SPOT = (4.0, 0.0, -math.pi / 2)
INTERACTION_RADIUS = 2.5
SORT_ORDER = 0
SPAWN_CONDITIONS: list[dict] = []
ANIMATION_MAP = {"idle": "Idle", "wave": "Wave"}
ROLE = NpcRole.TEACHER
PERSONALITY = {"traits": ["handy", "careful", "friendly"], "tone": "calm", "catchphrases": []}
BEHAVIOR = {
    "display_name": "Bolt at Bolt's Workshop",
    "type": BehaviorType.STATIONARY,
    "parameters": {"facePlayer": True},
}
REQUIRED_BEHAVIOURS: dict[str, tuple[str, ...]] = {
    "greet": ("on_interact",),
    "fallback": ("on_interact",),
}

#: The client catalog lines these dialogues carry word for word, by client node id.
LEGACY_LINES: dict[str, str] = {
    "bolt-friend-greeting": ("My favorite helper is back. I saved the interesting gears for you."),
    "bolt-greeting": (
        "Careful where you step, there are springs everywhere. I am Bolt. I fix things."
    ),
}


def dialogues() -> tuple[Dialogue, ...]:
    """Bolt's dialogues, most specific first."""
    return (
        Dialogue(
            "friend-greeting",
            "A friend returns",
            "on_interact",
            (
                Node(
                    "friend",
                    LEGACY_LINES["bolt-friend-greeting"],
                    emotion="happy",
                    animation="wave",
                    choices=(Choice("show", "Show me!", action="END"),),  # legacy
                ),
            ),
            priority=20,
            conditions=({"type": "RELATIONSHIP_AT_LEAST", "level": "FRIEND"},),
            behaviour="greet",
        ),
        Dialogue(
            "fallback",
            "First meeting",
            "on_interact",
            (
                Node(
                    "hello",
                    LEGACY_LINES["bolt-greeting"],
                    emotion="happy",
                    animation="wave",
                    choices=(Choice("hello", "Hello, Bolt!", action="END"),),  # legacy
                ),
            ),
            priority=0,
            behaviour="fallback",
        ),
    )
