"""QA-STAB-01 (LAI-13): lifecycle coverage gaps found in the re-audit of main `5d1653fa`.

The existing lifecycle suites (`test_adv_lifecycle_protection.py`,
`test_adv_lifecycle_integration.py`, `test_adventure_lifecycle.py`) pin Start Over on an
unfinished first attempt and Play Again on a finished one. These tests add what they leave out,
through the entry contract v1 over HTTP on real content ("Repair the Moonlight Bridge"):

- Start Over on an unfinished *replay* (COMPLETED_WITH_ACTIVE_REPLAY) keeps the first completion,
  its count and the state, and sets only the replay aside.
- Mastery (SkillProgress) never goes backwards because of a Start Over.
- Points (with the scoring engine on and the development policy active), totals, items and world
  changes after a restart and a finish equal one clean play.
- What the parent dashboard reads (scoring summary, learning insights) does not change when an
  attempt is set aside, apart from the activity count of sessions started (a Start Over begins
  one).

Tests only: no production code changes.
"""

import json
import uuid
from collections import Counter

import pytest

from apps.education.models import SkillProgress
from apps.game_sessions.models import AdventureSession, SessionStatus
from apps.inventory.models import InventoryItem
from apps.progression.models import WorldChange
from apps.quests.models import QuestProgress
from apps.scoring.models import AwardLedgerEntry, ProgressionProjection

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

MOONLIGHT = "repair-the-moonlight-bridge"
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


def entry_url(child, choice: str = "") -> str:
    tail = f"{choice}/" if choice else ""
    return f"/api/v1/children/{child.pk}/adventures/{MOONLIGHT}/entry/{tail}"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def read(client, child) -> dict:
    response = client.get(entry_url(child))
    assert response.status_code == 200, response.content
    return response.json()


def decide(client, child, choice: str, **extra) -> str:
    response = post(client, entry_url(child, choice), {"requestId": str(uuid.uuid4()), **extra})
    assert response.status_code in (200, 201), (choice, response.content)
    session = response.json()["session"]
    return str(session["session"]["id"] if "session" in session else session["id"])


def answer(client, child, sid, steps) -> None:
    for step_id, body in steps:
        response = post(
            client,
            f"/api/v1/children/{child.pk}/sessions/{sid}/answers/",
            {"stepId": step_id, "answer": body, "requestId": str(uuid.uuid4())},
        )
        assert response.status_code == 200, (step_id, response.content)


def mastery(child) -> dict:
    return {
        row["learning_objective_code"]: row
        for row in SkillProgress.objects.filter(child=child).values(
            "learning_objective_code",
            "independent_success_count",
            "supported_success_count",
            "exposure_count",
            "recent_level",
        )
    }


def rewards(child) -> dict:
    """What one play is worth, without anything that names the child or the attempt."""
    projection = ProgressionProjection.objects.filter(child=child).values(
        "xp", "learning_points", "coins", "stars", "entry_count"
    )
    return {
        "ledger": Counter(
            AwardLedgerEntry.objects.filter(child=child).values_list(
                "entry_kind", "currency", "amount", "source_kind"
            )
        ),
        "projection": list(projection),
        "items": sorted(
            InventoryItem.objects.filter(child=child).values_list("item_id", flat=True)
        ),
        "world_changes": sorted(
            WorldChange.objects.filter(child=child).values_list("location_slug", "change_key")
        ),
        "quests": sorted(
            QuestProgress.objects.filter(child=child).values_list("quest__slug", "status")
        ),
    }


def dashboard(client, child) -> dict:
    """What the parent dashboard reads for this child."""
    out = {}
    for name in ("scoring", "learning-insights"):
        response = client.get(f"/api/v1/children/{child.pk}/{name}/")
        assert response.status_code == 200, (name, response.content)
        body = response.json()
        body.pop("window", None)  # the reporting window moves with the clock, not the data
        out[name] = body
    return out


