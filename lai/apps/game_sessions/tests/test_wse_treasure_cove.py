"""Phase 4 reference: Treasure Cove end to end through WSE (LAI-10, ADR-087, nge.v0 §11–§12, N5).

Content: the real export and the existing Treasure Cove seed (`treasure`), no new layout or asset.
The cove lives in Pirate Builder Bay, whose bridge adventure (`repair-the-moonlight-bridge` for the
families' Pathfinders) launches from the cove's signpost and records `BRIDGE_REPAIRED`. The one
test-only addition is a second authored `SpawnPoint` (`cove-lookout`), so a restored checkpoint
is not just the entry.

Every scenario runs in two modes (§12.1):
- **M1**: `LAI_{ALE,WSE,EML,DAD}_ENABLED` on. The WSE behaviour is asserted.
- **M0**: all four off. Every route answers as on `main`: no WSE field in any body, the WSE
  actions refused exactly as before, and the scene checkpoint answering FALLBACK (the island's
  saved place, as today).

The scenarios, in the manager's order: start; continue an unfinished adventure; Start Over
(progress kept, refused when `mayStartNew` is false, G19); replay a completed adventure;
checkpoint restore on leave and return; permanent world changes persist; navigation transitions;
progress across sessions and clients, through the server.
"""

import json
import uuid

import pytest

from apps.catalog.models import Location
from apps.education.models import SkillEvidence
from apps.game_sessions import wse
from apps.game_sessions.models import AdventureSession, EndedReason, SessionKind, SessionStatus
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange, WorldState
from apps.progression.tests.adventure_play import _steps, answer
from apps.quests.models import QuestProgress
from apps.regions.models import SpawnPoint
from apps.scoring.models import AwardLedgerEntry

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"
BAY = "pirate-builder-bay"
LANDING = f"{REGION}:cove-landing"
LOOKOUT = f"{REGION}:cove-lookout"
ADVENTURE = "repair-the-moonlight-bridge"
LAUNCH = f"signpost-{ADVENTURE}"
BRIDGE = "BRIDGE_REPAIRED"
BAY_SPOT = f"{BAY}:bridge-end"
LOCK_KEY = "WSE_COVE_TEST_LOCK"
WSE_SESSION_FIELDS = {"checkpointId", "actions"}
FLAGS = ("LAI_ALE_ENABLED", "LAI_WSE_ENABLED", "LAI_EML_ENABLED", "LAI_DAD_ENABLED")


# --- modes, content, clients -------------------------------------------------------------------


@pytest.fixture(params=["M1", "M0"])
def mode(request, settings):
    for flag in FLAGS:
        setattr(settings, flag, request.param == "M1")
    return request.param


@pytest.fixture
def cove(treasure):
    SpawnPoint.objects.get_or_create(
        region=treasure.region,
        checkpoint_id="cove-lookout",
        defaults={"label": "the lookout", "x": 4.0, "z": 2.0, "yaw": 0.0},
    )
    return treasure


@pytest.fixture
def a(cove, api, mode):
    return api(cove.families.a), cove.families.a1


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def code(response) -> str:
    body = response.json()
    return body.get("code") or body.get("error", {}).get("code")


def visit(client, child):
    response = post(client, f"{base(child)}regions/{REGION}/session/")
    assert response.status_code in (200, 201), response.content
    return response


def bootstrap(client, child) -> dict:
    response = client.get(f"{base(child)}regions/{REGION}/")
    assert response.status_code == 200, response.content
    return response.json()


def visit_action(client, child, session_id, action, body=None):
    return post(client, f"{base(child)}sessions/{session_id}/{action}/", body)


def entry(client, child) -> dict:
    response = client.get(f"{base(child)}adventures/{ADVENTURE}/entry/")
    assert response.status_code == 200, response.content
    return response.json()


def act(client, child, action, **body):
    body.setdefault("requestId", str(uuid.uuid4()))
    return post(client, f"{base(child)}adventures/{ADVENTURE}/entry/{action}/", body)


def scene(client, child, scene_id, **query) -> dict:
    response = client.get(f"{base(child)}scenes/{scene_id}/checkpoint/", query)
    assert response.status_code == 200, response.content
    return response.json()


def start_attempt(client, child) -> tuple[str, str]:
    response = act(client, child, "start")
    assert response.status_code == 201, response.content
    session = response.json()["session"]["session"]
    return session["id"], session["currentStepId"]


def play_to_end(client, child, session_id, step_id) -> None:
    steps = _steps(ADVENTURE)
    while step_id and steps[step_id]["presentation"]["kind"] != "complete":
        step_id = answer(client, child, session_id, step_id, ADVENTURE).get("nextStepId")
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.COMPLETED


