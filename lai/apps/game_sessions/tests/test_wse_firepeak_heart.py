"""Firepeak Heart through WSE (LAI-10, plan step 3, manager's R1/R2 design checks answered).

Content: the real export and the existing Firepeak Heart seed (`heart_content`/`_seed_heart`),
same fixture shape as `test_firepeak_heart_play.py`. The Heart has no separate step-adventure
entry layer: a region session IS the puzzle-solving session, so there is no Cove-style
`adventures/<id>/entry/` scenario here. Its own session is its "attempt", so the scene
checkpoint route answers ENGINE for it in M1 even with nothing saved yet (the session's own,
possibly-empty checkpoint) -- G1 staying latent (W-5/W8) is specific to the still-unbuilt
step-adventure `AdventureEntryGrant` scene layer, not to region visits in general. The one
test-only addition is a second authored `SpawnPoint` (`fh-cp-overlook`), so a restored
checkpoint is not just the entry — the same minimal addition `test_wse_treasure_cove.py` makes
for the Cove's `cove-lookout`.

Real puzzle kinds covered (R2): OBSERVE_FEATURES, CHOOSE_ANSWER, ORDER_SEQUENCE, COLLECT_OBJECT,
RETURN_TO_NPC — the Heart's actual five (its table has no VALVE_SEQUENCE or PLACE_PLATFORMS;
those are Firepeak Volcano's, a different region). `region_state`'s two booleans
(`solved`/`locked`) are kind-agnostic (`play.puzzle_is_solved`/`puzzle_is_locked` read only
`WorldChange` rows), so one full run through all fourteen puzzles, checked against
`region_state`, is the generalization proof for every kind the Heart actually uses.

Every scenario runs in two modes:
- **M1**: `LAI_{ALE,WSE,EML,DAD}_ENABLED` on. The WSE behaviour is asserted.
- **M0**: all four off. Every route answers as on `main`: no WSE field in any body, the WSE
  actions refused exactly as before, and the scene checkpoint answering FALLBACK.
"""

import json
import uuid

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.catalog.importer import import_content
from apps.catalog.models import Location
from apps.education.models import SkillEvidence
from apps.game_sessions import wse
from apps.game_sessions.models import AdventureSession, EndedReason, SessionStatus
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange, WorldState
from apps.progression.services import record_world_change
from apps.quests.models import QuestProgress
from apps.regions import firepeak_heart_content as content
from apps.regions import firepeak_heart_seed as seed
from apps.regions.models import SpawnPoint, WorldRegion
from apps.scoring.models import AwardLedgerEntry

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = seed.REGION_ID  # "firepeak-heart"
QUEST = seed.QUEST_ID  # "the-heart-of-firepeak"
VOLCANO_DONE = "FIREPEAK_VOLCANO_AWAKENED"
LANDING = f"{REGION}:{seed.SPAWN_ID}"  # fh-cp-landing, the authored entry
OVERLOOK_ID = "fh-cp-overlook"
OVERLOOK = f"{REGION}:{OVERLOOK_ID}"
LOCK_KEY = "WSE_HEART_TEST_LOCK"
WSE_SESSION_FIELDS = {"checkpointId", "actions"}
FLAGS = ("LAI_ALE_ENABLED", "LAI_WSE_ENABLED", "LAI_EML_ENABLED", "LAI_DAD_ENABLED")


# --- content, modes, clients --------------------------------------------------------------------


def _seed_heart():
    import_content()
    with override_settings(DEBUG=True):
        call_command("seed_firepeak_heart", stdout=None)
        call_command("publish_firepeak_heart", stdout=None)


@pytest.fixture(scope="module")
def heart_content(module_content):
    """`_seed_heart()` once for the module (lai/conftest.py, "Module content baseline")."""
    return module_content.seed("heart", _seed_heart)


@pytest.fixture
def heart(heart_content, families):
    if not heart_content.has("heart"):
        _seed_heart()
    for child in (families.a1, families.a2, families.b1, families.b2):
        record_world_change(
            child, location_slug="firepeak-volcano", change_type="UNLOCK", change_key=VOLCANO_DONE
        )
    SpawnPoint.objects.get_or_create(
        region=WorldRegion.objects.get(region_id=REGION),
        checkpoint_id=OVERLOOK_ID,
        defaults={"label": "the overlook", "x": 3.0, "z": -2.0, "yaw": 0.0},
    )
    return families


