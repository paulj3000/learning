"""World State and Checkpoint Engine (LAI-10, ADR-087, contract wse.v0), through HTTP and the port.

Content: the real export plus the Treasure Cove seed (`treasure`); the families' children are
Pathfinders. Covers:

- production independence: with `LAI_WSE_ENABLED` off, every route this change touches answers
  exactly as on `main` (nge.v0 section 6);
- G2: a region session saves an authored checkpoint through the play orchestrator and resumes at
  it; it never moves the island's place checkpoint;
- region Start Over (N7, N8): ends the visit, keeps it, opens a new one at the entry, idempotent,
  refused with nothing changed when a new visit may not open (G19 = NO), and never erases
  permanent progress;
- G1 through the read route: Continue resumes at the attempt's checkpoint;
- the read port: read only, protected keys, and the regression scenarios of directive 6 (the
  Welcome Harbor bridge, BR19/BR20, and Firepeak progression, NV4);
- tenant isolation: another family is 404 everywhere, a sibling cannot reach the child's visit.
"""

import json
import uuid

import pytest
from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext

from apps.catalog.models import Adventure, Location
from apps.core.content_status import ContentStatus
from apps.education.models import SkillEvidence
from apps.game_sessions import wse
from apps.game_sessions.models import AdventureSession, EndedReason, SessionKind, SessionStatus
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange, WorldState
from apps.progression.services import record_world_change
from apps.progression.tests.adventure_play import _steps, answer
from apps.quests.models import QuestProgress
from apps.regions.models import SpawnPoint, WorldRegion
from apps.scoring.models import AwardLedgerEntry

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"
LANDING = f"{REGION}:cove-landing"
LOOKOUT = f"{REGION}:cove-lookout"
BRIDGE_ADVENTURE = "repair-the-moonlight-bridge"
HEART = "firepeak-heart"
VOLCANO_DONE = "FIREPEAK_VOLCANO_AWAKENED"
LOCK_KEY = "WSE_TEST_LOCK"

on = override_settings(LAI_WSE_ENABLED=True)
off = override_settings(LAI_WSE_ENABLED=False)


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def visit(client, child):
    return post(client, f"{base(child)}regions/{REGION}/session/")


def session_action(client, child, session_id, action, body=None):
    return post(client, f"{base(child)}sessions/{session_id}/{action}/", body)


def scene_checkpoint(client, child, scene=REGION, **query):
    return client.get(f"{base(child)}scenes/{scene}/checkpoint/", query)


def permanent(child) -> dict:
    """Every per-child record a Start Over must never reset (ADR-085, directive 6)."""
    return {
        "world": sorted(WorldChange.objects.filter(child=child).values_list("change_key", "pk")),
        "rules": sorted(GrantedRule.objects.filter(child=child).values_list("rule_id", flat=True)),
        "items": InventoryItem.objects.filter(child=child).count(),
        "ledger": AwardLedgerEntry.objects.filter(child=child).count(),
        "evidence": SkillEvidence.objects.filter(child=child).count(),
        "quests": sorted(
            QuestProgress.objects.filter(child=child).values_list("quest_id", "status")
        ),
    }


def sessions(child) -> list:
    return sorted(
        AdventureSession.objects.filter(child=child).values_list(
            "pk", "status", "ended_reason", "checkpoint_id", "lifecycle_request_id"
        )
    )


@pytest.fixture
def cove(treasure):
    """Treasure Cove with a second authored checkpoint, so a resume is not just the entry."""
    SpawnPoint.objects.get_or_create(
        region=treasure.region,
        checkpoint_id="cove-lookout",
        defaults={"label": "the lookout", "x": 4.0, "z": 2.0, "yaw": 0.0},
    )
    return treasure


@pytest.fixture
def a(cove, api):
    return api(cove.families.a), cove.families.a1


def opened(client, child) -> str:
    response = visit(client, child)
    assert response.status_code in (200, 201), response.content
    return response.json()["sessionId"]


# --- production independence (flag off) ------------------------------------------------------


