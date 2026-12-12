"""LAI-NAV-09 (owner D13, D14, D15; 2026-12-08): the harbour bridge's keys are server-authoritative.

- D13: `BRIDGE_REPAIRED` and `TIDE_GATE_SET` are protected. Only their bridge-repair adventures
  record them (the server's step path); the generic POST refuses them without a completed
  producing session, so the 3D Beat the Tide trial or a forged request cannot set them. Rows that
  already exist are kept and keep counting.
- D15: protecting them switches on no reward: the spiral shell stays unawarded.
- D14: `backfill_bridge_repairs` records the key for children with a completed bridge-repair
  adventure and no row. Dry run by default, idempotent, no rewards, and its rollback removes only
  what it wrote.

The real exported content plays through HTTP (`test_tide_gate_bridge`'s path).
"""

import io
import json

import pytest
from django.core.management import call_command

from apps.game_sessions.models import AdventureSession
from apps.game_sessions.tests.test_tide_gate_bridge import PATH, TIDE_GATE, play_once
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression import protected_changes as protected
from apps.progression.bridge_backfill import (
    ADVENTURE_CLASS,
    BACKFILL_MARK,
    LEGACY_CLASS,
    backfill_bridge_repairs,
    rollback_bridge_backfill,
)
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change, world_change_keys
from apps.scoring.models import AwardLedgerEntry
from apps.seasons.models import SeasonalCompletion

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

BAY = "pirate-builder-bay"
BRIDGE = "BRIDGE_REPAIRED"
GATE = "TIDE_GATE_SET"
SPIRAL_RULE = "reward-bridge-world-change"


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def explorer(child):
    child.age_band = "EXPLORER"
    child.save(update_fields=["age_band"])
    return child


@pytest.fixture
def a(treasure, api):
    return api(treasure.families.a), explorer(treasure.families.a1)


def rows(child, key=BRIDGE):
    return WorldChange.objects.filter(child=child, change_key=key)


# --- D13: protection -----------------------------------------------------------------------------


def test_both_keys_are_protected_and_produced_only_by_the_bridge_adventures():
    bridge = protected.lookup(BRIDGE)
    gate = protected.lookup(GATE)
    assert bridge.location_slug == gate.location_slug == BAY
    assert {(p.kind, p.slug, p.step_id) for p in bridge.producers} == {
        (protected.ADVENTURE, "three-planks-for-the-bridge", "bridge-mended"),
        (protected.ADVENTURE, "repair-the-moonlight-bridge", "bridge-repaired"),
        (protected.ADVENTURE, TIDE_GATE, "bridge-mended"),
    }
    assert {(p.kind, p.slug, p.step_id) for p in gate.producers} == {
        (protected.ADVENTURE, TIDE_GATE, "tide-gate-set"),
    }


@pytest.mark.parametrize(
    "change_type, key, source",
    [
        ("REPAIR", BRIDGE, "exploration:beat-the-tide"),  # the 3D trial's old browser write
        ("REPAIR", BRIDGE, ""),
        ("CREATE", GATE, "exploration:beat-the-tide"),
    ],
)
def test_the_client_cannot_write_a_bridge_key_without_a_finished_adventure(
    a, change_type, key, source
):
    client, child = a
    refused = post(
        client,
        f"{base(child)}world-changes/",
        {"locationSlug": BAY, "changeType": change_type, "changeKey": key, "source": source},
    )
    assert refused.status_code == 400
    assert not rows(child, key).exists()


def test_an_unfinished_session_cannot_prove_the_bridge(a):
    client, child = a
    started = post(client, f"{base(child)}content/adventures/{TIDE_GATE}/start/")
    session_id = started.json()["session"]["id"]
    refused = post(
        client,
        f"{base(child)}world-changes/",
        {"locationSlug": BAY, "changeType": "REPAIR", "changeKey": BRIDGE,
         "sourceSessionId": session_id},
    )  # fmt: skip
    assert refused.status_code == 400
    assert not rows(child).exists()


def test_the_adventure_still_records_both_keys_once_and_pays_no_spiral_shell(a):
    client, child = a
    play_once(client, child)
    play_once(client, child)  # a replay
    assert rows(child).count() == 1 and rows(child, GATE).count() == 1
    assert not GrantedRule.objects.filter(child=child, rule__rule_id=SPIRAL_RULE).exists()
    assert not InventoryItem.objects.filter(child=child, item__item_id="spiral-shell").exists()


def test_an_existing_row_whatever_wrote_it_keeps_the_bridge_mended(a):
    _client, child = a
    # A row the 3D trial wrote before D13 (no session): kept, and it still counts.
    record_world_change(child, location_slug=BAY, change_type="REPAIR", change_key=BRIDGE)
    assert BRIDGE in world_change_keys(child)


