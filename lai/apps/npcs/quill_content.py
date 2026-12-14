"""Keeper Quill as NPC Manager content (LAI-NPC-039, Storykeeper's Castle).

Keeper Quill's lines in Storykeeper's Castle used to come only from the client: the catalog
dialogue in `react/src/features/npc/content/islandNpcs.ts` (shown by `NpcConversation.tsx`) and
the tale's own narrative steps (`theStorykeepersTale.ts`). They are authored here as NPC Manager
rows, so staff can edit, validate and publish Quill like Pirate Pip, and `seed_npc_quill` applies
them (create-only, never overwriting a row staff changed). The rows reuse the same character,
variant, behaviour, placement and dialogue models as Pip; nothing here is castle-specific
infrastructure.

What stays where it was:

- Identity is the canonical `catalog.NpcDefinition` `keeper-quill` (ADR-033); this module never
  creates or edits it. The content export is unchanged.
- The castle has no 3D Area in Django (no `regions.WorldRegion`): it is the Place
  `storykeeper-castle`, so Quill's placement is Place-level (`area` null) and the client asks the
  Place route.
- The castle's adventures (The Storykeeper's Tale, the secret door story), their steps, hints,
  world changes and quest progress stay with the Adventure Engine and the Quest Engine. Nothing
  here grants, unlocks or completes anything: the only choice actions used are `NONE`, `END` and
  `OFFER_QUEST` (accepting stays the child's own tap, through the castle's existing quest flow).

Wording: migrated lines keep the client's exact words (marked "legacy" below). Triggers that had
no line before (a return visit) get short new lines. All copy is readable aloud and has no em
dash.
"""

from __future__ import annotations

import math

from .pip_content import Choice, Dialogue, Node
from .vocabulary import BehaviorType, NpcRole

NPC_ID = "keeper-quill"
#: The manifest NPC in the castle (`manifests/storykeeperCastle.ts`); the managed placement
#: stands on its spot and the client hands it over.
LEGACY_ENTITY_ID = "keeper-quill"
PLACEMENT_KEY = "castle-quill"
PLACE_SLUG = "storykeeper-castle"
MODEL_ASSET_ID = "npc-quill"
VARIANT_KEY = "storykeeper"
BEHAVIOR_KEY = "quill-story-hall"
#: Where the castle stands Quill today (`KEEPER_QUILL_SPOT` in `storykeeperCastleRegion.ts`,
#: facing the entry hall: `QUILL_FACING_ENTRY_YAW`).
SPOT = (-4.5, 0.0, -math.pi / 2)
INTERACTION_RADIUS = 2.5
#: The voice the speech seeds give Quill (`seed_speech_voices`), reused when it exists.
VOICE_PROFILE_ID = "keeper-quill"
#: Quill's quest in the catalog; offered (never started) by the mission dialogue.
QUEST_ID = "tell-a-story-together"
#: The quest's own bands (`islandQuests.ts`): Quill offers it only where it can be finished.
#: EXPLORER was removed by owner decision OD-40 (2026-12-14), as from the quest.
QUEST_AGE_BANDS = ["PATHFINDER"]
#: The bands that hear Quill's story rules; unchanged by OD-40, which is about the quest offer only.
STORYTELLER_BANDS = ["PATHFINDER", "EXPLORER"]
#: Every band, in the island's order.
ALL_BANDS = ["SPROUT", "PATHFINDER", "EXPLORER"]

#: Runtime state to clip, limited to clips the model really has (Idle, Talk, Wave, Point,
#: Celebrate, ReactConcerned). `sad` is Quill's concerned look after a wrong order (beat 6).
ANIMATION_MAP = {
    "idle": "Idle",
    "talk": "Talk",
    "wave": "Wave",
    "point": "Point",
    "celebrate": "Celebrate",
    "sad": "ReactConcerned",
}

ROLE = NpcRole.STORYTELLER
PERSONALITY = {
    "traits": ["gentle", "wise", "encouraging"],
    "tone": "calm",
    "catchphrases": ["Every story needs your ideas."],
}