def lock_the_bay() -> None:
    """The map closes the Bay (and with it the cove): a new attempt or visit may not open."""
    bay = Location.objects.get(slug=BAY)
    bay.source = {**(bay.source or {}), "unlockRequirement": {"changeKey": LOCK_KEY}}
    bay.save(update_fields=["source"])


def permanent(child) -> dict:
    """What no Start Over or replay may reset or pay twice (N7, ADR-085)."""
    return {
        "world": sorted(WorldChange.objects.filter(child=child).values_list("change_key", "pk")),
        "rules": sorted(GrantedRule.objects.filter(child=child).values_list("rule_id", flat=True)),
        "items": InventoryItem.objects.filter(child=child).count(),
        "ledger": sorted(
            AwardLedgerEntry.objects.filter(child=child).values_list("idempotency_key", flat=True)
        ),
        "evidence": SkillEvidence.objects.filter(child=child).count(),
        "quests": sorted(
            QuestProgress.objects.filter(child=child).values_list("quest_id", "status")
        ),
    }


def island_checkpoint(child):
    state = WorldState.objects.filter(child=child).first()
    return state.last_checkpoint_id if state else None


def assert_main_body(session: dict) -> None:
    """M0: a region visit body exactly as on `main`, with no WSE field."""
    assert not WSE_SESSION_FIELDS & set(session), session


# --- 1. start ----------------------------------------------------------------------------------


def test_start_the_cove_and_its_adventure(a, mode):
    client, child = a
    opened = visit(client, child)
    assert opened.status_code == 201
    body = bootstrap(client, child)
    if mode == "M1":
        assert opened.json()["checkpointId"] is None
        assert opened.json()["actions"] == ["CONTINUE", "START_OVER", "GO_BACK"]
        assert {c["checkpointId"] for c in body["checkpoints"]} == {"cove-landing", "cove-lookout"}
        assert body["session"]["checkpointId"] is None
    else:
        assert_main_body(opened.json())
        assert "checkpoints" not in body
        assert_main_body(body["session"])
    assert body["spawn"]["checkpointId"] == "cove-landing"  # the entry, in both modes

    # The signpost validates the bridge adventure, then the entry gate starts it.
    check = post(
        client,
        f"{base(child)}regions/{REGION}/launch-points/{LAUNCH}/start/",
        {"validateOnly": True},
    )
    assert check.status_code == 200 and check.json()["entry"]["state"] == "NEW"
    session_id, _ = start_attempt(client, child)
    assert entry(client, child)["openSession"]["id"] == session_id
    # A new attempt starts at its entry in both modes (no saved checkpoint yet).
    assert scene(client, child, BAY, decision="start")["checkpointId"] is None


# --- 2. continue an unfinished adventure -------------------------------------------------------


def test_continue_an_unfinished_adventure_resumes_its_step_and_checkpoint(a, mode):
    client, child = a
    session_id, step_id = start_attempt(client, child)
    next_step = answer(client, child, session_id, step_id, ADVENTURE)["nextStepId"]
    saved = act(client, child, "checkpoint", sessionId=session_id, attempt=1, checkpointId=BAY_SPOT)
    assert saved.status_code == 200, saved.content

    resumed = act(client, child, "continue", sessionId=session_id)
    assert resumed.status_code == 200
    assert resumed.json()["session"]["session"]["id"] == session_id
    assert resumed.json()["session"]["session"]["currentStepId"] == next_step

    where = scene(client, child, BAY, decision="continue", adventure=ADVENTURE)
    if mode == "M1":  # G1 on the server: the attempt's checkpoint wins
        assert (where["source"], where["origin"], where["checkpointId"]) == (
            wse.ENGINE,
            wse.ATTEMPT,
            BAY_SPOT,
        )
    else:  # as on main: the island's saved place, whatever the decision
        assert where["source"] == wse.FALLBACK
        assert where["checkpointId"] == island_checkpoint(child)


# --- 3. Start Over: progress kept; refused when mayStartNew is false (G19) ----------------------


def test_adventure_start_over_keeps_progress_and_the_old_attempt(a, mode):
    client, child = a
    session_id, step_id = start_attempt(client, child)
    answer(client, child, session_id, step_id, ADVENTURE)
    before = permanent(child)

    response = act(client, child, "start-over", sessionId=session_id)
    assert response.status_code == 201, response.content
    new_id = response.json()["session"]["session"]["id"]
    assert new_id != session_id
    old = AdventureSession.objects.get(pk=session_id)
    assert (old.status, old.ended_reason) == (SessionStatus.ABANDONED, EndedReason.START_OVER)
    assert permanent(child) == before
    assert scene(client, child, BAY, decision="start-over", adventure=ADVENTURE)[
        "checkpointId"
    ] == (None if mode == "M1" else island_checkpoint(child))


