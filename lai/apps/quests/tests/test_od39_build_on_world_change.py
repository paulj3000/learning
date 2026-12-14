"""OD-39 and OD-41 (owner, 2026-12-14): light-the-harbor's `restart-the-machine` and
repair-the-bridge's `fix-the-bridge` complete on the world change every variant records, not on a
SOLVE naming one adventure.

- `lighthouse-solve` is a BUILD on `CLOCKWORK_LIGHTHOUSE_FIXED` (counting, groups and two-step all
  record it); `bridge-solve-adventure` is a BUILD on `BRIDGE_REPAIRED`
  (repair-the-moonlight-bridge for Pathfinders, the-tide-gate-calculation for Explorers).
- The objective ids are kept, so a recorded completion still names them; no stage is removed.
- Both keys are protected (D13, OD-41): only their adventures record them, on the server.
- It counts at the repair step (OD-41): the stage moves once the key is recorded, even if the
  child stops before the adventure's end.

The real exported content is played through HTTP (`adventure_play`).
"""

import json

import pytest
from django.utils import timezone

from apps.catalog import authoring
from apps.catalog.importer import import_content
from apps.catalog.models import Quest
from apps.game_sessions.models import AdventureSession, SessionStatus
from apps.inventory.models import GrantedRule
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change
from apps.progression.tests.adventure_play import play
from apps.quests.models import QuestProgress, QuestStatus
from apps.quests.services import refresh_active_quests

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

HARBOR = "light-the-harbor"
BRIDGE = "repair-the-bridge"

#: quest -> (stage, objective, key, location, the stage before, its done objective, the last stage)
QUESTS = {
    HARBOR: (
        "restart-the-machine",
        "lighthouse-solve",
        "CLOCKWORK_LIGHTHOUSE_FIXED",
        "clockwork-harbor",
        "hear-the-harbor-master-out",
        "lighthouse-talk-to-harbor-master",
        "the-lamp-turns-again",
    ),
    BRIDGE: (
        "fix-the-bridge",
        "bridge-solve-adventure",
        "BRIDGE_REPAIRED",
        "pirate-builder-bay",
        "hear-pip-out",
        "bridge-talk-to-pip",
        "bridge-stands-again",
    ),
}
FINAL_OBJECTIVE = {HARBOR: "lighthouse-world-change", BRIDGE: "bridge-world-change"}

#: (quest, adventure, a band the quest and the adventure both serve)
VARIANTS = [
    (HARBOR, "the-dark-lighthouse-counting", "PATHFINDER"),
    (HARBOR, "the-dark-lighthouse-groups", "PATHFINDER"),
    (HARBOR, "the-dark-lighthouse-groups", "EXPLORER"),
    (HARBOR, "the-dark-lighthouse-two-step", "EXPLORER"),
    (BRIDGE, "repair-the-moonlight-bridge", "PATHFINDER"),
    (BRIDGE, "the-tide-gate-calculation", "EXPLORER"),
]


def url(child, rest: str) -> str:
    return f"/api/v1/children/{child.pk}/{rest}"


def as_band(child, band):
    child.age_band = band
    child.save(update_fields=["age_band"])
    return child


@pytest.fixture
def a(treasure, api):
    return api(treasure.families.a), treasure.families.a1


def on_the_stage(child, quest_slug) -> QuestProgress:
    """A child who accepted the quest and did its first stage, now on the repair stage."""
    stage, _, _, _, first, talk, _ = QUESTS[quest_slug]
    now = timezone.now()
    return QuestProgress.objects.create(
        child=child,
        quest=Quest.objects.get(slug=quest_slug),
        status=QuestStatus.ACTIVE,
        current_stage_id=stage,
        completed_stage_ids=[first],
        completed_objective_ids=[talk],
        started_at=now,
        last_updated_at=now,
    )