#: Quill stands at his lectern and never follows (the castle's own rule), turns to the child, and
#: reacts to the tale like the legacy room did (beat 8: he celebrates when the story is told).
BEHAVIOR = {
    "display_name": "Quill in the story hall",
    "type": BehaviorType.STATIONARY,
    "parameters": {
        "facePlayer": True,
        "reactions": {
            "adventure.started": "wave",
            "adventure.resumed": "wave",
            "answer.incorrect": "sad",
            "adventure.completed": "celebrate",
        },
    },
}

#: The behaviours Quill must have in a release, and the triggers that carry each one.
REQUIRED_BEHAVIOURS: dict[str, tuple[str, ...]] = {
    "greet": ("on_interact",),
    "story": ("on_interact",),
    "return_visit": ("on_return_visit",),
    "story_told": ("on_adventure_complete",),
    "fallback": ("on_interact",),
    "storybook_restored": ("on_interact",),
    "premise": ("on_interact",),
}

#: SC-R04-01: the world change every band's Great Storybook quest writes when the book is whole
#: (`GREAT_STORYBOOK_RESTORED_KEY` in `react/src/features/great-storybook/pages.ts`).
STORYBOOK_RESTORED_KEY = "GREAT_STORYBOOK_RESTORED"

#: The client catalog lines (`react/src/features/npc/content/islandNpcs.ts`) these dialogues
#: carry word for word, by client node id. `test_castle_npc_mirror.py` reads the client file and
#: fails if either side changes alone (SC-R05-01).
LEGACY_LINES: dict[str, str] = {
    "quill-greeting": (
        "Welcome to the castle library. Every story here is missing one thing: your ideas."
    ),
    "quill-storybook-restored": (
        "The Great Storybook is whole again, and every page remembers you. Thank you, my friend."
    ),
    "quill-the-damaged-book": (
        "Oh dear. The Great Storybook was torn, and its pages flew all over the castle. "
        "Will you help me bring them back?"
    ),
}

_LEGACY_GREETING = LEGACY_LINES["quill-greeting"]
_LEGACY_STORY_RULES = (
    "Every good story needs three things: a hero, a problem to solve, and a happy ending."
)


def _offered_the_quest() -> dict:
    return {"type": "AGE_BAND", "in": list(QUEST_AGE_BANDS)}


def _not_offered_the_quest() -> dict:
    # Never empty while the quest leaves out a band. If QUEST_AGE_BANDS ever covered every band,
    # this would be `in: []`, which `conditions.problems` rejects, so seeding fails loudly; drop
    # the conditions using it (the plain greeting and the visitor's return line) then.
    return {"type": "AGE_BAND", "in": [band for band in ALL_BANDS if band not in QUEST_AGE_BANDS]}


def _for_storytellers() -> dict:
    return {"type": "AGE_BAND", "in": list(STORYTELLER_BANDS)}


def _storybook_restored(present: bool) -> dict:
    return {
        "type": "WORLD_CHANGE",
        "key": STORYBOOK_RESTORED_KEY,
        "place": PLACE_SLUG,
        "present": present,
    }