@pytest.fixture(params=["M1", "M0"])
def mode(request, settings):
    for flag in FLAGS:
        setattr(settings, flag, request.param == "M1")
    return request.param


@pytest.fixture
def a(heart, api, mode):
    return api(heart.a), heart.a1


# --- helpers -------------------------------------------------------------------------------------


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


def scene(client, child, scene_id, **query) -> dict:
    response = client.get(f"{base(child)}scenes/{scene_id}/checkpoint/", query)
    assert response.status_code == 200, response.content
    return response.json()


def solve(client, child, session_id, puzzle_id, submission):
    url = f"{base(child)}sessions/{session_id}/puzzles/{puzzle_id}/solve/"
    return post(client, url, {"submission": submission})


def right_answer(kind, params):
    """The submission the server accepts, from the first variant's parameters (as in
    `test_firepeak_heart_play.py`, duplicated here rather than cross-imported from another
    test module)."""
    if kind == "OBSERVE_FEATURES":
        return {"observed": [f["id"] for f in params["features"]]}
    if kind == "CHOOSE_ANSWER":
        variant = params["variants"][0]
        return {"variantId": variant["id"], "choice": variant["answer"]}
    if kind == "ORDER_SEQUENCE":
        variant = params["variants"][0]
        return {"variantId": variant["id"], "order": variant["answer"]}
    return {}


def play_all(client, child, band) -> str:
    """Every one of the Heart's fourteen puzzles, in order, for one band. Exercises every real
    kind the Heart uses (R2): OBSERVE_FEATURES, CHOOSE_ANSWER, ORDER_SEQUENCE, COLLECT_OBJECT,
    RETURN_TO_NPC."""
    session_id = visit(client, child).json()["sessionId"]
    assert post(client, f"{base(child)}quests/{QUEST}/accept/").status_code in (200, 201)
    for puzzle_id, kind, _entities, body in content.puzzle_rows():
        params = body["ageBands"][band]
        outcome = solve(client, child, session_id, puzzle_id, right_answer(kind, params)).json()
        assert outcome["correct"] and outcome["solvedNow"], (puzzle_id, outcome)
    return session_id


def lock_the_heart() -> None:
    """The map closes the Heart: a new visit may not open (mirrors the Cove's `lock_the_bay`)."""
    place = Location.objects.get(slug=REGION)
    place.source = {**(place.source or {}), "unlockRequirement": {"changeKey": LOCK_KEY}}
    place.save(update_fields=["source"])


def permanent(child) -> dict:
    """What no Start Over may reset or pay twice (N7, ADR-085)."""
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


# --- 1. start ------------------------------------------------------------------------------------


def test_start_the_heart(a, mode):
    client, child = a
    opened = visit(client, child)
    body = bootstrap(client, child)
    if mode == "M1":
        assert opened.json()["checkpointId"] is None
        assert opened.json()["actions"] == ["CONTINUE", "START_OVER", "GO_BACK"]
        assert {c["checkpointId"] for c in body["checkpoints"]} == {seed.SPAWN_ID, OVERLOOK_ID}
        assert body["session"]["checkpointId"] is None
    else:
        assert_main_body(opened.json())
        assert "checkpoints" not in body
        assert_main_body(body["session"])
    assert body["spawn"]["checkpointId"] == seed.SPAWN_ID  # the entry, in both modes
    # A region visit has no separate step-adventure entry grant (unlike the Bay's), so its own
    # session IS the attempt: G1 is not latent here, only for the still-unbuilt scene layer under
    # a step-adventure `AdventureEntryGrant` (W-5/W8, unaffected by this finding).
    where = scene(client, child, REGION, decision="continue")
    assert where["checkpointId"] is None and where["origin"] == "ENTRY"
    assert where["source"] == (wse.ENGINE if mode == "M1" else wse.FALLBACK)


# --- 2. checkpoint restore on leave and return (G2) -----------------------------------------------


