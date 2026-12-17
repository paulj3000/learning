"""LAI-ADV-LIFECYCLE-01a (ADR-085): adventure attempts, through HTTP on the real export.

The families' children are Pathfinders; the adventure is "Repair the Moonlight Bridge", which
records `BRIDGE_REPAIRED` and pays a reward rule on completion, so replays can be checked for
double payment. Covers: entry states and actions, start, continue, start over, play again, the
attempt fence, request-id idempotency, concurrency, child isolation, deny by default, permanent
progress, the legacy-start backstop and the launch point's validate-only mode.
"""

import json
import threading
import uuid

import pytest
from django.db import connection
from django.test import override_settings

from apps.catalog.models import Adventure
from apps.education.models import SkillEvidence
from apps.game_sessions.models import AdventureAction, AdventureSession, SessionStatus
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange, WorldState
from apps.progression.tests.adventure_play import _steps, answer, correct_answer
from apps.scoring.models import AwardLedgerEntry
from apps.users.models import ChildProfile

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

SLUG = "repair-the-moonlight-bridge"
REGION = "treasure-rush-cove"
LAUNCH = f"signpost-{SLUG}"


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def entry_url(child, slug=SLUG, action=""):
    return f"{base(child)}adventures/{slug}/entry/" + (f"{action}/" if action else "")


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def act(client, child, action, slug=SLUG, **body):
    body.setdefault("requestId", str(uuid.uuid4()))
    return post(client, entry_url(child, slug, action), body)


def entry(client, child, slug=SLUG) -> dict:
    response = client.get(entry_url(child, slug))
    assert response.status_code == 200, response.content
    return response.json()


def attempts(child):
    return AdventureSession.objects.filter(child=child, adventure__slug=SLUG)


def play_from(client, child, session_id, step_id, *, stop_before=None):
    """Answer correctly from `step_id` to the end (or up to `stop_before`)."""
    steps = _steps(SLUG)
    while step_id and step_id in steps and step_id != stop_before:
        if steps[step_id]["presentation"]["kind"] == "complete":
            break
        step_id = answer(client, child, session_id, step_id, SLUG).get("nextStepId")
    return step_id


def started(client, child) -> tuple[str, str]:
    response = act(client, child, "start")
    assert response.status_code == 201, response.content
    body = response.json()
    return body["session"]["session"]["id"], body["session"]["session"]["currentStepId"]


def completed_once(client, child) -> str:
    session_id, step_id = started(client, child)
    play_from(client, child, session_id, step_id)
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.COMPLETED
    return session_id


def permanent(child) -> dict:
    """Every per-child record a new attempt must never reset or pay twice."""
    return {
        "world": sorted(WorldChange.objects.filter(child=child).values_list("change_key", "pk")),
        "rules": sorted(GrantedRule.objects.filter(child=child).values_list("rule_id", flat=True)),
        "items": InventoryItem.objects.filter(child=child).count(),
        "ledger": sorted(
            AwardLedgerEntry.objects.filter(child=child).values_list("idempotency_key", flat=True)
        ),
    }


@pytest.fixture
def a(treasure, api):
    return api(treasure.families.a), treasure.families.a1


# --- entry state -------------------------------------------------------------------------------


def test_a_new_adventure_offers_start_and_reading_it_changes_nothing(a):
    client, child = a
    body = entry(client, child)
    assert body["version"] == 1
    assert body["title"] == Adventure.objects.get(slug=SLUG).title
    assert body["state"] == "NEW" and body["actions"] == ["START"]
    assert body["openSession"] is None
    assert (body["completionCount"], body["attemptCount"]) == (0, 0)
    assert body["lastCompletedAt"] is None and body["mayStartNew"] is True
    assert not attempts(child).exists()  # a read never opens an attempt


