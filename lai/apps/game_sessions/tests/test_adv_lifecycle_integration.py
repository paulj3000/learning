"""LAI-ADV-LIFECYCLE-01d (LAI-15): the entry lifecycle end to end, through HTTP, on real content.

Plays "Repair the Moonlight Bridge" (Pathfinder, authored COMPLETE step) through LAI-09's entry
contract v1 (`children/{id}/adventures/{slug}/entry/`) and the step runner's answers route, and
checks each owner-listed scenario at the server:

first entry, leave and return, continue, restart, cancel (Go Back: nothing sent), replay, resume
an unfinished replay, a second device, duplicate start and restart requests, child isolation,
world changes and mastery intact, no duplicate rewards, existing progression compatibility.
"""

import json
import uuid

import pytest

from apps.education.models import SkillEvidence, SkillProgress
from apps.game_sessions.models import AdventureAction, AdventureSession, SessionStatus
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.scoring.models import AwardLedgerEntry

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
    body = response.json()
    assert body["version"] == 1
    return body


def decide(client, child, choice: str, request_id: str | None = None, **extra) -> dict:
    body = {"requestId": request_id or str(uuid.uuid4()), **extra}
    response = post(client, entry_url(child, choice), body)
    assert response.status_code in (200, 201), (choice, response.content)
    return response.json()


def session_id(result: dict) -> str:
    session = result["session"]
    return str(session["session"]["id"] if "session" in session else session["id"])


def answer(client, child, sid, steps) -> None:
    for step_id, body in steps:
        response = post(
            client,
            f"/api/v1/children/{child.pk}/sessions/{sid}/answers/",
            {"stepId": step_id, "answer": body, "requestId": str(uuid.uuid4())},
        )
        assert response.status_code == 200, (step_id, response.content)


def permanent(child) -> dict:
    return {
        "world_changes": sorted(
            WorldChange.objects.filter(child=child).values_list("location_slug", "change_key")
        ),
        "ledger_keys": sorted(
            AwardLedgerEntry.objects.filter(child=child).values_list("idempotency_key", flat=True)
        ),
        "items": sorted(
            InventoryItem.objects.filter(child=child).values_list("item_id", flat=True)
        ),
        "granted_rules": GrantedRule.objects.filter(child=child).count(),
        "evidence": SkillEvidence.objects.filter(child=child).count(),
    }


@pytest.fixture
def family(treasure, api):
    return api(treasure.families.a), treasure.families.a1, treasure.families.a2


def test_first_entry_is_new_and_start_opens_the_entry_step(family):
    client, child, _ = family
    entry = read(client, child)
    assert entry["state"] == "NEW"
    assert "START" in entry["actions"]
    assert entry["openSession"] is None
    assert entry["title"]
    result = decide(client, child, "start")
    sid = session_id(result)
    assert AdventureSession.objects.get(pk=sid).current_step_id == "inspect-bridge"


def test_leave_and_return_offers_continue_at_the_same_step(family):
    client, child, _ = family
    sid = session_id(decide(client, child, "start"))
    answer(client, child, sid, PATH[:3])
    entry = read(client, child)
    assert entry["state"] == "IN_PROGRESS"
    assert {"CONTINUE", "START_OVER", "GO_BACK"} <= set(entry["actions"])
    assert "PLAY_AGAIN" not in entry["actions"]
    assert entry["openSession"]["id"] == sid
    assert entry["openSession"]["currentStepId"] == "order-planks"

    continued = decide(client, child, "continue")
    assert session_id(continued) == sid
    assert AdventureSession.objects.get(pk=sid).current_step_id == "order-planks"


def test_going_back_sends_nothing_and_changes_nothing(family):
    """Go Back is client-only: reading the entry twice changes no state."""
    client, child, _ = family
    sid = session_id(decide(client, child, "start"))
    answer(client, child, sid, PATH[:2])
    before = (AdventureSession.objects.filter(child=child).count(), permanent(child))
    read(client, child)
    read(client, child)
    assert (AdventureSession.objects.filter(child=child).count(), permanent(child)) == before
    assert AdventureSession.objects.get(pk=sid).status == SessionStatus.ACTIVE


def test_start_over_sets_the_attempt_aside_and_keeps_everything_permanent(family):
    client, child, _ = family
    old = session_id(decide(client, child, "start"))
    answer(client, child, old, PATH[:4])
    actions = AdventureAction.objects.filter(session_id=old).count()
    before = permanent(child)

    fresh = session_id(decide(client, child, "start-over", sessionId=old))
    assert fresh != old
    assert AdventureSession.objects.get(pk=fresh).current_step_id == "inspect-bridge"
    kept = AdventureSession.objects.get(pk=old)
    assert kept.status == SessionStatus.ABANDONED
    assert AdventureAction.objects.filter(session_id=old).count() == actions
    assert permanent(child) == before


