"""M-WH-4 (LAI-NAV-01, owner decision 2026-12-06): the Explorer bay adventure mends the bridge.

An Explorer reaching the broken harbour bridge is given "The Tide Gate Calculation". It used to
record only TIDE_GATE_SET, so the bridge stayed broken for Explorers. It now mends the bridge
first (BRIDGE_REPAIRED), then sets the gate. This plays the real exported content through HTTP
for an Explorer who already finished the old version (TIDE_GATE_SET only), as LAI 06 asked:
both keys end up recorded once each, and replaying pays nothing twice.
"""

import json
import uuid

import pytest

from apps.game_sessions.models import AdventureSession, SessionStatus
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change
from apps.scoring.models import AwardLedgerEntry

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

TIDE_GATE = "the-tide-gate-calculation"
BAY = "pirate-builder-bay"

# The two-stage path, in authored order: (step id, answer).
PATH = [
    ("explorer-bridge-arrives", {"kind": "narrative"}),
    ("planks-still-in-place", {"kind": "number-input", "value": 11}),
    ("nails-for-the-new-planks", {"kind": "number-input", "value": 20}),
    ("bridge-mended", {"kind": "world-change"}),
    ("pip-has-a-problem", {"kind": "narrative"}),
    ("read-the-tide-board", {"kind": "number-input", "value": 125}),
    ("how-much-clearance", {"kind": "number-input", "value": 15}),
    ("predict-the-risk", {"kind": "choice", "optionId": "over"}),
    ("choose-the-gate-height", {"kind": "choice", "optionId": "one-fifty"}),
    ("pip-sets-the-gate", {"kind": "narrative"}),
    ("tide-gate-set", {"kind": "world-change"}),
]


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def play_once(client, child):
    started = post(client, f"{base(child)}content/adventures/{TIDE_GATE}/start/")
    assert started.status_code in (200, 201), started.content
    session_id = started.json()["session"]["id"]
    assert started.json()["step"]["id"] == "explorer-bridge-arrives"
    for step_id, body in PATH:
        response = post(
            client,
            f"{base(child)}sessions/{session_id}/answers/",
            {"stepId": step_id, "answer": body, "requestId": str(uuid.uuid4())},
        )
        assert response.status_code == 200, (step_id, response.content)
        assert response.json()["action"] == "ADVANCE", step_id
    return session_id


def keys(child) -> list[str]:
    return sorted(
        WorldChange.objects.filter(child=child, location_slug=BAY).values_list(
            "change_key", flat=True
        )
    )


@pytest.fixture
def explorer(treasure, api):
    child = treasure.families.a1
    child.age_band = "EXPLORER"
    child.save(update_fields=["age_band"])
    return api(treasure.families.a), child


def test_an_explorer_with_the_old_tide_gate_mends_the_bridge_and_nothing_pays_twice(explorer):
    client, child = explorer
    # An existing save: the old Tide Gate finished, so the cove opened but the bridge did not.
    record_world_change(child, location_slug=BAY, change_type="CREATE", change_key="TIDE_GATE_SET")
    assert keys(child) == ["TIDE_GATE_SET"]

    first = play_once(client, child)
    assert AdventureSession.objects.get(pk=first).status == SessionStatus.COMPLETED
    assert keys(child) == ["BRIDGE_REPAIRED", "TIDE_GATE_SET"]
    awards = AwardLedgerEntry.objects.filter(child=child).count()
    step_refs = list(
        AwardLedgerEntry.objects.filter(child=child).values_list("idempotency_key", flat=True)
    )
    assert len(step_refs) == len(set(step_refs))  # one ledger entry per award, none doubled

    play_once(client, child)  # a replay
    assert keys(child) == ["BRIDGE_REPAIRED", "TIDE_GATE_SET"]
    assert AwardLedgerEntry.objects.filter(child=child).count() == awards