def test_checkpoint_restore_on_leave_and_return(a, mode):
    client, child = a
    island_before = island_checkpoint(child)
    session_id = visit(client, child).json()["sessionId"]
    saved = visit_action(client, child, session_id, "checkpoint", {"checkpointId": OVERLOOK})
    left = visit_action(client, child, session_id, "pause")
    assert left.status_code == 200, left.content

    returned = visit(client, child)
    assert returned.json()["sessionId"] == session_id
    where = scene(client, child, REGION, decision="continue")
    if mode == "M1":
        assert saved.status_code == 200
        assert returned.json()["checkpointId"] == OVERLOOK
        assert bootstrap(client, child)["session"]["checkpointId"] == OVERLOOK
        assert (where["source"], where["checkpointId"]) == (wse.ENGINE, OVERLOOK)
    else:
        assert saved.status_code == 400  # as on main: no such action
        assert_main_body(returned.json())
        assert where["source"] == wse.FALLBACK and where["checkpointId"] == island_before
    assert island_checkpoint(child) == island_before  # the island's place is never moved


def test_only_an_authored_checkpoint_of_the_heart_is_saved(a, mode):
    client, child = a
    session_id = visit(client, child).json()["sessionId"]
    for bad in (f"firepeak-volcano:{OVERLOOK_ID}", f"{REGION}:nowhere"):
        refused = visit_action(client, child, session_id, "checkpoint", {"checkpointId": bad})
        if mode == "M1":
            assert refused.status_code == 409 and code(refused) == "unknown_checkpoint"
        else:
            assert refused.status_code == 400  # as on main
    assert AdventureSession.objects.get(pk=session_id).checkpoint_id in ("", None)


# --- 3. region Start Over: progress kept; refused when mayStartNew is false (G19) -----------------


def test_region_start_over_keeps_progress_and_reopens_at_the_entry(a, mode):
    client, child = a
    session_id = visit(client, child).json()["sessionId"]
    saved = visit_action(client, child, session_id, "checkpoint", {"checkpointId": OVERLOOK})
    solve(
        client,
        child,
        session_id,
        "fh-landing-map",
        right_answer("OBSERVE_FEATURES", content.puzzle_rows()[0][3]["ageBands"]["PATHFINDER"]),
    )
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
            OVERLOOK,  # kept, never erased
        )
    else:
        assert saved.status_code == 400 and response.status_code == 400  # as on main
        assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ACTIVE
    assert permanent(child) == before  # the solved puzzle's world change is never paid twice


def test_g19_no_start_over_and_a_refusal_changes_nothing_when_nothing_new_may_open(a, mode):
    client, child = a
    visit_id = visit(client, child).json()["sessionId"]
    lock_the_heart()
    before = (
        permanent(child),
        sorted(AdventureSession.objects.filter(child=child).values_list("pk", "status")),
    )

    resumed = visit(client, child)  # resuming an open visit is never taken away
    assert resumed.status_code == 200 and resumed.json()["sessionId"] == visit_id
    refused = visit_action(client, child, visit_id, "start-over", {"requestId": str(uuid.uuid4())})
    if mode == "M1":
        assert resumed.json()["actions"] == ["CONTINUE", "GO_BACK"]
        assert refused.status_code == 409 and code(refused) == "start_over_not_allowed"
    else:
        assert_main_body(resumed.json())
        assert refused.status_code == 400  # as on main
    assert (
        permanent(child),
        sorted(AdventureSession.objects.filter(child=child).values_list("pk", "status")),
    ) == before


# --- 4. region_state generalizes to every real kind the Heart uses (R2) ---------------------------


@pytest.mark.parametrize("band", ["PATHFINDER", "EXPLORER"])
def test_region_state_reports_every_real_puzzle_kind_solved_and_unlocked(a, mode, band):
    """R2: `region_state`'s two booleans (`solved`, `locked`) are kind-agnostic — proven here
    across OBSERVE_FEATURES, CHOOSE_ANSWER, ORDER_SEQUENCE, COLLECT_OBJECT and RETURN_TO_NPC, the
    Heart's actual five kinds. No kind persists partial/mid-build progress server-side (the
    in-progress selection lives only in client state), so there is nothing region_state could be
    missing: solved/locked is the complete server-held truth for every kind here, same as Cove."""
    client, child = a
    child.age_band = band
    child.save()
    rows = content.puzzle_rows()
    session_id = visit(client, child).json()["sessionId"]

    before = bootstrap(client, child)
    if mode == "M1":
        states = {p["puzzleId"]: p for p in before["puzzles"]}
        assert states[rows[0][0]]["locked"] is False and states[rows[0][0]]["solved"] is False
        assert states[rows[1][0]]["locked"] is True  # requires the first puzzle's change key

    for puzzle_id, kind, _entities, body in rows:
        params = body["ageBands"][band]
        outcome = solve(client, child, session_id, puzzle_id, right_answer(kind, params)).json()
        assert outcome["correct"] and outcome["solvedNow"], (puzzle_id, outcome)

    # The puzzle list itself is ordinary region content, not gated by the WSE flag (unlike the
    # session-level `checkpoints`/`actions`): present and correct in both modes.
    after = bootstrap(client, child)
    states = {p["puzzleId"]: p for p in after["puzzles"]}
    assert len(states) == 14
    assert all(s["solved"] is True and s["locked"] is False for s in states.values())


