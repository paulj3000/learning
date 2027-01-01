"""The CAE vocabulary is the one table; the older NPC and player lists are views of it."""

from apps.avatars import vocabulary as avatars_v
from apps.cape.models import RegistryStatus
from apps.characters import vocabulary as v
from apps.npcs import vocabulary as npcs_v


def test_the_npc_and_player_lists_together_cover_the_whole_cae_table():
    """D4 added the four new states (and `interact`) to the NPC list, so the union is all 18."""
    union = set(npcs_v.ANIMATION_STATES) | set(avatars_v.PLAYER_ANIMATION_STATES)
    assert union == set(v.ANIMATION_STATES)
    assert set(v.EXISTING_STATES) <= union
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


def test_every_state_has_a_loop_flag_and_a_fallback_chain_that_ends_in_idle():
    assert set(v.FALLBACKS) == set(v.ANIMATION_STATES)
    assert v.LOOPING_STATES <= set(v.ANIMATION_STATES)
    for state, chain in v.FALLBACKS.items():
        assert set(chain) <= set(v.ANIMATION_STATES) - {state}
        assert state == "idle" or chain[-1] == "idle"


def test_every_fallback_chain_terminates():
    for state in v.ANIMATION_STATES:
        seen, frontier = {state}, list(v.FALLBACKS[state])
        while frontier:
            nxt = frontier.pop()
            if nxt not in seen:
                seen.add(nxt)
                frontier += v.FALLBACKS[nxt]
        assert "idle" in seen


def test_the_npc_table_agrees_with_the_cae_table_for_every_shared_state():
    for state in npcs_v.ANIMATION_STATES:
        assert npcs_v.ANIMATION_FALLBACKS[state] == v.FALLBACKS[state], state
        assert (state in npcs_v.LOOPING_ANIMATION_STATES) == (state in v.LOOPING_STATES), state


def test_the_player_states_are_a_subset_of_the_cae_table():
    assert set(avatars_v.PLAYER_ANIMATION_STATES) <= set(v.ANIMATION_STATES)
