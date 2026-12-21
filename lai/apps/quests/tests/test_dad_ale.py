"""W-3: DAD against the real `ale.v0` port (`apps.education.ale`), no FakeAle (LAI-09's list).

measure-masts has two objectives (comparing-lengths first, measurement second), so ALE choosing
`measurement` is visibly not the authored first objective.
"""

import pytest
from django.db import DatabaseError

from apps.education import ale
from apps.education.models import LearningPreferences
from apps.education.tests import test_ale, test_director
from apps.quests.dad import select_next

answer, release = test_ale.answer, test_ale.release
NOW, catalog = (
    test_director.NOW,
    test_director.catalog,
)  # fixtures and helpers shared with their home modules

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

ADVENTURE = "measure-masts"


class World:
    def adventure_state(self, child, adventure):
        return {"mayStartNew": adventure.slug == ADVENTURE}


@pytest.fixture
def on(settings, catalog):
    settings.LAI_DAD_ENABLED = True
    settings.LAI_ALE_ENABLED = True


def select(child):
    return select_next(child, registry=None, world=World(), now=NOW)


def misses(give, child, code="measurement"):
    for _ in range(ale.REPEATED_MISTAKE_RUN):
        give(child, code, "INCORRECT")


def assert_authored(selection):
    assert selection.adventure_slug == ADVENTURE
    assert "AUTHORED_OBJECTIVE" in selection.reasons
    assert (selection.objective, selection.starting_hint_level) == ("comparing-lengths", None)


def test_m1_repeated_misses_give_ales_objective_and_hint_level_1(families, on, answer):
    misses(answer, families.a1)
    selection = select(families.a1)
    assert selection.adventure_slug == ADVENTURE
    assert "ALE_OBJECTIVE" in selection.reasons
    assert (selection.objective, selection.starting_hint_level) == ("measurement", 1)


def test_m2_adaptive_off_gives_the_authored_objective(families, on, answer):
    misses(answer, families.a1)
    LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
    assert_authored(select(families.a1))


def test_ale_off_gives_the_authored_objective(families, on, answer, settings):
    misses(answer, families.a1)
    settings.LAI_ALE_ENABLED = False
    assert_authored(select(families.a1))


def test_an_ale_database_error_gives_the_authored_objective(
    families,
    on,
    answer,
    monkeypatch,
):
    misses(answer, families.a1)

    def broken(*args, **kwargs):
        raise DatabaseError("x")

    monkeypatch.setattr(ale, "_load", broken)
    assert_authored(select(families.a1))


def test_a_siblings_evidence_never_changes_the_selection(families, on, answer):
    before = select(families.a1)
    misses(answer, families.a2)
    assert select(families.a1) == before