@off
def test_flag_off_the_region_session_body_is_unchanged(a):
    client, child = a
    body = visit(client, child).json()
    assert set(body) == {
        "sessionId",
        "kind",
        "regionId",
        "templateSlug",
        "locationSlug",
        "status",
        "startedAt",
        "lastActivityAt",
        "completedAt",
    }


@off
@pytest.mark.parametrize(
    ("action", "body"),
    [("checkpoint", {"checkpointId": LOOKOUT}), ("start-over", {"requestId": str(uuid.uuid4())})],
)
def test_flag_off_the_wse_actions_answer_as_before_and_change_nothing(a, action, body):
    client, child = a
    session_id = opened(client, child)
    before = sessions(child)
    # On main these paths reach the lifecycle action route: a body is refused (400) and an empty
    # one is an unknown action (409 invalid_transition).
    assert session_action(client, child, session_id, action, body).status_code == 400
    refused = session_action(client, child, session_id, action)
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "invalid_transition"
    assert sessions(child) == before


@off
def test_flag_off_the_scene_checkpoint_is_the_fallback_saved_place(a):
    client, child = a
    WorldState.objects.create(
        child=child, last_checkpoint_id="welcome-harbor:dock", updated_at="2026-12-16T00:00:00Z"
    )
    body = scene_checkpoint(client, child, "welcome-harbor", decision="start-over").json()
    assert body == {
        "contract": "wse.v0",
        "source": "FALLBACK",
        "schemaVersion": 1,
        "scene": "welcome-harbor",
        "checkpointId": "welcome-harbor:dock",
        "origin": "PLACE",
    }


# --- G2: a region session saves and resumes at a checkpoint ----------------------------------


@on
def test_a_region_visit_saves_an_authored_checkpoint_and_resumes_at_it(a):
    client, child = a
    session_id = opened(client, child)
    assert visit(client, child).json()["checkpointId"] is None
    saved = session_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    assert saved.status_code == 200 and saved.json()["checkpointId"] == LOOKOUT
    # Leave and return: the visit resumes, with its checkpoint (directive 12 step 10).
    resumed = visit(client, child)
    assert resumed.status_code == 200
    assert resumed.json()["sessionId"] == session_id
    assert resumed.json()["checkpointId"] == LOOKOUT
    assert scene_checkpoint(client, child).json()["checkpointId"] == LOOKOUT
    assert wse.world_state(child)["placeCheckpoints"][REGION] == LOOKOUT
    # A repeat is a no-op, so a retried save is safe.
    again = session_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    assert again.status_code == 200


@on
def test_a_region_checkpoint_never_moves_the_island_place_checkpoint(a):
    client, child = a
    WorldState.objects.create(
        child=child, last_checkpoint_id="welcome-harbor:dock", updated_at="2026-12-16T00:00:00Z"
    )
    session_id = opened(client, child)
    session_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    assert WorldState.objects.get(child=child).last_checkpoint_id == "welcome-harbor:dock"
    assert wse.world_state(child)["placeCheckpoints"] == {
        REGION: LOOKOUT,
        "welcome-harbor": "welcome-harbor:dock",
    }


@on
@pytest.mark.parametrize(
    "checkpoint",
    ["welcome-harbor:dock", f"{REGION}:no-such-spot", "firepeak-volcano:cove-landing"],
)
def test_only_an_authored_checkpoint_of_that_region_is_saved(a, checkpoint):
    client, child = a
    session_id = opened(client, child)
    refused = session_action(client, child, session_id, "checkpoint", {"checkpointId": checkpoint})
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "unknown_checkpoint"
    assert AdventureSession.objects.get(pk=session_id).checkpoint_id == ""


@on
@pytest.mark.parametrize("body", [{}, {"checkpointId": "1 2"}, {"x": 1, "z": 2}])
def test_a_checkpoint_is_an_id_never_coordinates(a, body):
    client, child = a
    session_id = opened(client, child)
    assert session_action(client, child, session_id, "checkpoint", body).status_code == 400