# --- D14: back-fill -------------------------------------------------------------------------------


def mended_but_lost_the_row(client, child):
    """A child who completed the two-stage Tide Gate, whose BRIDGE_REPAIRED row is missing."""
    play_once(client, child)
    rows(child).delete()


def legacy_tide_gate(client, child):
    """A Tide Gate completion from before the two-stage mission: its trail never reached
    bridge-mended and it recorded TIDE_GATE_SET only."""
    session_id = play_once(client, child)
    session = AdventureSession.objects.get(pk=session_id)
    session.actions.filter(step_id="bridge-mended").delete()
    session.actions.filter(next_step_id="bridge-mended").delete()
    rows(child).delete()
    return session


def side_effects(child) -> tuple[int, int, int, int]:
    return (
        AwardLedgerEntry.objects.filter(child=child).count(),
        GrantedRule.objects.filter(child=child).count(),
        InventoryItem.objects.filter(child=child).count(),
        SeasonalCompletion.objects.filter(child=child).count(),
    )


def test_a_dry_run_counts_and_writes_nothing(a):
    client, child = a
    mended_but_lost_the_row(client, child)
    report = backfill_bridge_repairs()
    assert report.classes[ADVENTURE_CLASS].eligible == 1
    assert report.by_adventure == {TIDE_GATE: 1}
    assert report.classes[ADVENTURE_CLASS].recorded == 0
    assert not rows(child).exists()


def test_apply_records_once_with_no_reward_and_is_idempotent(a, treasure):
    client, child = a
    mended_but_lost_the_row(client, child)
    sibling = treasure.families.a2
    record_world_change(sibling, location_slug=BAY, change_type="REPAIR", change_key=BRIDGE)
    before = side_effects(child)

    first = backfill_bridge_repairs(apply=True)
    assert first.classes[ADVENTURE_CLASS].recorded == 1
    assert first.already_had >= 1  # the sibling's existing row is left as it is
    [row] = rows(child)
    assert row.payload == {"backfill": BACKFILL_MARK, "evidence": ADVENTURE_CLASS}
    assert AdventureSession.objects.get(pk=row.source_session_id).adventure.slug == TIDE_GATE
    assert side_effects(child) == before  # no ledger, grant, item or seasonal row
    assert BRIDGE in world_change_keys(child)

    again = backfill_bridge_repairs(apply=True)
    assert again.classes[ADVENTURE_CLASS].recorded == 0
    assert rows(child).count() == 1


def test_beat_the_tide_is_never_evidence(a):
    _client, child = a
    # No completed bridge adventure at all: the child played only the 3D trial.
    report = backfill_bridge_repairs(apply=True)
    assert report.classes[ADVENTURE_CLASS].eligible == 0
    assert not rows(child).exists()


def test_the_legacy_tide_gate_class_is_reported_and_recorded_only_when_included(a):
    client, child = a
    legacy_tide_gate(client, child)
    report = backfill_bridge_repairs(apply=True)
    assert report.classes[LEGACY_CLASS].eligible == 1
    assert report.classes[LEGACY_CLASS].recorded == 0
    assert not rows(child).exists()

    included = backfill_bridge_repairs(apply=True, include_legacy_tide_gate=True)
    assert included.classes[LEGACY_CLASS].recorded == 1
    assert rows(child).get().payload["evidence"] == LEGACY_CLASS


def test_rollback_removes_only_back_filled_rows(a, treasure):
    client, child = a
    mended_but_lost_the_row(client, child)
    earned = explorer(treasure.families.a2)
    play_once(client, earned)  # a real, earned row
    backfill_bridge_repairs(apply=True)

    assert rollback_bridge_backfill() == 1  # a dry run counts
    assert rows(child).exists()
    assert rollback_bridge_backfill(apply=True) == 1
    assert not rows(child).exists()
    assert rows(earned).count() == 1


def test_the_command_is_a_dry_run_by_default_and_prints_counts_only(a):
    client, child = a
    mended_but_lost_the_row(client, child)
    out = io.StringIO()
    call_command("backfill_bridge_repairs", stdout=out)
    text = out.getvalue()
    assert text.startswith("DRY RUN")
    assert "class adventure: eligible 1, recorded 0" in text
    assert str(child.pk) not in text and child.nickname not in text
    assert not rows(child).exists()

    out = io.StringIO()
    call_command("backfill_bridge_repairs", "--apply", stdout=out)
    assert "class adventure: eligible 1, recorded 1" in out.getvalue()
    assert rows(child).count() == 1


def test_path_mends_the_bridge_before_the_gate():
    """The eligibility rule relies on the two-stage order (#286 aedba2a5)."""
    ids = [step for step, _ in PATH]
    assert ids.index("bridge-mended") < ids.index("tide-gate-set")