def assert_completed_cleanly(progress: QuestProgress, quest_slug: str):
    stage, objective, _, _, first, talk, last = QUESTS[quest_slug]
    progress.refresh_from_db()
    assert progress.status == QuestStatus.COMPLETED
    assert progress.completed_at is not None
    assert list(progress.completed_stage_ids) == [first, stage, last]
    assert {talk, objective, FINAL_OBJECTIVE[quest_slug]} <= set(progress.completed_objective_ids)


# --- the content -----------------------------------------------------------------------------


@pytest.mark.parametrize("quest_slug", [HARBOR, BRIDGE])
def test_the_repair_stage_is_a_build_on_the_shared_key_with_its_id_kept(a, quest_slug):
    stage_id, objective_id, key, *_ = QUESTS[quest_slug]
    body = authoring.current_body(Quest.objects.get(slug=quest_slug))
    [stage] = [s for s in body["stages"] if s["id"] == stage_id]
    [objective] = [o for o in stage["objectives"] if o["id"] == objective_id]
    assert objective["kind"] == "BUILD" and objective["changeKey"] == key
    assert "adventureSlug" not in objective
    assert not [o for o in stage["objectives"] if o["kind"] == "SOLVE"]
    # No stage was removed, so a child standing on any of them is still somewhere real.
    assert [s["id"] for s in body["stages"]] == [
        QUESTS[quest_slug][4],
        stage_id,
        QUESTS[quest_slug][6],
    ]


# --- every variant advances the stage --------------------------------------------------------


@pytest.mark.parametrize("quest_slug, adventure, band", VARIANTS)
def test_every_variant_finishes_the_quest(a, quest_slug, adventure, band):
    client, child = a
    as_band(child, band)
    progress = on_the_stage(child, quest_slug)
    session_id = play(client, child, adventure)
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.COMPLETED
    assert_completed_cleanly(progress, quest_slug)


def test_it_counts_at_the_repair_step_before_the_adventure_ends(a):
    """OD-41: the Explorer bridge records BRIDGE_REPAIRED at step 4 of 11 and then goes on to the
    tide gate. The stage moves at the next refresh, though the session is still running."""
    client, child = a
    as_band(child, "EXPLORER")
    progress = on_the_stage(child, BRIDGE)
    session_id = play(client, child, "the-tide-gate-calculation", stop_before="pip-has-a-problem")
    assert AdventureSession.objects.get(pk=session_id).status == SessionStatus.ACTIVE
    refresh_active_quests(child)
    assert_completed_cleanly(progress, BRIDGE)


def test_stopping_before_the_repair_step_does_not_count(a):
    client, child = a
    as_band(child, "EXPLORER")
    progress = on_the_stage(child, BRIDGE)
    play(client, child, "the-tide-gate-calculation", stop_before="bridge-mended")
    refresh_active_quests(child)
    progress.refresh_from_db()
    assert progress.status == QuestStatus.ACTIVE
    assert progress.current_stage_id == "fix-the-bridge"
    assert list(progress.completed_objective_ids) == ["bridge-talk-to-pip"]


# --- a child already stuck advances ----------------------------------------------------------


@pytest.mark.parametrize(
    "quest_slug, band", [(HARBOR, "PATHFINDER"), (HARBOR, "EXPLORER"), (BRIDGE, "EXPLORER")]
)
def test_a_stuck_child_advances_on_the_servers_refresh(a, quest_slug, band):
    """Before OD-39 a child who played another variant had the key but could not meet the SOLVE.
    Their row is unchanged; the next refresh (any adventure completion) finishes the quest."""
    _client, child = a
    as_band(child, band)
    _, _, key, location, *_ = QUESTS[quest_slug]
    progress = on_the_stage(child, quest_slug)
    record_world_change(child, location_slug=location, change_type="REPAIR", change_key=key)
    refresh_active_quests(child)
    assert_completed_cleanly(progress, quest_slug)
    # A second refresh changes nothing and pays nothing twice.
    grants = GrantedRule.objects.filter(child=child).count()
    refresh_active_quests(child)
    progress.refresh_from_db()
    assert progress.status == QuestStatus.COMPLETED
    assert GrantedRule.objects.filter(child=child).count() == grants