@on
def test_a_closed_visit_takes_no_checkpoint(a):
    client, child = a
    session_id = opened(client, child)
    assert session_action(client, child, session_id, "complete").status_code == 200
    refused = session_action(client, child, session_id, "checkpoint", {"checkpointId": LANDING})
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "session_not_open"


# --- region Start Over (N7, N8, G19) ---------------------------------------------------------


@on
def test_region_start_over_keeps_the_visit_and_opens_a_new_one_at_the_entry(a):
    client, child = a
    session_id = opened(client, child)
    session_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    record_world_change(child, location_slug=REGION, change_type="UNLOCK", change_key="WSE_KEPT")
    before = permanent(child)
    request_id = str(uuid.uuid4())

    fresh = session_action(client, child, session_id, "start-over", {"requestId": request_id})

    assert fresh.status_code == 201, fresh.content
    body = fresh.json()
    assert body["created"] is True and body["abandonedSessionId"] == session_id
    assert body["session"]["sessionId"] != session_id
    assert body["session"]["checkpointId"] is None  # the entry
    old = AdventureSession.objects.get(pk=session_id)
    assert old.status == SessionStatus.ABANDONED and old.ended_reason == EndedReason.START_OVER
    assert old.checkpoint_id == LOOKOUT  # kept, never deleted
    assert permanent(child) == before
    assert scene_checkpoint(client, child).json()["origin"] == "ENTRY"
    # The same request again is answered with the visit it opened; nothing new opens.
    replay = session_action(client, child, session_id, "start-over", {"requestId": request_id})
    assert replay.status_code == 200 and replay.json()["replayed"] is True
    assert replay.json()["session"]["sessionId"] == body["session"]["sessionId"]
    assert AdventureSession.objects.filter(child=child, kind=SessionKind.REGION).count() == 2


@on
def test_region_start_over_needs_the_visit_the_child_confirmed(a):
    client, child = a
    first = opened(client, child)
    session_action(client, child, first, "start-over", {"requestId": str(uuid.uuid4())})
    before = sessions(child)
    stale = session_action(client, child, first, "start-over", {"requestId": str(uuid.uuid4())})
    assert stale.status_code == 409 and stale.json()["error"]["code"] in (
        "stale_session",
        "session_not_open",
    )
    assert sessions(child) == before


@on
def test_g19_region_start_over_is_refused_when_no_new_visit_may_open(a):
    client, child = a
    session_id = opened(client, child)
    session_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    # Lock the cove's Place behind a world change the child does not have.
    location = Location.objects.get(slug=WorldRegion.objects.get(region_id=REGION).location.slug)
    location.source = {**(location.source or {}), "unlockRequirement": {"changeKey": LOCK_KEY}}
    location.save(update_fields=["source"])
    before = (sessions(child), permanent(child))

    refused = session_action(
        client, child, session_id, "start-over", {"requestId": str(uuid.uuid4())}
    )

    assert (
        refused.status_code == 409 and refused.json()["error"]["code"] == "start_over_not_allowed"
    )
    assert (sessions(child), permanent(child)) == before
    # The saved visit is never taken away: it still resumes, at its checkpoint.
    resumed = visit(client, child)
    assert resumed.status_code == 200 and resumed.json()["checkpointId"] == LOOKOUT


@on
def test_start_over_is_only_for_a_region_visit(a):
    client, child = a
    adventure = Adventure.objects.get(slug=BRIDGE_ADVENTURE)
    started = post(
        client,
        f"{base(child)}adventures/{adventure.slug}/entry/start/",
        {"requestId": str(uuid.uuid4())},
    )
    attempt_id = started.json()["session"]["session"]["id"]
    refused = session_action(
        client, child, attempt_id, "start-over", {"requestId": str(uuid.uuid4())}
    )
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "invalid_transition"
    assert AdventureSession.objects.get(pk=attempt_id).status == SessionStatus.ACTIVE


# --- G1 through the read route ---------------------------------------------------------------