def test_region_start_over_keeps_progress_and_reopens_at_the_entry(a, mode):
    client, child = a
    session_id = visit(client, child).json()["sessionId"]
    saved = visit_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    before = permanent(child)
    response = visit_action(
        client, child, session_id, "start-over", {"requestId": str(uuid.uuid4())}
    )
    if mode == "M1":
        assert saved.status_code == 200 and response.status_code == 201, response.content
        fresh = response.json()["session"]
        assert fresh["sessionId"] != session_id and fresh["checkpointId"] is None
        old = AdventureSession.objects.get(pk=session_id)
        assert (old.status, old.ended_reason, old.checkpoint_id) == (
            SessionStatus.ABANDONED,
            EndedReason.START_OVER,
            LOOKOUT,  # kept, never erased
        )
    else:  # as on main: neither action exists, nothing changes
        assert saved.status_code == 400 and response.status_code == 400  # as on main
        assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ACTIVE
    assert permanent(child) == before


def test_g19_no_start_over_and_a_refusal_changes_nothing_when_nothing_new_may_open(a, mode):
    client, child = a
    session_id, step_id = start_attempt(client, child)
    answer(client, child, session_id, step_id, ADVENTURE)
    visit_id = visit(client, child).json()["sessionId"]
    lock_the_bay()
    before = (
        permanent(child),
        sorted(AdventureSession.objects.filter(child=child).values_list("pk", "status")),
    )

    state = entry(client, child)
    assert state["mayStartNew"] is False and "START_OVER" not in state["actions"]
    refused = act(client, child, "start-over", sessionId=session_id)
    assert refused.status_code == 409 and code(refused) == "start_over_not_allowed"

    resumed = visit(client, child)  # resuming an open visit is never taken away
    assert resumed.status_code == 200 and resumed.json()["sessionId"] == visit_id
    region_refused = visit_action(
        client, child, visit_id, "start-over", {"requestId": str(uuid.uuid4())}
    )
    if mode == "M1":
        assert resumed.json()["actions"] == ["CONTINUE", "GO_BACK"]
        assert region_refused.status_code == 409
        assert code(region_refused) == "start_over_not_allowed"
    else:
        assert_main_body(resumed.json())
        assert region_refused.status_code == 400  # as on main
    assert (
        permanent(child),
        sorted(AdventureSession.objects.filter(child=child).values_list("pk", "status")),
    ) == before
    # Continue still works.
    assert act(client, child, "continue", sessionId=session_id).status_code == 200


# --- 4. replay a completed adventure -----------------------------------------------------------


def test_replay_a_completed_adventure_pays_nothing_twice(a, mode):
    client, child = a
    first, step_id = start_attempt(client, child)
    play_to_end(client, child, first, step_id)
    state = entry(client, child)
    assert state["state"] == "COMPLETED" and "PLAY_AGAIN" in state["actions"]
    done = permanent(child)
    assert BRIDGE in {key for key, _ in done["world"]}

    again = act(client, child, "play-again")
    assert again.status_code == 201, again.content
    second = again.json()["session"]["session"]
    play_to_end(client, child, second["id"], second["currentStepId"])

    after = permanent(child)
    assert after["world"] == done["world"]  # BRIDGE_REPAIRED recorded once, kept
    assert after["ledger"] == done["ledger"] and after["rules"] == done["rules"]
    assert after["items"] == done["items"]
    first_row = AdventureSession.objects.get(pk=first)
    assert first_row.status == SessionStatus.COMPLETED  # the first completion is kept


# --- 5. checkpoint restore on leave and return -------------------------------------------------


def test_checkpoint_restore_on_leave_and_return(a, mode):
    client, child = a
    island_before = island_checkpoint(child)
    session_id = visit(client, child).json()["sessionId"]
    saved = visit_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    left = visit_action(client, child, session_id, "pause")  # the child leaves the cove
    assert left.status_code == 200, left.content

    returned = visit(client, child)  # and comes back
    assert returned.status_code == 200 and returned.json()["sessionId"] == session_id
    where = scene(client, child, REGION, decision="continue")
    if mode == "M1":
        assert saved.status_code == 200
        assert returned.json()["checkpointId"] == LOOKOUT
        assert bootstrap(client, child)["session"]["checkpointId"] == LOOKOUT
        assert (where["source"], where["checkpointId"]) == (wse.ENGINE, LOOKOUT)
    else:
        assert saved.status_code == 400  # as on main
        assert_main_body(returned.json())
        assert where["source"] == wse.FALLBACK and where["checkpointId"] == island_before
    assert island_checkpoint(child) == island_before  # the island's place is never moved