def dialogues() -> tuple[Dialogue, ...]:
    """Quill's dialogues."""
    return (
        # SC-R04-01 / SC-R05-01: the Great Storybook is whole. Said once, before anything else
        # (the client says it "once its quest is finished" too).
        Dialogue(
            "storybook-restored",
            "The Great Storybook is whole",
            "on_interact",
            (
                Node(
                    "whole",
                    LEGACY_LINES["quill-storybook-restored"],  # legacy quill-storybook-restored
                    emotion="proud",
                    animation="celebrate",
                    choices=(
                        # legacy quill-storybook-restored-bye
                        Choice("fun", "It was a lot of fun!", action="END"),
                    ),
                ),
            ),
            priority=40,
            conditions=(_storybook_restored(True),),
            once_per_child=True,
            behaviour="storybook_restored",
        ),
        # SC-R04-01 / SC-R05-01: the premise, for a child who has met Quill (a return visit) and
        # has not restored the book yet. Once, so "what every story needs" still follows. The
        # quest itself is offered by the castle's quest flow, never started here.
        Dialogue(
            "the-damaged-book",
            "The Great Storybook was torn",
            "on_interact",
            (
                Node(
                    "torn",
                    LEGACY_LINES["quill-the-damaged-book"],  # legacy quill-the-damaged-book
                    emotion="sad",
                    animation="talk",
                    choices=(
                        Choice("help", "Yes, I will help!", action="END"),  # legacy
                        Choice("later", "Maybe later.", action="END"),  # legacy
                    ),
                ),
            ),
            priority=15,
            conditions=({"type": "RETURN_VISIT"}, _storybook_restored(False)),
            once_per_child=True,
            behaviour="premise",
        ),
        Dialogue(
            "greeting-story-offer",
            "First meeting, with the story quest",
            "on_interact",
            (
                Node(
                    "welcome",
                    _LEGACY_GREETING,  # legacy quill-greeting
                    animation="wave",
                    choices=(
                        # legacy quill-greeting-bye
                        Choice("ideas", "I have lots of ideas!", next="ask"),
                    ),
                ),
                Node(
                    "ask",
                    # legacy meet-keeper-quill (the tale's first step), its second half
                    "Today's page is empty. Will you help me tell a brand new tale?",
                    emotion="curious",
                    animation="talk",
                    choices=(
                        Choice(
                            "yes",
                            "Yes, I will help!",  # legacy accept button
                            next="thanks",
                            action="OFFER_QUEST",
                            value=QUEST_ID,
                        ),
                        Choice("visiting", "I am just visiting.", action="END"),  # legacy
                    ),
                ),
                Node(
                    "thanks",
                    "Thank you! Walk into the story hall when you are ready to begin.",
                    emotion="excited",
                    animation="point",
                ),
            ),
            priority=30,
            conditions=(_offered_the_quest(),),
            once_per_child=True,
            behaviour="greet",
        ),
        Dialogue(
            "greeting",
            "First meeting",
            "on_interact",
            (
                Node(
                    "welcome",
                    _LEGACY_GREETING,  # legacy quill-greeting
                    animation="wave",
                    choices=(Choice("ideas", "I have lots of ideas!", action="END"),),  # legacy
                ),
            ),
            priority=20,
            # Sprouts, and Explorers since OD-40: the quest is not for their band, so they get
            # the greeting alone.
            conditions=(_not_offered_the_quest(),),
            once_per_child=True,
            behaviour="greet",
        ),
        Dialogue(
            "story-rules",
            "What every story needs",
            "on_interact",
            (
                Node(
                    "rules",
                    _LEGACY_STORY_RULES,  # legacy keeper-explains-rules, its first sentence
                    emotion="curious",
                    animation="talk",
                ),
            ),
            priority=10,
            conditions=(_for_storytellers(),),
            behaviour="story",
        ),
        Dialogue(
            "fallback",
            "Anything else",
            "on_interact",
            (Node("welcome", _LEGACY_GREETING, animation="wave"),),  # legacy quill-greeting
            priority=0,
            behaviour="fallback",
        ),
        Dialogue(
            "welcome-back",
            "A returning storyteller",
            "on_return_visit",
            (
                Node(
                    "again",
                    "Welcome back to the castle library. Your story is waiting for you.",
                    animation="wave",
                ),
            ),
            priority=10,
            # OD-40 (manager ruling, 2026-12-14): only the bands offered the quest have a story
            # waiting, so only they hear this line.
            conditions=({"type": "RETURN_VISIT"}, _offered_the_quest()),
            behaviour="return_visit",
        ),
        Dialogue(
            "welcome-back-visitor",
            "A returning visitor",
            "on_return_visit",
            (Node("again", _LEGACY_GREETING, animation="wave"),),  # legacy quill-greeting
            priority=5,
            # The bands not offered the quest: the plain greeting, so a return visit is never
            # silent for them.
            conditions=({"type": "RETURN_VISIT"}, _not_offered_the_quest()),
            behaviour="return_visit",
        ),
        Dialogue(
            "story-told",
            "The tale is told",
            "on_adventure_complete",
            (
                Node(
                    "on-the-shelf",
                    # legacy quill-returning-author, its first sentence
                    "The story you made is on my shelf now.",
                    emotion="proud",
                    animation="celebrate",
                ),
            ),
            behaviour="story_told",
        ),
    )