@pytest.mark.parametrize(("enabled", "origin"), [(True, "ATTEMPT"), (False, "PLACE")])
def test_continue_resumes_at_the_attempts_checkpoint_only_with_the_engine(a, enabled, origin):
    client, child = a
    WorldState.objects.create(
        child=child, last_checkpoint_id="welcome-harbor:dock", updated_at="2026-12-16T00:00:00Z"
    )
    entry = f"{base(child)}adventures/{BRIDGE_ADVENTURE}/entry/"
    started = post(client, f"{entry}start/", {"requestId": str(uuid.uuid4())})
    attempt_id = started.json()["session"]["session"]["id"]
    saved = post(
        client,
        f"{entry}checkpoint/",
        {"sessionId": attempt_id, "attempt": 1, "checkpointId": "welcome-harbor:lookout"},
    )
    assert saved.status_code == 200
    with override_settings(LAI_WSE_ENABLED=enabled):
        body = scene_checkpoint(
            client, child, "welcome-harbor", decision="continue", adventure=BRIDGE_ADVENTURE
        ).json()
    assert body["origin"] == origin
    assert body["source"] == ("ENGINE" if enabled else "FALLBACK")


@on
@pytest.mark.parametrize(
    ("scene", "query", "status"),
    [
        ("Welcome_Harbor", {}, 404),
        ("welcome-harbor", {"decision": "restart"}, 400),
        ("welcome-harbor", {"adventure": "no-such-adventure"}, 404),
        ("welcome-harbor", {"adventure": "three-planks-for-the-bridge"}, 404),  # another band
        ("welcome-harbor", {"unknown": "1"}, 400),
    ],
)
def test_the_scene_route_refuses_bad_input(a, scene, query, status):
    client, child = a
    assert scene_checkpoint(client, child, scene, **query).status_code == status


# --- the read port ---------------------------------------------------------------------------


@on
def test_the_port_never_writes(a):
    client, child = a
    session_id = opened(client, child)
    session_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    adventure = Adventure.objects.get(slug=BRIDGE_ADVENTURE)
    with CaptureQueriesContext(connection) as queries:
        wse.world_state(child)
        wse.adventure_state(child, adventure)
        wse.checkpoint_for(child, REGION, decision="continue", adventure=adventure)
    writes = [
        q["sql"]
        for q in queries.captured_queries
        if q["sql"].lstrip().upper().startswith(("INSERT", "UPDATE", "DELETE"))
    ]
    assert writes == []


@on
def test_the_port_carries_no_child_data(a):
    _, child = a
    text = json.dumps(
        [
            wse.world_state(child),
            wse.adventure_state(child, Adventure.objects.get(slug=BRIDGE_ADVENTURE)),
            wse.checkpoint_for(child, REGION),
        ]
    )
    assert child.nickname not in text and str(child.pk) not in text


def test_a_protected_key_at_the_wrong_place_is_not_world_state(a):
    _, child = a
    record_world_change(
        child, location_slug="welcome-harbor", change_type="CREATE", change_key="BRIDGE_REPAIRED"
    )
    assert "BRIDGE_REPAIRED" not in wse.world_state(child)["changeKeys"]


def test_regression_the_harbour_bridge_stays_repaired_across_restarts(a):
    """BR19/BR20: once repaired, the bridge is world state, and Play Again never undoes it."""
    client, child = a
    entry = f"{base(child)}adventures/{BRIDGE_ADVENTURE}/entry/"
    started = post(client, f"{entry}start/", {"requestId": str(uuid.uuid4())}).json()
    session_id = started["session"]["session"]["id"]
    step_id = started["session"]["session"]["currentStepId"]
    steps = _steps(BRIDGE_ADVENTURE)
    while step_id and steps[step_id]["presentation"]["kind"] != "complete":
        step_id = answer(client, child, session_id, step_id, BRIDGE_ADVENTURE).get("nextStepId")
    assert "BRIDGE_REPAIRED" in wse.world_state(child)["changeKeys"]
    state = wse.adventure_state(child, Adventure.objects.get(slug=BRIDGE_ADVENTURE))
    assert state["state"] == "COMPLETED" and "PLAY_AGAIN" in state["actions"]
    with on:
        again = post(client, f"{entry}play-again/", {"requestId": str(uuid.uuid4())})
        assert again.status_code == 201
        assert "BRIDGE_REPAIRED" in wse.world_state(child)["changeKeys"]
        assert (
            wse.checkpoint_for(child, "pirate-builder-bay", decision="play-again")["origin"]
            == "ENTRY"
        )


