"""Doubloons under pressure (TR2-06, #135, #136): races, restarts and the learning boundary.

`test_doubloons.py` proves the single-pickup rules. This adds what a child's real play does to
them: a touch and an action-button tap landing at the same moment, a visit ended and restarted,
and the rule that exploration is never learning evidence (owner decision O-5; learning design
section 6). Uses the real Treasure Cove seed with test doubloons, as `test_doubloons.py` does;
the creek's own doubloons (PR #184) use the same placement model and the same endpoint.
"""

import pytest

from apps.education.models import SkillEvidence, SkillProgress
from apps.game_sessions import play
from apps.game_sessions.models import PuzzleAttempt
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.regions.tests.test_crocodile_creek_learning import race
from apps.regions.tests.test_crocodile_creek_play import post
from apps.scoring.tests.test_doubloons import KEYS, add_doubloons, bootstrap

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


@pytest.fixture
def cove(treasure):
    treasure.doubloons = add_doubloons(treasure.region)
    return treasure


def learning_records(child) -> tuple[int, int, int]:
    return (
        PuzzleAttempt.objects.filter(child=child).count(),
        SkillEvidence.objects.filter(child=child).count(),
        SkillProgress.objects.filter(child=child).count(),
    )


@pytest.mark.django_db(transaction=True)
def test_simultaneous_pickups_of_one_doubloon_record_it_once(cove):
    """A touch and an action-button tap at the same moment: one key, one "picked up"."""
    child = cove.families.a1
    session, _ = play.start_or_resume_region_session(child, cove.region)
    placement = cove.doubloons[0]

    results = race(lambda: play.collect_pickup(session, placement).picked_up, count=3)

    assert sorted(results, key=str) == [False, False, True], results
    assert WorldChange.objects.filter(child=child, change_key=KEYS[0]).count() == 1
    assert not InventoryItem.objects.filter(child=child).exists()
    assert not GrantedRule.objects.filter(child=child).exists()


def test_exploration_is_never_learning_evidence(cove):
    """Every doubloon found adds no attempt, no evidence and no mastery."""
    child = cove.families.a1
    before = learning_records(child)
    session, _ = play.start_or_resume_region_session(child, cove.region)
    for placement in cove.doubloons:
        play.collect_pickup(session, placement)
    assert learning_records(child) == before == (0, 0, 0)


@pytest.mark.parametrize("ending", ["complete", "abandon"])
def test_found_doubloons_survive_a_restart_and_are_not_found_twice(cove, api, ending):
    child = cove.families.a1
    first, _ = play.start_or_resume_region_session(child, cove.region)
    for placement in cove.doubloons[:2]:
        play.collect_pickup(first, placement)
    client = api(cove.families.a)
    response = post(client, f"/api/v1/children/{child.pk}/sessions/{first.pk}/{ending}/")
    assert response.status_code == 200, response.content

    second, _ = play.start_or_resume_region_session(child, cove.region)
    assert second.pk != first.pk
    assert bootstrap(api, cove)["doubloons"] == {"found": 2, "total": len(KEYS)}
    again = play.collect_pickup(second, cove.doubloons[0])
    assert again.picked_up is False
    assert bootstrap(api, cove)["doubloons"] == {"found": 2, "total": len(KEYS)}