def test_start_opens_the_first_attempt_once_and_a_repeat_is_replayed(a):
    client, child = a
    request_id = str(uuid.uuid4())
    first = act(client, child, "start", requestId=request_id)
    assert first.status_code == 201, first.content
    again = act(client, child, "start", requestId=request_id)
    assert again.status_code == 200 and again.json()["replayed"] is True
    assert again.json()["session"]["session"]["id"] == first.json()["session"]["session"]["id"]
    assert attempts(child).count() == 1
    other = act(client, child, "start")
    assert other.status_code == 409
    assert other.json()["code"] == "not_new"
    assert other.json()["entry"]["state"] == "IN_PROGRESS"


def test_an_attempt_in_progress_reports_its_checkpoint_objectives_and_score(a):
    client, child = a
    session_id, step_id = started(client, child)
    step_id = play_from(client, child, session_id, step_id, stop_before="order-planks")
    body = entry(client, child)
    assert body["state"] == "IN_PROGRESS"
    assert body["actions"] == ["CONTINUE", "START_OVER", "GO_BACK"]
    open_session = body["openSession"]
    assert open_session["id"] == session_id and open_session["attempt"] == 1
    assert open_session["checkpoint"] == {
        "stepId": "order-planks",
        "doneStepIds": ["inspect-bridge", "count-planks", "choose-bundle"],
        "valid": True,
    }
    assert open_session["score"] == {"stepsDone": 3, "correctAnswers": 2, "hintsUsed": 0}
    steps = _steps(SLUG)
    expected = []
    for done in ("inspect-bridge", "count-planks", "choose-bundle"):
        for objective in steps[done].get("objectiveIds") or []:
            if objective not in expected:
                expected.append(objective)
    assert open_session["objectives"] == expected
    assert open_session["checkpointId"] is None


# --- continue ----------------------------------------------------------------------------------


def test_continue_returns_the_open_attempt_where_it_stopped(a):
    client, child = a
    session_id, step_id = started(client, child)
    play_from(client, child, session_id, step_id, stop_before="choose-bundle")
    response = act(client, child, "continue")
    assert response.status_code == 200, response.content
    body = response.json()
    assert body["created"] is False
    assert body["session"]["session"]["id"] == session_id
    assert body["session"]["step"]["id"] == "choose-bundle"
    assert attempts(child).count() == 1


def test_continue_with_nothing_open_is_refused_with_the_entry_state(a):
    client, child = a
    response = act(client, child, "continue")
    assert response.status_code == 409
    assert response.json()["code"] == "no_open_attempt"
    assert response.json()["entry"]["state"] == "NEW"


def test_an_obsolete_checkpoint_falls_back_to_the_entry_and_keeps_the_old_attempt(a):
    client, child = a
    session_id, step_id = started(client, child)
    play_from(client, child, session_id, step_id, stop_before="order-planks")
    actions_before = AdventureAction.objects.filter(session_id=session_id).count()
    AdventureSession.objects.filter(pk=session_id).update(current_step_id="a-retired-step")
    assert entry(client, child)["openSession"]["checkpoint"]["valid"] is False

    request_id = str(uuid.uuid4())
    response = act(client, child, "continue", requestId=request_id)
    assert response.status_code == 201, response.content
    body = response.json()
    assert body["recoveredFromSessionId"] == session_id
    assert body["session"]["session"]["currentStepId"] == "inspect-bridge"
    old = AdventureSession.objects.get(pk=session_id)
    assert (old.status, old.ended_reason) == (SessionStatus.ABANDONED, "CHECKPOINT_INVALID")
    assert old.current_step_id == "a-retired-step"  # flagged, never rewritten or deleted
    assert AdventureAction.objects.filter(session_id=session_id).count() == actions_before
    replay = act(client, child, "continue", requestId=request_id)
    assert replay.status_code == 200 and replay.json()["replayed"] is True
    assert attempts(child).count() == 2


# --- start over --------------------------------------------------------------------------------


