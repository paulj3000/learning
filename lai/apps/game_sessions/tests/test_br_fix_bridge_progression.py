"""BR-FIX (owner QA BR19/BR20, 2026-12-14): the harbour bridge's progression, server side.

Each band has one bridge adventure, all at `pirate-builder-bay`, all recording `BRIDGE_REPAIRED`
through the server's graded step path (the Explorer's also records `TIDE_GATE_SET`):

- SPROUT: `three-planks-for-the-bridge`, ends on an unauthored `complete`;
- PATHFINDER: `repair-the-moonlight-bridge`, ends on its authored COMPLETE step;
- EXPLORER: `the-tide-gate-calculation`, ends on an unauthored `complete`.

The real exported content is played through HTTP (`progression.tests.adventure_play`). The
tests name the BR-FIX ids they cover. Nothing here touches a deployed database.
"""

import json
import uuid

import pytest

from apps.game_sessions.models import AdventureSession, SessionStatus
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change, world_change_keys
from apps.progression.tests.adventure_play import _steps, correct_answer, play, start
from apps.scoring.models import AwardLedgerEntry

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

BAY = "pirate-builder-bay"
BRIDGE = "BRIDGE_REPAIRED"
GATE = "TIDE_GATE_SET"
#: Each band's harbour bridge adventure, the step that records the bridge, and its keys.
BY_BAND = {
    "SPROUT": ("three-planks-for-the-bridge", "bridge-mended", {BRIDGE}),
    "PATHFINDER": ("repair-the-moonlight-bridge", "bridge-repaired", {BRIDGE}),
    "EXPLORER": ("the-tide-gate-calculation", "bridge-mended", {BRIDGE, GATE}),
}
BANDS = list(BY_BAND)


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def as_band(child, band):
    child.age_band = band
    child.save(update_fields=["age_band"])
    return child


@pytest.fixture
def fam(treasure, api):
    return treasure.families, api(treasure.families.a)


def bridge_rows(child, key=BRIDGE):
    return WorldChange.objects.filter(child=child, change_key=key)


def answer_raw(client, child, session_id, step_id, answer, request_id=None):
    return post(
        client,
        f"{base(child)}sessions/{session_id}/answers/",
        {"stepId": step_id, "answer": answer, "requestId": str(request_id or uuid.uuid4())},
    )


def wrong_answer(step: dict) -> dict | None:
    """An authored-wrong answer for a graded step, or None for an ungraded one."""
    p = step["presentation"]
    if p["kind"] == "number-input":
        return {"kind": "number-input", "value": p["correctValue"] + 1}
    if p["kind"] == "choice":
        other = next(o["id"] for o in p["options"] if o["id"] != p["correctOptionId"])
        return {"kind": "choice", "optionId": other}
    if p["kind"] == "ordering":
        return {"kind": "ordering", "order": list(reversed(p["correctOrder"]))}
    return None


def counts(child) -> tuple[int, int, int]:
    return (
        AwardLedgerEntry.objects.filter(child=child).count(),
        GrantedRule.objects.filter(child=child).count(),
        InventoryItem.objects.filter(child=child).count(),
    )


# --- BR-FIX-02/04: each band's adventure, and band access on start --------------------------------


@pytest.mark.parametrize("band", BANDS)
def test_each_band_starts_only_its_own_bridge_adventure(fam, band):
    families, client = fam
    child = as_band(families.a1, band)
    for other_band, (slug, _step, _keys) in BY_BAND.items():
        response = post(client, f"{base(child)}content/adventures/{slug}/start/")
        if other_band == band:
            assert response.status_code in (200, 201), response.content
        else:
            assert response.status_code == 404, (band, slug, response.status_code)
    assert not bridge_rows(child).exists()  # starting records nothing


# --- BR-FIX-06, and question 2: a valid completion, its verdict and GET step ------------------