@pytest.fixture
def heart(cove):
    WorldRegion.objects.get_or_create(
        region_id=HEART,
        defaults={
            "location": Location.objects.get(slug=HEART),
            "title": "Heart of Firepeak",
            "status": ContentStatus.PUBLISHED,
            "age_bands": ["PATHFINDER", "EXPLORER"],
        },
    )
    return cove


def test_regression_firepeak_heart_opens_only_after_the_volcano(heart):
    """NV4: the Heart of Firepeak is open only once FIREPEAK_VOLCANO_AWAKENED exists."""
    child = heart.families.a1
    assert HEART not in wse.world_state(child)["unlocks"]["regions"]
    record_world_change(
        child, location_slug="firepeak-volcano", change_type="CREATE", change_key=VOLCANO_DONE
    )
    view = wse.world_state(child)
    assert VOLCANO_DONE in view["changeKeys"]
    assert HEART in view["unlocks"]["regions"]


# --- tenant isolation ------------------------------------------------------------------------


@on
def test_another_family_reaches_nothing(cove, api):
    owner, stranger = api(cove.families.a), api(cove.families.b)
    child = cove.families.a1
    session_id = opened(owner, child)
    before = sessions(child)
    assert scene_checkpoint(stranger, child).status_code == 404
    for action, body in (
        ("checkpoint", {"checkpointId": LOOKOUT}),
        ("start-over", {"requestId": str(uuid.uuid4())}),
    ):
        assert session_action(stranger, child, session_id, action, body).status_code == 404
    # Naming the other family's child's visit under one's own child is not found either.
    own = cove.families.b1
    for action, body in (
        ("checkpoint", {"checkpointId": LOOKOUT}),
        ("start-over", {"requestId": str(uuid.uuid4())}),
    ):
        assert session_action(stranger, own, session_id, action, body).status_code == 404
    assert sessions(child) == before


@on
def test_a_sibling_cannot_reach_the_childs_visit_or_checkpoint(cove, api):
    client = api(cove.families.a)
    child, sibling = cove.families.a1, cove.families.a2
    session_id = opened(client, child)
    session_action(client, child, session_id, "checkpoint", {"checkpointId": LOOKOUT})
    before = sessions(child)
    for action, body in (
        ("checkpoint", {"checkpointId": LANDING}),
        ("start-over", {"requestId": str(uuid.uuid4())}),
    ):
        assert session_action(client, sibling, session_id, action, body).status_code == 404
    assert scene_checkpoint(client, sibling).json()["origin"] == "ENTRY"
    assert wse.world_state(sibling)["placeCheckpoints"] == {}
    assert sessions(child) == before


def test_g19_the_port_offers_no_start_over_when_a_new_attempt_may_not_open(a):
    """With #537 merged, `adventure_state` reports the entry gate's G19 rule."""
    client, child = a
    entry = f"{base(child)}adventures/{BRIDGE_ADVENTURE}/entry/"
    assert post(client, f"{entry}start/", {"requestId": str(uuid.uuid4())}).status_code == 201
    adventure = Adventure.objects.get(slug=BRIDGE_ADVENTURE)
    assert "START_OVER" in wse.adventure_state(child, adventure)["actions"]
    type(child).objects.filter(pk=child.pk).update(age_band="SPROUT")
    child.refresh_from_db()
    state = wse.adventure_state(child, adventure)
    assert state["mayStartNew"] is False and state["actions"] == ["CONTINUE", "GO_BACK"]


# --- the service writes refuse on their own with the flag off (not only behind the view) -------