def test_start_over_abandons_the_attempt_keeps_it_and_opens_a_fresh_one(a):
    client, child = a
    session_id, step_id = started(client, child)
    play_from(client, child, session_id, step_id, stop_before="order-planks")
    evidence = SkillEvidence.objects.filter(child=child).count()
    actions = AdventureAction.objects.filter(session_id=session_id).count()
    saved = client.patch(
        f"{base(child)}world-state/",
        json.dumps({"lastCheckpointId": "bay:dock"}),
        content_type="application/json",
    )
    assert saved.status_code == 200, saved.content

    request_id = str(uuid.uuid4())
    response = act(client, child, "start-over", requestId=request_id, sessionId=session_id)
    assert response.status_code == 201, response.content
    body = response.json()
    assert body["abandonedSessionId"] == session_id
    fresh = body["session"]["session"]
    assert fresh["id"] != session_id and fresh["currentStepId"] == "inspect-bridge"
    assert body["entry"]["openSession"]["attempt"] == 2

    old = AdventureSession.objects.get(pk=session_id)
    assert (old.status, old.ended_reason) == (SessionStatus.ABANDONED, "START_OVER")
    assert AdventureAction.objects.filter(session_id=session_id).count() == actions  # kept
    assert SkillEvidence.objects.filter(child=child).count() == evidence  # mastery kept
    assert WorldState.objects.get(child=child).last_checkpoint_id == "bay:dock"

    replay = act(client, child, "start-over", requestId=request_id, sessionId=session_id)
    assert replay.status_code == 200
    assert replay.json()["replayed"] is True
    assert replay.json()["session"]["session"]["id"] == fresh["id"]
    assert replay.json()["abandonedSessionId"] == session_id
    assert attempts(child).count() == 2


def test_start_over_needs_the_attempt_the_child_confirmed(a):
    client, child = a
    session_id, _ = started(client, child)
    stale = act(client, child, "start-over", sessionId=str(uuid.uuid4()))
    assert stale.status_code == 409 and stale.json()["code"] == "stale_session"
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ACTIVE
    nothing = act(
        client, child, "start-over", slug="three-planks-for-the-bridge", sessionId=session_id
    )
    assert nothing.status_code == 404  # not the child's band, never attempted


def test_after_start_over_a_late_answer_for_the_old_attempt_cannot_land(a):
    client, child = a
    session_id, step_id = started(client, child)
    act(client, child, "start-over", sessionId=session_id)
    late = post(
        client,
        f"{base(child)}sessions/{session_id}/answers/",
        {
            "stepId": step_id,
            "answer": correct_answer(_steps(SLUG)[step_id]),
            "requestId": str(uuid.uuid4()),
        },
    )
    assert late.status_code == 409, late.content
    assert not AdventureAction.objects.filter(session_id=session_id).exists()


# --- play again --------------------------------------------------------------------------------


def test_play_again_keeps_the_completion_and_pays_nothing_twice(a):
    client, child = a
    first = completed_once(client, child)
    body = entry(client, child)
    assert body["state"] == "COMPLETED" and body["actions"] == ["PLAY_AGAIN", "GO_BACK"]
    assert body["completionCount"] == 1 and body["openSession"] is None
    once = permanent(child)
    assert "BRIDGE_REPAIRED" in {key for key, _ in once["world"]}
    assert once["rules"], "the adventure pays a reward rule on completion"
    evidence = SkillEvidence.objects.filter(child=child).count()

    request_id = str(uuid.uuid4())
    response = act(client, child, "play-again", requestId=request_id)
    assert response.status_code == 201, response.content
    replay_id = response.json()["session"]["session"]["id"]
    assert response.json()["entry"]["state"] == "COMPLETED_WITH_ACTIVE_REPLAY"
    assert response.json()["entry"]["actions"] == ["CONTINUE", "START_OVER", "GO_BACK"]
    assert act(client, child, "play-again", requestId=request_id).json()["replayed"] is True
    again = act(client, child, "play-again")
    assert again.status_code == 409 and again.json()["code"] == "attempt_open"

    play_from(client, child, replay_id, "inspect-bridge")
    body = entry(client, child)
    assert body["state"] == "COMPLETED" and body["completionCount"] == 2
    assert AdventureSession.objects.get(pk=first).status == SessionStatus.COMPLETED
    assert permanent(child) == once  # no world change, rule, item or ledger entry twice
    assert SkillEvidence.objects.filter(child=child).count() > evidence  # new evidence, kept