@pytest.fixture
def scoring_on(settings, db):
    """The scoring engine on with the development fixture policy, so a play earns ledger entries
    (the treasure fixture alone awards nothing, which would make a points check vacuous)."""
    from apps.scoring import fixtures, policies

    settings.LAI_SCORING_ENABLED = True
    settings.LAI_SCORING_ALLOW_UNAPPROVED = True
    return policies.activate(fixtures.create_dev_policy())


@pytest.fixture
def family(treasure, api):
    return api(treasure.families.a), treasure.families.a1, treasure.families.a2


def test_start_over_on_an_unfinished_replay_keeps_the_first_completion(family):
    client, child, _ = family
    first = decide(client, child, "start")
    answer(client, child, first, PATH)
    replay = decide(client, child, "play-again")
    answer(client, child, replay, PATH[:3])
    entry = read(client, child)
    assert entry["state"] == "COMPLETED_WITH_ACTIVE_REPLAY"
    assert entry["completionCount"] == 1
    before = rewards(child)

    fresh = decide(client, child, "start-over", sessionId=replay)

    assert fresh not in (first, replay)
    assert AdventureSession.objects.get(pk=first).status == SessionStatus.COMPLETED
    assert AdventureSession.objects.get(pk=replay).status == SessionStatus.ABANDONED
    assert AdventureSession.objects.get(pk=fresh).current_step_id == "inspect-bridge"
    after = read(client, child)
    # Still finished once, now with a new open replay at the entry step.
    assert after["state"] == "COMPLETED_WITH_ACTIVE_REPLAY"
    assert after["completionCount"] == 1
    assert after["openSession"]["id"] == fresh
    assert rewards(child) == before


def test_start_over_never_lowers_mastery(family):
    client, child, _ = family
    old = decide(client, child, "start")
    answer(client, child, old, PATH[:4])  # evidence recorded for counting, bundles and order
    before = mastery(child)
    assert before

    decide(client, child, "start-over", sessionId=old)

    assert mastery(child) == before


def test_a_restart_then_a_finish_is_worth_exactly_one_clean_play(family, scoring_on):
    from apps.scoring.reconcile import reconcile_child

    client, child, sibling = family
    # The live hook reconciles after each gameplay commit; tests never commit, so settle by hand
    # after every phase, exactly where the live hook would have run.
    # Child: part way (points for the steps answered so far), Start Over, then finish.
    old = decide(client, child, "start")
    answer(client, child, old, PATH[:5])
    reconcile_child(child)
    fresh = decide(client, child, "start-over", sessionId=old)
    reconcile_child(child)
    answer(client, child, fresh, PATH)
    reconcile_child(child)
    # Sibling (same family, same band): one clean play.
    clean = decide(client, sibling, "start")
    answer(client, sibling, clean, PATH)
    reconcile_child(sibling)

    restarted, once = rewards(child), rewards(sibling)
    # Guards against a vacuous comparison (LAI-11 review of #507): one play must pay something.
    assert once["ledger"], "a clean play earns ledger entries"
    assert once["projection"], "a clean play updates the totals"
    assert once["world_changes"], "a clean play changes the world"
    assert restarted == once


def test_setting_an_attempt_aside_does_not_change_the_parent_dashboard(family):
    client, child, _ = family
    first = decide(client, child, "start")
    answer(client, child, first, PATH)
    replay = decide(client, child, "play-again")
    answer(client, child, replay, PATH[:4])
    before = dashboard(client, child)

    decide(client, child, "start-over", sessionId=replay)

    after = dashboard(client, child)
    # The one figure that moves: a Start Over begins a new attempt, which the activity summary
    # counts as a session started. Completions, mastery and points are unchanged.
    started = before["learning-insights"]["activity"]["sessionsStarted"]
    assert after["learning-insights"]["activity"]["sessionsStarted"] == started + 1
    after["learning-insights"]["activity"]["sessionsStarted"] = started
    assert after == before
    assert after["learning-insights"]["activity"]["adventuresCompleted"] == 1
