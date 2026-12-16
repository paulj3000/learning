"""LAI-ADV-LIFECYCLE-01d (LAI-15): permanent progression survives Start Over and Play Again.

The lifecycle (Continue, Start Over, Play Again) only changes *attempts*. Everything permanent
stays: mastery evidence and the learning profile built on it, completion history, achievements,
world changes and unlocks, rewards (never paid twice) and what the parent dashboard reads.

These tests pin that contract at the data layer, so they hold on main today and must keep
holding once LAI-09's lifecycle service lands:

- Play Again: a finished adventure started again is a new attempt. The first completion, its
  actions and its evidence stay, and nothing is recorded or paid twice.
- Start Over: an unfinished attempt is set aside (ABANDONED), never deleted. Deleting it would
  cascade to SkillEvidence, StoryArtifact, AdventureAction, ChallengeAttempt and PuzzleAttempt.
- No production code deletes an AdventureSession, except the parent's erasure of a child.
- Attempts never cross children: a sibling and another family each get their own.
"""

import json
import re
import uuid
from pathlib import Path

import pytest

from apps.education.models import SkillEvidence, SkillProgress, StoryArtifact
from apps.game_sessions.models import AdventureAction, AdventureSession, SessionStatus
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.scoring.models import AwardLedgerEntry

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

MOONLIGHT = "repair-the-moonlight-bridge"  # Pathfinder; ends on an authored COMPLETE step

# The authored path, in order: (step id, right answer).
PATH = [
    ("inspect-bridge", {"kind": "narrative"}),
    ("count-planks", {"kind": "number-input", "value": 4}),
    ("choose-bundle", {"kind": "choice", "optionId": "bundle-2-2"}),
    ("order-planks", {"kind": "ordering", "order": ["short-plank", "medium-plank", "long-plank"]}),
    ("instruction-one", {"kind": "narrative"}),
    ("instruction-two", {"kind": "narrative"}),
    ("instruction-three", {"kind": "narrative"}),
    ("place-final-plank", {"kind": "choice", "optionId": "middle-gap"}),
    ("bridge-repaired", {"kind": "world-change"}),
]


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def start(client, child) -> dict:
    response = post(client, f"{base(child)}content/adventures/{MOONLIGHT}/start/")
    assert response.status_code in (200, 201), response.content
    return response.json()


def answer(client, child, session_id, steps) -> None:
    for step_id, body in steps:
        response = post(
            client,
            f"{base(child)}sessions/{session_id}/answers/",
            {"stepId": step_id, "answer": body, "requestId": str(uuid.uuid4())},
        )
        assert response.status_code == 200, (step_id, response.content)
        assert response.json()["action"] == "ADVANCE", step_id


def permanent(child) -> dict:
    """Everything the lifecycle must never take away, as counts and sets for one child."""
    return {
        "world_changes": sorted(
            WorldChange.objects.filter(child=child).values_list("location_slug", "change_key")
        ),
        "ledger": AwardLedgerEntry.objects.filter(child=child).count(),
        "ledger_keys": sorted(
            AwardLedgerEntry.objects.filter(child=child).values_list("idempotency_key", flat=True)
        ),
        "items": sorted(
            InventoryItem.objects.filter(child=child).values_list("item_id", flat=True)
        ),
        "granted_rules": GrantedRule.objects.filter(child=child).count(),
        "completed": AdventureSession.objects.filter(
            child=child, status=SessionStatus.COMPLETED
        ).count(),
    }


def mastery(child) -> dict:
    """Each learning objective's progress, by objective code."""
    return {
        row["learning_objective_code"]: row
        for row in SkillProgress.objects.filter(child=child).values()
    }


@pytest.fixture
def family(treasure, api):
    return api(treasure.families.a), treasure.families.a1, treasure.families.a2


def test_play_again_keeps_the_first_completion_and_pays_nothing_twice(family):
    client, child, _ = family
    first = start(client, child)["session"]["id"]
    answer(client, child, first, PATH)
    assert AdventureSession.objects.get(pk=first).status == SessionStatus.COMPLETED
    after_first = permanent(child)
    first_actions = AdventureAction.objects.filter(session_id=first).count()
    first_evidence = SkillEvidence.objects.filter(adventure_session_id=first).count()
    mastery_after_first = mastery(child)
    assert ("pirate-builder-bay", "BRIDGE_REPAIRED") in after_first["world_changes"]
    assert first_actions > 0

    # Play Again: a new attempt, from the entry step.
    again = start(client, child)
    assert again["session"]["id"] != first
    assert again["step"]["id"] == "inspect-bridge"
    answer(client, child, again["session"]["id"], PATH)

    after_second = permanent(child)
    # Completion history grows; it never loses the first.
    assert AdventureSession.objects.get(pk=first).status == SessionStatus.COMPLETED
    assert after_second["completed"] == after_first["completed"] + 1
    assert AdventureAction.objects.filter(session_id=first).count() == first_actions
    assert SkillEvidence.objects.filter(adventure_session_id=first).count() == first_evidence
    # Nothing permanent is recorded, granted or paid twice.
    assert after_second["world_changes"] == after_first["world_changes"]
    assert after_second["ledger_keys"] == after_first["ledger_keys"]
    assert after_second["items"] == after_first["items"]
    assert after_second["granted_rules"] == after_first["granted_rules"]
    # Mastery never goes backwards because of a replay.
    assert mastery_after_first
    for key, before in mastery_after_first.items():
        now = mastery(child)[key]
        assert now["independent_success_count"] >= before["independent_success_count"], key