def test_play_again_before_any_completion_is_refused(a):
    client, child = a
    new = act(client, child, "play-again")
    assert new.status_code == 409 and new.json()["code"] == "not_completed"
    started(client, child)
    open_ = act(client, child, "play-again")
    assert open_.status_code == 409 and open_.json()["code"] == "attempt_open"


# --- the attempt fence for scene checkpoints ---------------------------------------------------


def test_a_checkpoint_lands_only_on_the_open_attempt(a):
    client, child = a
    session_id, _ = started(client, child)
    ok = act(client, child, "checkpoint", sessionId=session_id, attempt=1, checkpointId="bay:dock")
    assert ok.status_code == 200, ok.content
    assert entry(client, child)["openSession"]["checkpointId"] == "bay:dock"
    wrong_attempt = act(
        client, child, "checkpoint", sessionId=session_id, attempt=2, checkpointId="bay:pier"
    )
    assert wrong_attempt.status_code == 409 and wrong_attempt.json()["code"] == "stale_attempt"

    act(client, child, "start-over", sessionId=session_id)
    late = act(
        client, child, "checkpoint", sessionId=session_id, attempt=1, checkpointId="bay:pier"
    )
    assert late.status_code == 409 and late.json()["code"] == "stale_attempt"
    # The old attempt's id with the new attempt's number is still not the open attempt.
    forged = act(
        client, child, "checkpoint", sessionId=session_id, attempt=2, checkpointId="bay:pier"
    )
    assert forged.status_code == 409 and forged.json()["code"] == "stale_attempt"
    assert AdventureSession.objects.get(pk=session_id).checkpoint_id == "bay:dock"
    assert entry(client, child)["openSession"]["checkpointId"] is None  # the new attempt's own
    bad = act(client, child, "checkpoint", sessionId=session_id, attempt=1, checkpointId="Not Id")
    assert bad.status_code == 400


# --- isolation and deny by default -------------------------------------------------------------


def test_another_family_cannot_read_or_act_on_a_childs_entry(treasure, api):
    owner, stranger = api(treasure.families.a), api(treasure.families.b)
    child = treasure.families.a1
    session_id, _ = started(owner, child)
    assert stranger.get(entry_url(child)).status_code == 404
    for action, body in (
        ("start", {}),
        ("continue", {}),
        ("start-over", {"sessionId": session_id}),
        ("play-again", {}),
        ("checkpoint", {"sessionId": session_id, "attempt": 1, "checkpointId": "bay:dock"}),
    ):
        assert act(stranger, child, action, **body).status_code == 404, action
    assert attempts(child).count() == 1
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ACTIVE


def test_a_siblings_attempts_are_their_own(treasure, api):
    client = api(treasure.families.a)
    child, sibling = treasure.families.a1, treasure.families.a2
    session_id, _ = started(client, child)
    assert entry(client, sibling)["state"] == "NEW"
    refused = act(client, sibling, "start-over", sessionId=session_id)
    assert refused.status_code == 409 and refused.json()["code"] == "no_open_attempt"
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ACTIVE