@off
def test_flag_off_the_play_orchestrator_refuses_both_wse_writes(cove):
    from apps.game_sessions import play

    child = cove.families.a1
    session, _ = play.start_or_resume_region_session(child, cove.region)
    before = sessions(child)
    with pytest.raises(play.WseDisabled):
        play.save_region_checkpoint(child, session.pk, LOOKOUT)
    with pytest.raises(play.WseDisabled):
        play.start_over_region_session(
            child, cove.region, session_id=session.pk, request_id=uuid.uuid4()
        )
    assert sessions(child) == before


@pytest.mark.parametrize("enabled", [True, False])
def test_one_rule_decides_a_new_visit_and_a_start_over(cove, enabled):
    """`may_start_new_region_session` is `start_or_resume`'s own rule for a NEW visit."""
    from apps.game_sessions import play

    child = cove.families.a1
    assert play.may_start_new_region_session(child, cove.region) is True
    location = cove.region.location
    location.source = {**(location.source or {}), "unlockRequirement": {"changeKey": LOCK_KEY}}
    location.save(update_fields=["source"])
    cove.region.refresh_from_db()
    assert play.may_start_new_region_session(child, cove.region) is False
    with pytest.raises(play.ContentUnavailable), override_settings(LAI_WSE_ENABLED=enabled):
        play.start_or_resume_region_session(child, cove.region)


# --- what the client needs: every authored checkpoint, and the visit's choices ---------------


def region_body(client, child):
    response = client.get(f"{base(child)}regions/{REGION}/")
    assert response.status_code == 200
    return response.json()


@pytest.mark.parametrize("enabled", [True, False])
def test_the_bootstrap_lists_every_authored_checkpoint_only_with_the_engine(a, enabled):
    client, child = a
    opened(client, child)
    with override_settings(LAI_WSE_ENABLED=enabled):
        body = region_body(client, child)
    if enabled:
        assert {c["checkpointId"] for c in body["checkpoints"]} == {"cove-landing", "cove-lookout"}
        assert body["session"]["actions"] == ["CONTINUE", "START_OVER", "GO_BACK"]
        assert body["session"]["checkpointId"] is None
    else:
        assert "checkpoints" not in body
        assert "actions" not in body["session"] and "checkpointId" not in body["session"]


@on
def test_g19_a_visit_offers_no_start_over_when_a_new_visit_may_not_open(a):
    client, child = a
    opened(client, child)
    location = WorldRegion.objects.get(region_id=REGION).location
    location.source = {**(location.source or {}), "unlockRequirement": {"changeKey": LOCK_KEY}}
    location.save(update_fields=["source"])
    resumed = visit(client, child)
    assert resumed.status_code == 200
    assert resumed.json()["actions"] == ["CONTINUE", "GO_BACK"]


# --- region_state (wse.v0 §5.2 minor, LAI-14 approved): chests open or locked, read only -------

ALL_CHESTS = [
    "cove-chest",
    "cove-grove-chest",
    "cove-beach-chest",
    "cove-ruins-pedestal",
    "cove-final-chest",
    "cove-lookout-spyglass",
    "cove-leap-riddle",
    "cove-leap-chest",
]
FIRST_CHEST_KEY = "TREASURE_RUSH_COVE_CHEST_OPENED"


def chests_of(child, region_id=REGION) -> dict:
    return {c["entityId"]: c for c in wse.region_state(child, region_id)["chests"]}


@on
def test_region_state_lists_the_coves_chests_in_authored_order(cove):
    view = wse.region_state(cove.families.a1, REGION)
    assert (view["contract"], view["source"], view["schemaVersion"], view["regionId"]) == (
        "wse.v0",
        wse.ENGINE,
        1,
        REGION,
    )
    assert [c["entityId"] for c in view["chests"]] == ALL_CHESTS
    assert all(set(c) == {"entityId", "open", "lockReason"} for c in view["chests"])