@pytest.mark.parametrize("quest_slug", [HARBOR, BRIDGE])
def test_a_stuck_child_advances_when_the_journal_saves_its_state(a, quest_slug):
    """The client re-evaluates active quests when the journal opens (`syncQuestProgress`) and
    PUTs the new state. The server accepts the BUILD because the key holds."""
    client, child = a
    as_band(child, "EXPLORER")
    stage, objective, key, location, first, talk, last = QUESTS[quest_slug]
    on_the_stage(child, quest_slug)
    record_world_change(child, location_slug=location, change_type="REPAIR", change_key=key)
    response = client.put(
        url(child, f"quests/{quest_slug}/"),
        json.dumps(
            {
                "status": "COMPLETED",
                "currentStageId": last,
                "completedStageIds": [first, stage, last],
                "completedObjectiveIds": [talk, objective, FINAL_OBJECTIVE[quest_slug]],
            }
        ),
        "application/json",
    )
    assert response.status_code == 200, response.content
    assert_completed_cleanly(
        QuestProgress.objects.get(child=child, quest__slug=quest_slug), quest_slug
    )


@pytest.mark.parametrize("quest_slug", [HARBOR, BRIDGE])
def test_without_the_key_the_stage_claim_is_refused(a, quest_slug):
    client, child = a
    stage, objective, *_ = QUESTS[quest_slug]
    first, talk = QUESTS[quest_slug][4], QUESTS[quest_slug][5]
    progress = on_the_stage(child, quest_slug)
    response = client.put(
        url(child, f"quests/{quest_slug}/"),
        json.dumps(
            {
                "status": "ACTIVE",
                "currentStageId": QUESTS[quest_slug][6],
                "completedStageIds": [first, stage],
                "completedObjectiveIds": [talk, objective],
            }
        ),
        "application/json",
    )
    assert response.status_code == 409
    progress.refresh_from_db()
    assert progress.current_stage_id == stage


# --- no progress is lost ---------------------------------------------------------------------


def test_a_quest_finished_through_the_old_solve_stays_finished(a):
    _client, child = a
    now = timezone.now()
    done = QuestProgress.objects.create(
        child=child,
        quest=Quest.objects.get(slug=HARBOR),
        status=QuestStatus.COMPLETED,
        current_stage_id="the-lamp-turns-again",
        completed_stage_ids=[
            "hear-the-harbor-master-out",
            "restart-the-machine",
            "the-lamp-turns-again",
        ],
        completed_objective_ids=[
            "lighthouse-talk-to-harbor-master",
            "lighthouse-solve",
            "lighthouse-world-change",
        ],
        started_at=now,
        last_updated_at=now,
        completed_at=now,
    )
    before = QuestProgress.objects.filter(pk=done.pk).values().get()
    import_content()
    refresh_active_quests(child)
    assert QuestProgress.objects.filter(pk=done.pk).values().get() == before


@pytest.mark.parametrize("quest_slug", [HARBOR, BRIDGE])
def test_a_child_on_any_stage_keeps_their_place(a, quest_slug):
    """No key yet: the row survives an import and a refresh exactly as it was."""
    _client, child = a
    progress = on_the_stage(child, quest_slug)
    before = QuestProgress.objects.filter(pk=progress.pk).values().get()
    import_content()
    refresh_active_quests(child)
    after = QuestProgress.objects.filter(pk=progress.pk).values().get()
    assert {k: v for k, v in after.items() if k != "last_updated_at"} == {
        k: v for k, v in before.items() if k != "last_updated_at"
    }
    assert not WorldChange.objects.filter(child=child, change_key=QUESTS[quest_slug][2]).exists()