def test_unknown_and_out_of_band_adventures_are_not_found_but_a_save_is_never_taken(a):
    client, child = a
    assert client.get(entry_url(child, "no-such-adventure")).status_code == 404
    assert client.get(entry_url(child, "three-planks-for-the-bridge")).status_code == 404
    session_id, _ = started(client, child)
    ChildProfile.objects.filter(pk=child.pk).update(age_band="SPROUT")
    body = entry(client, child)
    assert body["state"] == "IN_PROGRESS" and body["mayStartNew"] is False
    # G19 = NO: Start Over opens a new attempt, so it is not offered; Continue always is.
    assert body["actions"] == ["CONTINUE", "GO_BACK"]
    assert act(client, child, "continue").json()["session"]["session"]["id"] == session_id


# --- G19: Start Over never bypasses server eligibility (owner decision G19 = NO, N7) ------------


def _snapshot(child) -> dict:
    """Every row a refused Start Over must leave exactly as it was."""
    return {
        "sessions": sorted(
            AdventureSession.objects.filter(child=child).values_list(
                "pk", "status", "ended_reason", "current_step_id", "last_activity_at"
            )
        ),
        "actions": AdventureAction.objects.filter(session__child=child).count(),
        "permanent": permanent(child),
    }


def test_g19_start_over_is_refused_when_no_new_attempt_may_open_and_nothing_changes(a):
    client, child = a
    session_id, step_id = started(client, child)
    answer(client, child, session_id, step_id, SLUG)
    ChildProfile.objects.filter(pk=child.pk).update(age_band="SPROUT")
    before = _snapshot(child)

    refused = act(client, child, "start-over", sessionId=session_id)

    assert refused.status_code == 409
    body = refused.json()
    assert body["code"] == "start_over_not_allowed"
    # The typed refusal carries the current entry state, which now offers no Start Over.
    assert body["entry"]["mayStartNew"] is False
    assert body["entry"]["actions"] == ["CONTINUE", "GO_BACK"]
    assert body["entry"]["openSession"]["id"] == session_id
    assert set(body) == {"code", "entry"}  # no stack trace, no child data beyond the entry
    assert _snapshot(child) == before
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ACTIVE
    # The saved attempt is never taken away: Continue still works.
    resumed = act(client, child, "continue", sessionId=session_id)
    assert resumed.status_code == 200
    assert resumed.json()["session"]["session"]["id"] == session_id


def test_g19_a_replay_while_ineligible_is_refused_too_and_changes_nothing(a):
    """The same refused request sent again (a retry) is refused again; nothing opens."""
    client, child = a
    session_id, _ = started(client, child)
    ChildProfile.objects.filter(pk=child.pk).update(age_band="SPROUT")
    before = _snapshot(child)
    request_id = str(uuid.uuid4())
    for _ in range(2):
        refused = act(client, child, "start-over", sessionId=session_id, requestId=request_id)
        assert refused.status_code == 409
        assert refused.json()["code"] == "start_over_not_allowed"
    assert _snapshot(child) == before


def test_g19_an_unfinished_replay_offers_no_start_over_when_ineligible(a):
    client, child = a
    completed_once(client, child)
    replay = act(client, child, "play-again")
    assert replay.status_code == 201
    replay_id = replay.json()["session"]["session"]["id"]
    ChildProfile.objects.filter(pk=child.pk).update(age_band="SPROUT")
    body = entry(client, child)
    assert body["state"] == "COMPLETED_WITH_ACTIVE_REPLAY" and body["mayStartNew"] is False
    assert body["actions"] == ["CONTINUE", "GO_BACK"]
    before = _snapshot(child)
    refused = act(client, child, "start-over", sessionId=replay_id)
    assert refused.status_code == 409 and refused.json()["code"] == "start_over_not_allowed"
    assert _snapshot(child) == before


def test_g19_when_eligible_start_over_is_still_offered_and_works(a):
    client, child = a
    session_id, _ = started(client, child)
    body = entry(client, child)
    assert body["mayStartNew"] is True
    assert body["actions"] == ["CONTINUE", "START_OVER", "GO_BACK"]
    fresh = act(client, child, "start-over", sessionId=session_id)
    assert fresh.status_code == 201
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ABANDONED


