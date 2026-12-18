"""wse.v0 golden vectors (`tests/contracts/wse-v0.json`), run against the real port and the fake.

nge.v0 section 5.5: a fake is checked against the same vector file as the real port, so DAD
(LAI-12) and EML (LAI-11) can develop against `FakeWse` without it drifting from the engine.
"""

import json
import uuid
from pathlib import Path

import pytest
from django.test import override_settings
from django.utils import timezone

from apps.catalog.models import Adventure
from apps.core.content_status import ContentStatus
from apps.game_sessions import lifecycle, play, wse
from apps.game_sessions.models import AdventureSession
from apps.game_sessions.wse_testing import FakeWse
from apps.progression.models import WorldState
from apps.progression.services import record_world_change
from apps.regions.models import AreaPuzzle

VECTORS = json.loads(
    (Path(__file__).resolve().parents[4] / "tests/contracts/wse-v0.json").read_text()
)
ATTEMPT_ADVENTURE = "repair-the-moonlight-bridge"
REGION = "treasure-rush-cove"
CASES = VECTORS["cases"]
INVALID = VECTORS["invalid"]


def _ids(cases):
    return [case["name"] for case in cases]


def _call(port, child, call, adventure_for):
    fn = call["fn"]
    if fn == "world_state":
        return port.world_state(child)
    if fn == "region_state":
        return port.region_state(child, call["region"])
    if fn == "adventure_state":
        return port.adventure_state(child, adventure_for(call["adventure"]))
    kwargs = {}
    if "decision" in call:
        kwargs["decision"] = call["decision"]
    if "adventure" in call:
        kwargs["adventure"] = adventure_for(call["adventure"])
    return port.checkpoint_for(child, call["scene"], **kwargs)


def _assert_expected(result, expect):
    for key, value in expect.items():
        assert result[key] == value, key


def test_the_vector_file_is_the_v0_contract():
    assert VECTORS["contract"] == "wse.v0" and VECTORS["version"] == 0
    assert len({case["name"] for case in CASES}) == len(CASES)
    for case in CASES:
        assert case["call"]["fn"] in {
            "world_state",
            "adventure_state",
            "checkpoint_for",
            "region_state",
        }


# --- the fake (no database) --------------------------------------------------------------------


def _fake(given) -> FakeWse:
    attempt = given.get("attemptCheckpointId")
    visit = given.get("regionVisit")
    return FakeWse(
        enabled=given.get("enabled", False),
        change_keys=given.get("changeKeys", ()),
        saved_place_checkpoint=given.get("savedPlaceCheckpoint"),
        region_visit_checkpoints={REGION: visit} if visit else None,
        attempt_checkpoints={ATTEMPT_ADVENTURE: attempt} if attempt else None,
        region_chests=given.get("regionChests"),
        region_puzzles=given.get("regionPuzzles"),
    )


@pytest.mark.parametrize("case", CASES, ids=_ids(CASES))
def test_the_fake_meets_every_vector(case):
    result = _call(_fake(case["given"]), None, case["call"], lambda slug: slug)
    _assert_expected(result, case["expect"])


@pytest.mark.parametrize("case", INVALID, ids=_ids(INVALID))
def test_the_fake_refuses_every_invalid_vector(case):
    with pytest.raises(getattr(wse, case["error"])):
        _call(FakeWse(enabled=True), None, case["call"], lambda slug: slug)


# --- the real port, on a database built from `given` -----------------------------------------


def _build(treasure, child, given) -> None:
    if given.get("publishStages"):  # Pip's stage puzzles, published as an administrator would
        AreaPuzzle.objects.filter(region=treasure.region).update(status=ContentStatus.PUBLISHED)
    for key in given.get("changeKeys", ()):
        record_world_change(
            child, location_slug="pirate-builder-bay", change_type="CREATE", change_key=key
        )
    if saved := given.get("savedPlaceCheckpoint"):
        WorldState.objects.create(child=child, last_checkpoint_id=saved, updated_at=timezone.now())
    if visit := given.get("regionVisit"):
        session, _ = play.start_or_resume_region_session(child, treasure.region)
        AdventureSession.objects.filter(pk=session.pk).update(checkpoint_id=visit)
    if attempt := given.get("attemptCheckpointId"):
        adventure = Adventure.objects.get(slug=ATTEMPT_ADVENTURE)
        outcome = lifecycle.start(child, adventure, request_id=uuid.uuid4(), may_start_new=True)
        AdventureSession.objects.filter(pk=outcome.session.pk).update(checkpoint_id=attempt)


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize("case", CASES, ids=_ids(CASES))
def test_the_real_port_meets_every_vector(treasure, case):
    child = treasure.families.a1
    _build(treasure, child, case["given"])
    with override_settings(LAI_WSE_ENABLED=case["given"].get("enabled", False)):
        result = _call(wse, child, case["call"], lambda slug: Adventure.objects.get(slug=slug))
    _assert_expected(result, case["expect"])


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize("case", INVALID, ids=_ids(INVALID))
def test_the_real_port_refuses_every_invalid_vector(treasure, case):
    with override_settings(LAI_WSE_ENABLED=True), pytest.raises(getattr(wse, case["error"])):
        _call(wse, treasure.families.a1, case["call"], lambda slug: slug)