def test_a_repeated_start_over_request_starts_one_attempt(family):
    client, child, _ = family
    old = session_id(decide(client, child, "start"))
    answer(client, child, old, PATH[:2])
    request_id = str(uuid.uuid4())
    one = session_id(decide(client, child, "start-over", request_id, sessionId=old))
    two = session_id(decide(client, child, "start-over", request_id, sessionId=old))
    assert one == two
    open_attempts = AdventureSession.objects.filter(
        child=child, adventure__slug=MOONLIGHT, status=SessionStatus.ACTIVE
    )
    assert list(open_attempts.values_list("pk", flat=True)) == [uuid.UUID(one)]


def test_a_stale_start_over_from_a_second_device_is_refused(family):
    """Device A restarted; device B still names the old attempt and must not restart again."""
    client, child, _ = family
    old = session_id(decide(client, child, "start"))
    fresh = session_id(decide(client, child, "start-over", sessionId=old))
    stale = post(
        client, entry_url(child, "start-over"), {"requestId": str(uuid.uuid4()), "sessionId": old}
    )
    assert stale.status_code == 409, stale.content
    assert (
        AdventureSession.objects.filter(
            child=child, adventure__slug=MOONLIGHT, status=SessionStatus.ACTIVE
        ).count()
        == 1
    )
    assert read(client, child)["openSession"]["id"] == fresh


def test_a_duplicate_start_opens_one_attempt(family):
    client, child, _ = family
    request_id = str(uuid.uuid4())
    one = session_id(decide(client, child, "start", request_id))
    two = session_id(decide(client, child, "start", request_id))
    assert one == two
    assert AdventureSession.objects.filter(child=child, adventure__slug=MOONLIGHT).count() == 1


def test_completed_offers_play_again_which_keeps_history_and_pays_once(family):
    client, child, _ = family
    first = session_id(decide(client, child, "start"))
    answer(client, child, first, PATH)
    after_first = permanent(child)
    mastery = dict(
        SkillProgress.objects.filter(child=child).values_list(
            "learning_objective_code", "independent_success_count"
        )
    )
    entry = read(client, child)
    assert entry["state"] == "COMPLETED"
    assert {"PLAY_AGAIN", "GO_BACK"} <= set(entry["actions"])
    assert "CONTINUE" not in entry["actions"]
    assert entry["completionCount"] == 1

    replay = session_id(decide(client, child, "play-again"))
    assert replay != first
    answer(client, child, replay, PATH)

    assert AdventureSession.objects.get(pk=first).status == SessionStatus.COMPLETED
    after_second = permanent(child)
    for key in ("world_changes", "ledger_keys", "items", "granted_rules"):
        assert after_second[key] == after_first[key], key
    assert after_second["evidence"] >= after_first["evidence"]
    for code, count in mastery.items():
        assert (
            SkillProgress.objects.get(
                child=child, learning_objective_code=code
            ).independent_success_count
            >= count
        ), code
    assert read(client, child)["completionCount"] == 2


def test_an_unfinished_replay_offers_continue_and_start_over(family):
    client, child, _ = family
    first = session_id(decide(client, child, "start"))
    answer(client, child, first, PATH)
    replay = session_id(decide(client, child, "play-again"))
    answer(client, child, replay, PATH[:2])

    entry = read(client, child)
    assert entry["state"] == "COMPLETED_WITH_ACTIVE_REPLAY"
    assert {"CONTINUE", "START_OVER"} <= set(entry["actions"])
    assert entry["openSession"]["id"] == replay
    assert entry["openSession"]["currentStepId"] == "choose-bundle"
    assert session_id(decide(client, child, "continue")) == replay


def test_existing_progression_without_lifecycle_fields_reads_as_completed(family):
    """A child who finished before the lifecycle existed (a legacy COMPLETED session and the
    world change) is offered Play Again, not a first start."""
    client, child, _ = family
    legacy = post(client, f"/api/v1/children/{child.pk}/content/adventures/{MOONLIGHT}/start/")
    assert legacy.status_code in (200, 201)
    answer(client, child, legacy.json()["session"]["id"], PATH)
    entry = read(client, child)
    assert entry["state"] == "COMPLETED"
    assert "PLAY_AGAIN" in entry["actions"]


def test_the_entry_never_crosses_children(treasure, api):
    families = treasure.families
    parent_a, parent_b = api(families.a), api(families.b)
    mine = session_id(decide(parent_a, families.a1, "start"))
    answer(parent_a, families.a1, mine, PATH[:2])

    assert read(parent_a, families.a2)["state"] == "NEW"
    assert parent_b.get(entry_url(families.a1)).status_code in (403, 404)
    for choice, extra in (
        ("continue", {}),
        ("start-over", {"sessionId": mine}),
        ("play-again", {}),
    ):
        response = post(
            parent_b, entry_url(families.a1, choice), {"requestId": str(uuid.uuid4()), **extra}
        )
        assert response.status_code in (403, 404), choice
    assert AdventureSession.objects.get(pk=mine).status == SessionStatus.ACTIVE
    assert AdventureSession.objects.get(pk=mine).current_step_id == "choose-bundle"


def test_signed_out_requests_are_refused(family, client):
    _, child, _ = family
    assert client.get(entry_url(child)).status_code in (401, 403)
    response = post(client, entry_url(child, "start"), {"requestId": str(uuid.uuid4())})
    assert response.status_code in (401, 403)
    assert not AdventureSession.objects.filter(child=child).exists()