def test_g19_one_childs_ineligibility_neither_leaks_to_nor_is_bypassed_by_another(treasure, api):
    """Parent and child isolation: eligibility is decided per child, and another family can
    neither restart the ineligible child's attempt nor learn that it exists."""
    owner, stranger = api(treasure.families.a), api(treasure.families.b)
    child, sibling = treasure.families.a1, treasure.families.a2
    child_session, _ = started(owner, child)
    sibling_session, _ = started(owner, sibling)
    ChildProfile.objects.filter(pk=child.pk).update(age_band="SPROUT")
    before = _snapshot(child)

    # Another family: not found, before any eligibility is considered. Nothing changes.
    assert stranger.get(entry_url(child)).status_code == 404
    assert act(stranger, child, "start-over", sessionId=child_session).status_code == 404
    # The ineligible child's own parent is refused with the typed error.
    refused = act(owner, child, "start-over", sessionId=child_session)
    assert refused.status_code == 409 and refused.json()["code"] == "start_over_not_allowed"
    # Naming the ineligible child's attempt through the sibling does not reach it.
    crossed = act(owner, sibling, "start-over", sessionId=child_session)
    assert crossed.status_code == 409 and crossed.json()["code"] == "stale_session"
    assert _snapshot(child) == before

    # The eligible sibling is unaffected: still offered, and it works for the sibling only.
    assert entry(owner, sibling)["actions"] == ["CONTINUE", "START_OVER", "GO_BACK"]
    assert act(owner, sibling, "start-over", sessionId=sibling_session).status_code == 201
    assert AdventureSession.objects.get(pk=sibling_session).status == SessionStatus.ABANDONED
    assert _snapshot(child) == before


def test_requests_need_a_request_id_and_nothing_else(a):
    client, child = a
    assert post(client, entry_url(child, action="start"), {}).status_code == 400
    extra = {"requestId": str(uuid.uuid4()), "status": "COMPLETED"}
    assert post(client, entry_url(child, action="start"), extra).status_code == 400
    assert not attempts(child).exists()


# --- compatibility and the legacy-start backstop -----------------------------------------------


def test_an_attempt_opened_by_the_legacy_start_is_continued(a):
    client, child = a
    legacy = post(client, f"{base(child)}content/adventures/{SLUG}/start/")
    assert legacy.status_code == 201
    body = entry(client, child)
    assert body["state"] == "IN_PROGRESS"
    assert body["openSession"]["id"] == legacy.json()["session"]["id"]
    assert act(client, child, "continue").json()["created"] is False


def test_with_the_backstop_off_the_legacy_starts_still_replay(a):
    client, child = a
    completed_once(client, child)
    legacy = post(client, f"{base(child)}content/adventures/{SLUG}/start/")
    assert legacy.status_code == 201  # unchanged behaviour until the client gate has merged


@override_settings(LAI_LIFECYCLE_START_BACKSTOP=True)
def test_with_the_backstop_on_no_legacy_start_replays_a_completed_adventure(a):
    client, child = a
    completed_once(client, child)
    for url in (
        f"{base(child)}content/adventures/{SLUG}/start/",
        f"{base(child)}adventures/{SLUG}/session/",
        f"{base(child)}regions/{REGION}/launch-points/{LAUNCH}/start/",
    ):
        response = post(client, url)
        assert response.status_code == 409, (url, response.content)
        assert response.json()["code"] == "lifecycle_choice_required"
        assert response.json()["entry"]["state"] == "COMPLETED"
    assert attempts(child).count() == 1
    # The gate's own Play Again still works, and a legacy start then resumes that attempt.
    replay_id = act(client, child, "play-again").json()["session"]["session"]["id"]
    resumed = post(client, f"{base(child)}content/adventures/{SLUG}/start/")
    assert resumed.status_code == 200 and resumed.json()["session"]["id"] == replay_id


