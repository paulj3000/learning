"""The CAE vocabulary is the one table; the older NPC and player lists are views of it."""

from apps.avatars import vocabulary as avatars_v
from apps.cape.models import RegistryStatus
from apps.characters import vocabulary as v
from apps.npcs import vocabulary as npcs_v


def test_existing_states_are_the_union_of_npc_and_player_states():
    union = set(npcs_v.ANIMATION_STATES) | set(avatars_v.PLAYER_ANIMATION_STATES)
    assert set(v.EXISTING_STATES) == union
    assert len(v.EXISTING_STATES) == 14


def test_new_states_are_additive_and_do_not_collide():
    assert set(v.NEW_STATES).isdisjoint(v.EXISTING_STATES)
    assert v.ANIMATION_STATES == v.EXISTING_STATES + v.NEW_STATES
    assert "pickup" in v.NEW_STATES


def test_sockets_keep_the_existing_five_in_order():
    assert v.SOCKETS == avatars_v.ATTACHMENT_SLOTS


def test_colour_roles_extend_the_existing_two():
    assert v.COLOUR_ROLES[:2] == avatars_v.COLOR_ROLES


def test_status_values_are_cape_registry_status():
    assert v.STATUS_VALUES == tuple(RegistryStatus.values)
