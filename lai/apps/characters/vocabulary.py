"""The Character and Avatar Engine vocabulary (cae.v0; docs/cae/CAE-CONTRACTS.md).

One table for animation states, attachment sockets, appearance slots and colour roles. The
existing NPC and player vocabularies are views of it: `tests/test_vocabulary.py` fails if either
drifts out of this table.
"""

from django.db import models

#: The status values a CAE row carries. Identical to CAPE's `RegistryStatus` (a test pins it), so
#: publication needs no mapping. "Retired" means ARCHIVED.
STATUS_VALUES = ("NOT_STARTED", "DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED")

#: Union of `npcs.vocabulary.ANIMATION_STATES` and `avatars.vocabulary.PLAYER_ANIMATION_STATES`
#: (14 states), plus four cae.v0 states that need no clip (they fall back to idle).
EXISTING_STATES = (
    "idle",
    "walk",
    "run",
    "talk",
    "wave",
    "point",
    "celebrate",
    "think",
    "sad",
    "laugh",
    "jump",
    "fall",
    "land",
    "interact",
)
NEW_STATES = ("sit", "climb", "swim", "pickup")
ANIMATION_STATES = EXISTING_STATES + NEW_STATES

#: Which states loop; the rest are one-shot and return to the behaviour's base state.
LOOPING_STATES = frozenset({"idle", "walk", "run", "talk", "think", "fall", "sit", "climb", "swim"})

#: When a rig has no clip for a state the runtime tries these in order, then "idle". This table is
#: the one source: the NPC table must agree for every state it shares (a test pins it).
FALLBACKS: dict[str, tuple[str, ...]] = {
    "idle": (),
    "walk": ("idle",),
    "run": ("walk", "idle"),
    "talk": ("idle",),
    "wave": ("talk", "idle"),
    "point": ("wave", "talk", "idle"),
    "celebrate": ("laugh", "wave", "jump", "idle"),
    "think": ("idle",),
    "sad": ("idle",),
    "laugh": ("celebrate", "talk", "idle"),
    "jump": ("celebrate", "idle"),
    "fall": ("jump", "idle"),
    "land": ("idle",),
    "interact": ("point", "wave", "idle"),
    "sit": ("idle",),
    "climb": ("walk", "idle"),
    "swim": ("walk", "idle"),
    "pickup": ("interact", "point", "idle"),
}

#: The canonical attachment sockets (the Python and playerAvatarCatalog.ts list).
SOCKETS = ("head", "back", "hand_left", "hand_right", "feet")

#: Appearance slots, in draw order.
SLOTS = (
    "skin",
    "tone",
    "hair",
    "face",
    "top",
    "pants",
    "shoes",
    "hat",
    "backpack",
    "accessory",
    "held",
)

#: Colour roles a material may take. `body` and `accent` are the existing two.
COLOUR_ROLES = ("body", "accent", "skin", "hair", "eyes", "cloth")


class RigKind(models.TextChoices):
    HUMANOID = "humanoid", "Humanoid"
    ANIMAL = "animal", "Animal"
    DRAGON = "dragon", "Dragon"
    ROBOT = "robot", "Robot"
    CREATURE = "creature", "Creature"


class RigStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    APPROVED = "APPROVED", "Approved (immutable)"
    ARCHIVED = "ARCHIVED", "Archived"


class AppearanceKind(models.TextChoices):
    WHOLE = "WHOLE", "Whole pre-authored model"
    COMPOSED = "COMPOSED", "Composed from parts"


class PartKind(models.TextChoices):
    MESH = "MESH", "Mesh"
    TEXTURE = "TEXTURE", "Texture"
    MATERIAL = "MATERIAL", "Material"
    COLOUR = "COLOUR", "Colour"


#: Slots whose parts attach at a socket, and the sockets each may use.
ATTACHING_SLOTS = {
    "hat": ("head",),
    "backpack": ("back",),
    "shoes": ("feet",),
    "held": ("hand_left", "hand_right"),
    "accessory": SOCKETS,
}

#: Unlock rule types (docs/cae/CAE-CONTRACTS.md section 8). CAE reads ownership; it never grants.
UNLOCK_TYPES = ("FREE", "ITEM", "QUEST")