@pytest.mark.parametrize("band", BANDS)
def test_a_valid_completion_records_the_keys_with_the_session_as_source(fam, band):
    families, client = fam
    child = as_band(families.a1, band)
    slug, record_step, keys = BY_BAND[band]
    steps = _steps(slug)

    session_id, step_id = start(client, child, slug)
    verdicts = {}
    while step_id in steps and steps[step_id]["presentation"]["kind"] != "complete":
        response = answer_raw(client, child, session_id, step_id, correct_answer(steps[step_id]))
        assert response.status_code == 200, (slug, step_id, response.content)
        verdicts[step_id] = response.json()
        step_id = verdicts[step_id]["nextStepId"]

    # The bridge's own step reports its key; the last verdict carries the completion.
    assert BRIDGE in verdicts[record_step]["worldChangeKeys"]
    last = list(verdicts.values())[-1]
    assert last["session"]["status"] == "COMPLETED"
    assert last["completion"] is not None
    reported = {key for verdict in verdicts.values() for key in verdict["worldChangeKeys"]}
    assert reported == keys

    session = AdventureSession.objects.get(pk=session_id)
    assert session.status == SessionStatus.COMPLETED and session.completed_at is not None
    for key in keys:
        [row] = bridge_rows(child, key)
        assert row.location_slug == BAY
        assert row.source_session_id == str(session.pk)  # the session's UUID, as a string
    assert keys <= world_change_keys(child)

    # GET step on the finished session: 200, COMPLETED. An unauthored `complete` gives step null;
    # an authored COMPLETE step is still shown.
    step = client.get(f"{base(child)}sessions/{session_id}/step/")
    assert step.status_code == 200, step.content
    body = step.json()
    assert body["session"]["status"] == "COMPLETED"
    if "complete" in steps:
        assert body["step"] is not None and body["step"]["id"] == "complete"
    else:
        assert body["step"] is None
        assert session.current_step_id == "complete"


# --- BR-FIX-03: a wrong answer never records the bridge ------------------------------------------


@pytest.mark.parametrize("band", BANDS)
def test_wrong_answers_never_record_the_bridge(fam, band):
    """A wrong answer retries the step and records nothing. After the hint ladder is exhausted the
    engine advances as a guided completion (no exit gate, CLAUDE.md), but even then the key is
    recorded only when the child continues past the bridge's own world-change step."""
    families, client = fam
    child = as_band(families.a1, band)
    slug, record_step, _keys = BY_BAND[band]
    steps = _steps(slug)

    session_id, step_id = start(client, child, slug)
    while step_id != record_step:
        wrong = wrong_answer(steps[step_id])
        if wrong is None:
            response = answer_raw(
                client, child, session_id, step_id, correct_answer(steps[step_id])
            )
            assert response.status_code == 200, response.content
            step_id = response.json()["nextStepId"]
            continue
        response = answer_raw(client, child, session_id, step_id, wrong)
        assert response.status_code == 200, response.content
        verdict = response.json()
        assert verdict["worldChangeKeys"] == []
        assert not bridge_rows(child).exists()
        if verdict["action"] == "ADVANCE":  # guided completion after the ladder
            step_id = verdict["nextStepId"]
    assert not bridge_rows(child).exists()  # arrived at the step, not past it
    session = AdventureSession.objects.get(pk=session_id)
    assert session.status == SessionStatus.ACTIVE


# --- BR-FIX-13: a sibling's progress is separate -------------------------------------------------


@pytest.mark.parametrize("band", BANDS)
def test_a_siblings_progress_stays_separate(fam, band):
    families, client = fam
    child, sibling = as_band(families.a1, band), as_band(families.a2, band)
    slug, _step, keys = BY_BAND[band]

    session_id = play(client, child, slug)
    for key in keys:
        assert bridge_rows(child, key).count() == 1
        assert not bridge_rows(sibling, key).exists()
    assert not (keys & world_change_keys(sibling))
    # The sibling cannot borrow the session as proof, nor read it.
    borrowed = post(
        client,
        f"{base(sibling)}world-changes/",
        {
            "locationSlug": BAY,
            "changeType": "REPAIR",
            "changeKey": BRIDGE,
            "sourceSessionId": session_id,
        },
    )
    assert borrowed.status_code in (400, 404), borrowed.content
    assert not bridge_rows(sibling).exists()
    assert client.get(f"{base(sibling)}sessions/{session_id}/step/").status_code == 404


# --- BR-FIX-14 and BR-FIX-20: once, on a retry and on a replay ---------------------------------


@pytest.mark.parametrize("band", BANDS)
def test_the_change_and_rewards_happen_once_on_a_retry_and_a_replay(fam, band):
    families, client = fam
    child = as_band(families.a1, band)
    slug, record_step, keys = BY_BAND[band]
    steps = _steps(slug)

    # A retry: the bridge step's answer sent twice with the same request id.
    session_id, step_id = start(client, child, slug)
    while step_id != record_step:
        step_id = answer_raw(
            client, child, session_id, step_id, correct_answer(steps[step_id])
        ).json()["nextStepId"]
    request_id = uuid.uuid4()
    first = answer_raw(
        client, child, session_id, step_id, correct_answer(steps[step_id]), request_id
    )
    again = answer_raw(
        client, child, session_id, step_id, correct_answer(steps[step_id]), request_id
    )
    assert first.status_code == again.status_code == 200
    assert BRIDGE in first.json()["worldChangeKeys"]
    assert again.json()["replayed"] is True
    assert bridge_rows(child).count() == 1

    # Finish, then replay the whole adventure.
    play(client, child, slug)  # resumes the open session to its end
    for key in keys:
        assert bridge_rows(child, key).count() == 1
    before = counts(child)
    [row] = bridge_rows(child)
    original = (row.pk, row.source_session_id, row.created_at)

    replay_id = play(client, child, slug)
    assert AdventureSession.objects.get(pk=replay_id).status == SessionStatus.COMPLETED
    for key in keys:
        assert bridge_rows(child, key).count() == 1
    [row] = bridge_rows(child)
    assert (row.pk, row.source_session_id, row.created_at) == original  # BR-FIX-20
    assert counts(child) == before  # no reward paid twice


