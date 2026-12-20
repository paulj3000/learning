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