def test_only_an_authored_checkpoint_of_the_cove_is_saved(a, mode):
    client, child = a
    session_id = visit(client, child).json()["sessionId"]
    for bad in (f"{BAY}:cove-lookout", f"{REGION}:nowhere"):
        refused = visit_action(client, child, session_id, "checkpoint", {"checkpointId": bad})
        if mode == "M1":
            assert refused.status_code == 409 and code(refused) == "unknown_checkpoint"
        else:
            assert refused.status_code == 400  # as on main: no such action
    assert AdventureSession.objects.get(pk=session_id).checkpoint_id in ("", None)


# --- 6. permanent world changes persist --------------------------------------------------------


def test_world_changes_persist_through_start_over_replay_and_a_new_visit(a, mode):
    client, child = a
    first, step_id = start_attempt(client, child)
    play_to_end(client, child, first, step_id)
    visit_id = visit(client, child).json()["sessionId"]
    world = permanent(child)["world"]
    assert BRIDGE in {key for key, _ in world}

    act(client, child, "play-again")
    visit_action(client, child, visit_id, "start-over", {"requestId": str(uuid.uuid4())})
    visit(client, child)

    assert permanent(child)["world"] == world
    keys = {change["changeKey"] for change in bootstrap(client, child)["worldChanges"]}
    assert BRIDGE in keys  # the cove still shows the repaired bridge
    if mode == "M1":
        assert BRIDGE in wse.world_state(child)["changeKeys"]


# --- 7. navigation transitions -----------------------------------------------------------------


def test_navigation_cove_to_bay_adventure_and_back(a, mode):
    client, child = a
    destinations = client.get(f"{base(child)}destinations/")
    assert destinations.status_code == 200
    data = destinations.json()
    area = next(row for row in data["areas"] if row["regionId"] == REGION)
    assert area == {"regionId": REGION, "place": BAY, "open": True}
    assert next(row for row in data["places"] if row["slug"] == BAY)["open"] is True
    if mode == "M1":  # the port's unlocks agree with the one navigation rule
        unlocks = wse.world_state(child)["unlocks"]
        assert REGION in unlocks["regions"] and BAY in unlocks["places"]

    visit_id = visit(client, child).json()["sessionId"]
    visit_action(client, child, visit_id, "checkpoint", {"checkpointId": LOOKOUT})
    # Through the signpost into the Bay's adventure...
    launched = post(client, f"{base(child)}regions/{REGION}/launch-points/{LAUNCH}/start/")
    assert launched.status_code == 201, launched.content
    assert launched.json()["placeSlug"] == BAY
    # ...and back to the cove: the same visit, where the child was.
    back = visit(client, child)
    assert back.json()["sessionId"] == visit_id
    if mode == "M1":
        assert back.json()["checkpointId"] == LOOKOUT
    else:
        assert_main_body(back.json())


def test_a_locked_cove_is_neither_listed_nor_opened_for_a_new_visit(a, mode):
    client, child = a
    lock_the_bay()
    opened = post(client, f"{base(child)}regions/{REGION}/session/")
    assert opened.status_code == 409 and code(opened) == "content_unavailable"
    areas = client.get(f"{base(child)}destinations/").json()["areas"]
    assert not [row for row in areas if row["regionId"] == REGION]  # not listed
    assert not AdventureSession.objects.filter(child=child, kind=SessionKind.REGION).exists()
    if mode == "M1":
        assert REGION not in wse.world_state(child)["unlocks"]["regions"]


# --- 8. progress across sessions and clients (through the server) ------------------------------


def test_progress_follows_the_child_to_another_device(cove, api, mode):
    child = cove.families.a1
    tablet, phone = api(cove.families.a), api(cove.families.a)
    session_id, step_id = start_attempt(tablet, child)
    next_step = answer(tablet, child, session_id, step_id, ADVENTURE)["nextStepId"]
    act(tablet, child, "checkpoint", sessionId=session_id, attempt=1, checkpointId=BAY_SPOT)
    visit_id = visit(tablet, child).json()["sessionId"]
    visit_action(tablet, child, visit_id, "checkpoint", {"checkpointId": LOOKOUT})

    # The other device knows nothing locally: everything comes from the server.
    there = entry(phone, child)["openSession"]
    assert there["id"] == session_id and there["currentStepId"] == next_step
    same_visit = visit(phone, child)
    assert same_visit.json()["sessionId"] == visit_id
    if mode == "M1":
        assert same_visit.json()["checkpointId"] == LOOKOUT
        assert (
            scene(phone, child, BAY, decision="continue", adventure=ADVENTURE)["checkpointId"]
            == BAY_SPOT
        )
    else:
        assert_main_body(same_visit.json())

    # Another family's device sees none of it.
    stranger = api(cove.families.b)
    assert stranger.get(f"{base(child)}adventures/{ADVENTURE}/entry/").status_code == 404
    assert stranger.get(f"{base(child)}scenes/{REGION}/checkpoint/").status_code == 404
    assert post(stranger, f"{base(child)}regions/{REGION}/session/").status_code == 404
