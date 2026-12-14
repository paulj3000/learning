"""OD-41 (owner, 2026-12-14): `CLOCKWORK_LIGHTHOUSE_FIXED` is protected by name, like the bridge's
keys (D13). Only the three dark-lighthouse adventures record it, through the server's graded step
path. The generic POST refuses it without a completed producing session, so a forged request
cannot light the lighthouse or finish light-the-harbor. Rows that already exist are kept and keep
counting. Protecting it switches on no reward: the key has no WORLD_CHANGE reward rule.

The real exported content is played through HTTP (`adventure_play`).
"""

import json

import pytest

from apps.catalog.models import RewardRule
from apps.game_sessions.models import AdventureSession, SessionStatus
from apps.inventory.models import GrantedRule
from apps.progression import protected_changes as protected
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change, world_change_keys
from apps.progression.tests.adventure_play import play, start

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

HARBOR = "clockwork-harbor"
KEY = "CLOCKWORK_LIGHTHOUSE_FIXED"
STEP = "the-lighthouse-turns"
#: Each variant and a band it serves.
VARIANTS = {
    "the-dark-lighthouse-counting": "PATHFINDER",
    "the-dark-lighthouse-groups": "PATHFINDER",
    "the-dark-lighthouse-two-step": "EXPLORER",
}


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def as_band(child, band):
    child.age_band = band
    child.save(update_fields=["age_band"])
    return child


@pytest.fixture
def a(treasure, api):
    return api(treasure.families.a), treasure.families.a1


def rows(child):
    return WorldChange.objects.filter(child=child, change_key=KEY)


def forge(client, child, **extra):
    return post(
        client,
        f"{base(child)}world-changes/",
        {"locationSlug": HARBOR, "changeType": "REPAIR", "changeKey": KEY, **extra},
    )


# --- the registry ------------------------------------------------------------------------------


def test_the_key_is_protected_and_produced_only_by_the_three_lighthouse_adventures():
    entry = protected.lookup(KEY)
    assert entry is not None and entry.location_slug == HARBOR
    assert {(p.kind, p.slug, p.step_id) for p in entry.producers} == {
        (protected.ADVENTURE, slug, STEP) for slug in VARIANTS
    }
    assert entry.client_writable  # with a completed producing session only


# --- a forged write is refused -------------------------------------------------------------------


@pytest.mark.parametrize("extra", [{}, {"sourceSessionId": "quest:light-the-harbor"}])
def test_a_forged_write_is_refused(a, extra):
    client, child = a
    refused = forge(client, child, **extra)
    assert refused.status_code == 400
    assert refused.json()["error"]["code"] == "protected_change_key"
    assert not rows(child).exists()
    assert KEY not in world_change_keys(child)


def test_a_forged_write_at_another_place_is_refused(a):
    client, child = a
    refused = forge(client, child, locationSlug="pirate-builder-bay")
    assert refused.status_code == 400
    assert not rows(child).exists()


def test_an_unfinished_session_cannot_prove_it(a):
    client, child = a
    session_id, _ = start(client, child, "the-dark-lighthouse-groups")
    refused = forge(client, child, sourceSessionId=session_id)
    assert refused.status_code == 400
    assert not rows(child).exists()


def test_a_finished_session_of_another_adventure_cannot_prove_it(a):
    client, child = a
    other = play(client, child, "repair-the-moonlight-bridge")
    refused = forge(client, child, sourceSessionId=other)
    assert refused.status_code == 400
    assert refused.json()["error"]["code"] == "wrong_producer"
    assert not rows(child).exists()


# --- legitimate play still records it, and existing rows count -----------------------------------


@pytest.mark.parametrize("slug, band", VARIANTS.items())
def test_every_variant_records_it_once_on_the_server_and_it_counts(a, slug, band):
    client, child = a
    as_band(child, band)
    session_id = play(client, child, slug)
    play(client, child, slug)  # a replay
    [row] = rows(child)
    assert row.location_slug == HARBOR
    assert str(row.source_session_id) == session_id
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.COMPLETED
    assert KEY in world_change_keys(child)


def test_a_finished_session_still_proves_it_through_the_post(a):
    client, child = a
    session_id = play(client, child, "the-dark-lighthouse-groups")
    proven = forge(client, child, sourceSessionId=session_id)
    assert proven.status_code == 200  # the server's own row, returned as it is
    assert rows(child).count() == 1


@pytest.mark.parametrize("location", [HARBOR, ""])
def test_an_existing_row_whatever_wrote_it_keeps_counting(a, location):
    _client, child = a
    # A row written before OD-41 with no session (or a blank-location legacy import): kept.
    record_world_change(child, location_slug=location, change_type="REPAIR", change_key=KEY)
    assert KEY in world_change_keys(child)


# --- no reward is switched on --------------------------------------------------------------------


def test_the_key_has_no_world_change_reward_rule():
    assert not [
        rule.rule_id
        for rule in RewardRule.objects.all()
        if (rule.trigger or {}).get("type") == "WORLD_CHANGE"
        and (rule.trigger or {}).get("changeKey") == KEY
    ]


def test_playing_pays_no_world_change_reward(a):
    client, child = a
    play(client, child, "the-dark-lighthouse-groups")
    assert rows(child).exists()
    paid = [g.rule for g in GrantedRule.objects.filter(child=child).select_related("rule")]
    assert not [rule.rule_id for rule in paid if (rule.trigger or {}).get("type") == "WORLD_CHANGE"]


def test_the_play_helper_refuses_a_stop_that_is_not_an_authored_step(a):
    """A misspelt `stop_before` fails loudly before playing anything, rather than quietly
    playing the adventure to its end."""
    client, child = a
    with pytest.raises(AssertionError, match="not an authored step"):
        play(client, child, "the-dark-lighthouse-groups", stop_before=STEP + "-typo")
    assert not AdventureSession.objects.filter(child=child).exists()