@on
def test_region_state_follows_progress_and_agrees_with_the_bootstrap(a):
    """One rule: the port and the region route the client reads give the same answer."""
    client, child = a
    record_world_change(
        child, location_slug="pirate-builder-bay", change_type="CREATE", change_key=FIRST_CHEST_KEY
    )
    mine = chests_of(child)
    assert mine["cove-chest"] == {"entityId": "cove-chest", "open": True, "lockReason": None}
    assert mine["cove-grove-chest"]["lockReason"] is None  # unlocked by the first chest
    assert mine["cove-beach-chest"]["lockReason"] == "PROGRESS"
    body = client.get(f"{base(child)}regions/{REGION}/").json()
    for chest in body["chests"]:
        if chest["presentation"] == "REPLAY":
            continue  # the bootstrap draws a played replay; the port says it can be played again
        assert (mine[chest["entityId"]]["open"], mine[chest["entityId"]]["lockReason"]) == (
            chest["isOpen"],
            chest["lockReason"],
        )


@on
def test_region_state_a_replay_activity_is_never_open(cove):
    child = cove.families.a1
    record_world_change(
        child,
        location_slug="pirate-builder-bay",
        change_type="CREATE",
        change_key="TREASURE_COVE_LOOKOUT_REPLAY",
    )
    assert chests_of(child)["cove-lookout-spyglass"]["open"] is False


def test_region_state_flag_off_is_the_same_values_labelled_fallback(cove):
    child = cove.families.a1
    record_world_change(
        child, location_slug="pirate-builder-bay", change_type="CREATE", change_key=FIRST_CHEST_KEY
    )
    with override_settings(LAI_WSE_ENABLED=True):
        engine = wse.region_state(child, REGION)
    with override_settings(LAI_WSE_ENABLED=False):
        fallback = wse.region_state(child, REGION)
    assert (engine["source"], fallback["source"]) == (wse.ENGINE, wse.FALLBACK)
    assert fallback["chests"] == engine["chests"] and fallback["chests"]


@on
@pytest.mark.parametrize("why", ["unknown", "unpublished", "another band", "locked place"])
def test_region_state_a_region_the_child_cannot_see_is_an_empty_list(cove, why):
    child = cove.families.a1
    region_id = REGION
    if why == "unknown":
        region_id = "no-such-region"
    elif why == "unpublished":
        WorldRegion.objects.filter(region_id=REGION).update(status=ContentStatus.DRAFT)
    elif why == "another band":
        WorldRegion.objects.filter(region_id=REGION).update(age_bands=["EXPLORER"])
    else:
        location = Location.objects.get(slug="pirate-builder-bay")
        location.source = {**(location.source or {}), "unlockRequirement": {"changeKey": LOCK_KEY}}
        location.save(update_fields=["source"])
    view = wse.region_state(child, region_id)
    assert view["chests"] == [] and view["regionId"] == region_id  # never an error


@on
def test_region_state_an_open_visit_keeps_a_locked_place_readable(a):
    """As the region route: a child already in the cove still sees it after the map closes."""
    client, child = a
    opened(client, child)
    location = Location.objects.get(slug="pirate-builder-bay")
    location.source = {**(location.source or {}), "unlockRequirement": {"changeKey": LOCK_KEY}}
    location.save(update_fields=["source"])
    assert list(chests_of(child)) == ALL_CHESTS


@on
def test_region_state_another_familys_child_gets_nothing_of_this_child(cove):
    mine, theirs, sibling = cove.families.a1, cove.families.b1, cove.families.a2
    record_world_change(
        mine, location_slug="pirate-builder-bay", change_type="CREATE", change_key=FIRST_CHEST_KEY
    )
    assert chests_of(mine)["cove-chest"]["open"] is True
    for other in (theirs, sibling):
        assert chests_of(other)["cove-chest"]["open"] is False
        assert chests_of(other)["cove-grove-chest"]["lockReason"] == "PROGRESS"


@on
def test_region_state_is_read_only_and_carries_no_child_data(cove):
    child = cove.families.a1
    with CaptureQueriesContext(connection) as queries:
        view = wse.region_state(child, REGION)
    writes = [
        q["sql"]
        for q in queries.captured_queries
        if q["sql"].lstrip().upper().startswith(("INSERT", "UPDATE", "DELETE"))
    ]
    assert writes == []
    text = json.dumps(view)
    assert str(child.pk) not in text and child.nickname not in text
    assert "answer" not in text.lower() and "challenge" not in text.lower()