def test_setting_an_unfinished_attempt_aside_keeps_everything_permanent(family):
    """Start Over's required mechanism: the old attempt is ABANDONED, never deleted."""
    client, child, _ = family
    first = start(client, child)["session"]["id"]
    # Part way through, before the world change, with evidence already recorded.
    answer(client, child, first, PATH[:4])
    session = AdventureSession.objects.get(pk=first)
    StoryArtifact.objects.create(
        child=child,
        adventure_session=session,
        title="Our bridge",
        scenes=[],
        created_at=session.last_activity_at,
    )
    evidence = SkillEvidence.objects.filter(adventure_session=session).count()
    actions = AdventureAction.objects.filter(session=session).count()
    before = permanent(child)
    assert evidence > 0 and actions > 0

    AdventureSession.objects.filter(pk=first).update(status=SessionStatus.ABANDONED)
    restarted = start(client, child)
    assert restarted["session"]["id"] != first
    assert restarted["step"]["id"] == "inspect-bridge"

    # The set-aside attempt and everything hanging off it are still there.
    assert AdventureSession.objects.filter(pk=first).exists()
    assert SkillEvidence.objects.filter(adventure_session_id=first).count() == evidence
    assert AdventureAction.objects.filter(session_id=first).count() == actions
    assert StoryArtifact.objects.filter(adventure_session_id=first).count() == 1
    assert permanent(child) == before


def test_finishing_after_a_restart_records_the_world_change_once(family):
    client, child, _ = family
    first = start(client, child)["session"]["id"]
    answer(client, child, first, PATH[:3])
    AdventureSession.objects.filter(pk=first).update(status=SessionStatus.ABANDONED)
    second = start(client, child)["session"]["id"]
    answer(client, child, second, PATH)
    keys = list(
        WorldChange.objects.filter(child=child, change_key="BRIDGE_REPAIRED").values_list(
            "source_session_id", flat=True
        )
    )
    assert keys == [str(second)]


def test_a_duplicate_start_keeps_one_open_attempt(family):
    client, child, _ = family
    one = start(client, child)["session"]["id"]
    two = start(client, child)["session"]["id"]
    assert one == two
    assert (
        AdventureSession.objects.filter(
            child=child, adventure__slug=MOONLIGHT, status=SessionStatus.ACTIVE
        ).count()
        == 1
    )


def test_attempts_never_cross_children(treasure, api):
    families = treasure.families
    parent_a, parent_b = api(families.a), api(families.b)
    mine = start(parent_a, families.a1)["session"]["id"]
    answer(parent_a, families.a1, mine, PATH[:2])

    # A sibling starts their own attempt at the entry step.
    sibling = start(parent_a, families.a2)
    assert sibling["session"]["id"] != mine
    assert sibling["step"]["id"] == "inspect-bridge"

    # Another family cannot read, answer or start from the first child's attempt.
    step = parent_b.get(f"{base(families.a1)}sessions/{mine}/step/")
    assert step.status_code in (403, 404)
    forged = post(
        parent_b,
        f"{base(families.a1)}sessions/{mine}/answers/",
        {"stepId": "choose-bundle", "answer": PATH[2][1], "requestId": str(uuid.uuid4())},
    )
    assert forged.status_code in (403, 404)
    assert post(
        parent_b, f"{base(families.a1)}content/adventures/{MOONLIGHT}/start/"
    ).status_code in (
        403,
        404,
    )
    assert AdventureSession.objects.get(pk=mine).current_step_id == "choose-bundle"


# Production code that may delete an AdventureSession: only a parent's erasure of a child.
ERASURE_ALLOWED = {"apps/users/deletion.py"}
DELETES_A_SESSION = re.compile(
    r"AdventureSession\.objects[^\n]*\.delete\(|\bsessions?\.delete\(|adventure_sessions[^\n]*\.delete\("
)


def test_no_production_code_deletes_an_adventure_session():
    """Guard: a Start Over that deletes the attempt would cascade to mastery evidence, the
    child's stories and the action history. Restart sets the attempt aside instead."""
    apps = Path(__file__).resolve().parents[2]
    offenders = []
    for path in apps.rglob("*.py"):
        relative = path.relative_to(apps.parent).as_posix()
        if "/tests/" in relative or "/migrations/" in relative or relative in ERASURE_ALLOWED:
            continue
        for number, line in enumerate(path.read_text().splitlines(), start=1):
            if DELETES_A_SESSION.search(line):
                offenders.append(f"{relative}:{number}: {line.strip()}")
    assert offenders == []