# --- 5. explicit age-band behaviour (the owner's requirement; FP2-O4) -----------------------------


def test_a_sprouts_child_is_refused_the_heart_in_both_modes(a, mode):
    """Firepeak has no Sprout content (LAI-11's report, FP2-O4): a Sprout is refused cleanly,
    the same way with WSE on or off — the age-band gate runs before any WSE-specific logic and
    does not depend on the flag."""
    client, child = a
    child.age_band = "SPROUT"
    child.save()
    assert client.get(f"{base(child)}regions/{REGION}/").status_code == 404
    assert post(client, f"{base(child)}regions/{REGION}/session/").status_code in (404, 409)
    regions = client.get(f"{base(child)}regions/").json()["regions"]
    assert REGION not in [r["regionId"] for r in regions]
    if mode == "M1":
        assert REGION not in wse.world_state(child)["unlocks"]["regions"]


# --- 6. permanent world changes persist through Start Over ----------------------------------------


def test_the_heart_is_reported_open_only_after_the_volcano_in_both_modes(heart, api, mode):
    """The regression this module exists to guard (directive section 6, NV4): Firepeak progression
    is unaffected by the WSE flag either way."""
    child = heart.a2
    WorldChange.objects.filter(child=child, change_key=VOLCANO_DONE).delete()
    client = api(heart.a)
    assert client.get(f"{base(child)}regions/{REGION}/").status_code == 404
    record_world_change(
        child, location_slug="firepeak-volcano", change_type="UNLOCK", change_key=VOLCANO_DONE
    )
    assert client.get(f"{base(child)}regions/{REGION}/").status_code == 200
    if mode == "M1":
        assert REGION in wse.world_state(child)["unlocks"]["regions"]


# --- 7. tenant isolation -------------------------------------------------------------------------


def test_another_family_reaches_nothing(heart, api, mode):
    owner, stranger = api(heart.a), api(heart.b)
    child = heart.a1
    session_id = visit(owner, child).json()["sessionId"]
    assert stranger.get(f"{base(child)}regions/{REGION}/").status_code == 404
    assert post(stranger, f"{base(child)}regions/{REGION}/session/").status_code == 404
    assert stranger.get(f"{base(child)}scenes/{REGION}/checkpoint/").status_code == 404
    refused = visit_action(stranger, child, session_id, "checkpoint", {"checkpointId": OVERLOOK})
    assert refused.status_code == 404


def test_a_sibling_cannot_reach_this_childs_visit(heart, api, mode):
    client = api(heart.a)
    a1, a2 = heart.a1, heart.a2
    session_id = visit(client, a1).json()["sessionId"]
    refused = visit_action(client, a2, session_id, "checkpoint", {"checkpointId": OVERLOOK})
    # M1: the session-ownership check runs and refuses with 404. M0: the action itself does not
    # exist (400, same as the other child), so ownership is never reached -- same as on main.
    assert refused.status_code == (404 if mode == "M1" else 400)
    assert visit(client, a2).json()["sessionId"] != session_id


# --- 8. progress across sessions and clients (through the server) ---------------------------------


def test_progress_follows_the_child_to_another_device(heart, api, mode):
    child = heart.a1
    tablet, phone = api(heart.a), api(heart.a)
    visit_id = visit(tablet, child).json()["sessionId"]
    visit_action(tablet, child, visit_id, "checkpoint", {"checkpointId": OVERLOOK})

    same_visit = visit(phone, child)
    assert same_visit.json()["sessionId"] == visit_id
    if mode == "M1":
        assert same_visit.json()["checkpointId"] == OVERLOOK
    else:
        assert_main_body(same_visit.json())