# --- region_state puzzles (#532 c436b6e5): Pip's published stage puzzles, ids and booleans only --


def publish_cove_puzzles() -> None:
    from apps.regions.models import AreaPuzzle

    AreaPuzzle.objects.filter(region__region_id=REGION).update(status=ContentStatus.PUBLISHED)


@on
def test_region_state_lists_only_published_puzzles(cove):
    child = cove.families.a1
    assert wse.region_state(child, REGION)["puzzles"] == []  # the seed authors them as drafts
    publish_cove_puzzles()
    puzzles = wse.region_state(child, REGION)["puzzles"]
    assert [p["puzzleId"] for p in puzzles][:3] == [
        "cove-map-piece-1",
        "cove-map-piece-2",
        "cove-map-piece-3",
    ]
    assert all(set(p) == {"puzzleId", "solved", "locked"} for p in puzzles)


@on
def test_region_state_puzzles_follow_progress_and_agree_with_the_bootstrap(a):
    client, child = a
    publish_cove_puzzles()
    for n in (1, 2, 3):
        record_world_change(
            child,
            location_slug="pirate-builder-bay",
            change_type="CREATE",
            change_key=f"TREASURE_COVE_MAP_PIECE_{n}",
        )
    mine = {p["puzzleId"]: p for p in wse.region_state(child, REGION)["puzzles"]}
    assert mine["cove-map-piece-1"] == {
        "puzzleId": "cove-map-piece-1",
        "solved": True,
        "locked": False,
    }
    assert (
        mine["cove-treasure-map"]["locked"] is False and mine["cove-supply-dock"]["locked"] is True
    )
    body = client.get(f"{base(child)}regions/{REGION}/").json()
    assert body["puzzles"]
    for puzzle in body["puzzles"]:
        assert (mine[puzzle["puzzleId"]]["solved"], mine[puzzle["puzzleId"]]["locked"]) == (
            puzzle["solved"],
            puzzle["locked"],
        )


def test_region_state_puzzles_flag_off_are_the_same_values(cove):
    child = cove.families.a1
    publish_cove_puzzles()
    with override_settings(LAI_WSE_ENABLED=True):
        engine = wse.region_state(child, REGION)
    with override_settings(LAI_WSE_ENABLED=False):
        fallback = wse.region_state(child, REGION)
    assert fallback["source"] == wse.FALLBACK and fallback["puzzles"] == engine["puzzles"]
    assert fallback["puzzles"]


@on
def test_region_state_an_invisible_region_gives_no_puzzles_either(cove):
    publish_cove_puzzles()
    WorldRegion.objects.filter(region_id=REGION).update(age_bands=["EXPLORER"])
    view = wse.region_state(cove.families.a1, REGION)
    assert view["chests"] == [] and view["puzzles"] == []


@on
def test_region_state_never_carries_a_puzzles_answer_or_parameters(cove):
    """Only ids and booleans: nothing from a puzzle's body beyond its id reaches the view."""
    from apps.game_sessions.play import puzzle_body
    from apps.regions.models import AreaPuzzle

    publish_cove_puzzles()
    view = wse.region_state(cove.families.a1, REGION)
    text = json.dumps(view)
    for puzzle in AreaPuzzle.objects.filter(region__region_id=REGION):
        body = puzzle_body(None, puzzle)
        for field in ("ageBands", "worldChangeKey", "requiresChangeKeys", "rewardRuleId", "title"):
            assert f'"{field}"' not in text
        for params in (body.get("ageBands") or {}).values():
            for key in ("answer", "correct", "solution", "skill", "choices", "target"):
                if key in params:
                    assert json.dumps(params[key]) not in text or params[key] in (True, False)
        if body.get("title"):
            assert body["title"] not in text
    assert set(view) == {"contract", "source", "schemaVersion", "regionId", "chests", "puzzles"}