def test_the_launch_point_can_validate_without_starting(a):
    client, child = a
    url = f"{base(child)}regions/{REGION}/launch-points/{LAUNCH}/start/"
    response = post(client, url, {"validateOnly": True})
    assert response.status_code == 200, response.content
    body = response.json()
    assert body["adventureId"] == SLUG and body["placeSlug"] == "pirate-builder-bay"
    assert body["entry"]["state"] == "NEW" and "session" not in body
    assert not attempts(child).exists()
    assert post(client, url).status_code == 201  # the plain start is unchanged


# --- concurrency -------------------------------------------------------------------------------


def _race(calls):
    results, errors = [], []

    def run(call):
        try:
            results.append(call())
        except Exception as error:  # noqa: BLE001 - reported below
            errors.append(error)
        finally:
            connection.close()

    threads = [threading.Thread(target=run, args=(call,)) for call in calls]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert not errors, errors
    return results


@pytest.mark.django_db(transaction=True)
def test_concurrent_start_over_opens_exactly_one_new_attempt(treasure, api):
    client, child = api(treasure.families.a), treasure.families.a1
    session_id, _ = started(client, child)
    request_id = str(uuid.uuid4())
    same = _race(
        [
            lambda: act(client, child, "start-over", requestId=request_id, sessionId=session_id)
            for _ in range(3)
        ]
    )
    assert sorted(r.status_code for r in same) == [200, 200, 201]
    assert len({r.json()["session"]["session"]["id"] for r in same}) == 1
    assert attempts(child).filter(status=SessionStatus.ACTIVE).count() == 1

    open_id = attempts(child).get(status=SessionStatus.ACTIVE).pk
    different = _race(
        [lambda: act(client, child, "start-over", sessionId=str(open_id)) for _ in range(3)]
    )
    assert sorted(r.status_code for r in different) == [201, 409, 409]
    assert {r.json()["code"] for r in different if r.status_code == 409} == {"stale_session"}
    assert attempts(child).filter(status=SessionStatus.ACTIVE).count() == 1
    assert attempts(child).count() == 3  # every abandoned attempt kept


@pytest.mark.django_db(transaction=True)
def test_concurrent_starts_open_one_attempt(treasure, api):
    client, child = api(treasure.families.a), treasure.families.a1
    results = _race([lambda: act(client, child, "start") for _ in range(4)])
    assert sorted(r.status_code for r in results) == [201, 409, 409, 409]
    assert attempts(child).count() == 1


def test_a_finished_adventure_the_child_may_no_longer_start_offers_only_go_back(a):
    client, child = a
    completed_once(client, child)
    ChildProfile.objects.filter(pk=child.pk).update(age_band="SPROUT")
    body = entry(client, child)
    assert body["state"] == "COMPLETED" and body["mayStartNew"] is False
    assert body["actions"] == ["GO_BACK"]  # never a Play Again the server would refuse
    assert act(client, child, "play-again").status_code == 404
    assert attempts(child).count() == 1


def test_an_adventure_attempt_cannot_be_paused_so_open_means_active(a):
    client, child = a
    session_id, _ = started(client, child)
    paused = post(client, f"{base(child)}sessions/{session_id}/pause/")
    assert paused.status_code == 409 and paused.json()["error"]["code"] == "invalid_transition"
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ACTIVE
    assert entry(client, child)["openSession"]["id"] == session_id


def test_continue_with_the_attempt_shown_refuses_a_newer_one_opened_elsewhere(a):
    client, child = a
    shown, _ = started(client, child)
    ok = act(client, child, "continue", sessionId=shown)
    assert ok.status_code == 200 and ok.json()["session"]["session"]["id"] == shown
    act(client, child, "start-over", sessionId=shown)  # on another device
    stale = act(client, child, "continue", sessionId=shown)
    assert stale.status_code == 409 and stale.json()["code"] == "stale_session"
    assert stale.json()["entry"]["openSession"]["id"] != shown
    assert act(client, child, "continue").status_code == 200  # without it: as before