@pytest.mark.parametrize("band", BANDS)
def test_an_already_repaired_child_is_unchanged_by_a_replay(fam, band):
    """BR-FIX-20: a row written before (legacy blank source, or the LAI-NAV-09 backfill) is kept
    exactly; playing again adds no second row and does not rewrite it."""
    families, client = fam
    child = as_band(families.a1, band)
    slug, _step, _keys = BY_BAND[band]
    existing, _ = record_world_change(
        child, location_slug=BAY, change_type="CREATE", change_key=BRIDGE
    )
    assert existing.source_session_id == ""

    play(client, child, slug)
    [row] = bridge_rows(child)
    assert (row.pk, row.source_session_id, row.created_at) == (
        existing.pk,
        "",
        existing.created_at,
    )
    assert BRIDGE in world_change_keys(child)


# --- BR-FIX-15: the client cannot forge a protected key -----------------------------------------


@pytest.mark.parametrize(
    "key,place",
    [
        (BRIDGE, BAY),
        (GATE, BAY),
        ("CLOCKWORK_LIGHTHOUSE_FIXED", "clockwork-harbor"),
        ("GREAT_STORYBOOK_RESTORED", "storykeeper-castle"),
    ],
)
@pytest.mark.parametrize(
    "source",
    [None, "quest:repair-the-bridge", "world:pirate-builder-bay", str(uuid.UUID(int=7))],
)
def test_a_client_post_cannot_forge_a_protected_key(fam, key, place, source):
    families, client = fam
    child = as_band(families.a1, "EXPLORER")
    body = {"locationSlug": place, "changeType": "REPAIR", "changeKey": key}
    if source is not None:
        body["sourceSessionId"] = source
    response = post(client, f"{base(child)}world-changes/", body)
    assert response.status_code in (400, 404), (key, source, response.status_code)
    assert not WorldChange.objects.filter(child=child, change_key=key).exists()
    assert key not in world_change_keys(child)


def test_an_unfinished_bridge_session_cannot_prove_the_bridge(fam):
    families, client = fam
    child = as_band(families.a1, "EXPLORER")
    session_id, _step = start(client, child, BY_BAND["EXPLORER"][0])
    response = post(
        client,
        f"{base(child)}world-changes/",
        {
            "locationSlug": BAY,
            "changeType": "REPAIR",
            "changeKey": BRIDGE,
            "sourceSessionId": session_id,
        },
    )
    assert response.status_code == 400, response.content
    assert not bridge_rows(child).exists()


# --- question 4: every world-change row reads as strings -----------------------------------------


def test_every_world_change_field_the_client_reads_is_a_string(fam):
    """The client's strict `readWorldChange` reads id, locationSlug, changeType, changeKey,
    sourceSessionId and createdAt as strings. Legacy blank-source rows, back-filled rows, label
    sources and session sources all serialise as strings, so no row can make it throw."""
    families, client = fam
    child = as_band(families.a1, "EXPLORER")
    record_world_change(child, location_slug="", change_type="CREATE", change_key="LEGACY_BLANK")
    record_world_change(
        child,
        location_slug=BAY,
        change_type="CREATE",
        change_key="LABELLED",
        source_session_id="quest:repair-the-bridge",
        payload={"backfill": "LAI-NAV-09", "evidence": "adventure"},
    )
    play(client, child, BY_BAND["EXPLORER"][0])

    response = client.get(f"{base(child)}world-changes/")
    assert response.status_code == 200
    changes = response.json()["worldChanges"]
    assert {c["changeKey"] for c in changes} >= {"LEGACY_BLANK", "LABELLED", BRIDGE, GATE}
    for change in changes:
        for field in (
            "id",
            "locationSlug",
            "changeType",
            "changeKey",
            "sourceSessionId",
            "createdAt",
        ):
            assert isinstance(change[field], str), (field, change)
