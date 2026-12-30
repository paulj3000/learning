"""DAD `select_next` follows the parent's adaptive setting exactly as the director does (N3; B1 of
LAI-14's review of #533).

DAD reads the director's one ranking (`director.ranked_candidates`), so there is no copy that can
miss a guard. Uses the director tests' small catalog: with mastery on, the ranking is
add-shells, measure-masts, count-crates; with adaptive play off it is the fixed, title-ordered
add-shells, count-crates, measure-masts.
"""

import pytest

from apps.education import director
from apps.education.models import LearningPreferences, SkillProgress
from apps.education.tests import test_director
from apps.quests.dad import select as dad_select
from apps.quests.dad import select_next

NOW, progress = test_director.NOW, test_director.progress
catalog = test_director.catalog  # fixtures and helpers shared with their home modules

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

ON = ["add-shells", "measure-masts", "count-crates"]
OFF = ["add-shells", "count-crates", "measure-masts"]


class World:
    def __init__(self, startable=None):
        self.startable = startable

    def adventure_state(self, child, adventure):
        return {"mayStartNew": self.startable is None or adventure.slug in self.startable}


@pytest.fixture
def dad_on(settings):
    settings.LAI_DAD_ENABLED = True


def dad_order(child):
    """DAD's full ranking, cut to the director's three suggestions for comparison."""
    return [candidate.slug for candidate, _ in dad_select._ranking(child, NOW)][
        : director.MAX_SUGGESTIONS
    ]


def director_order(child):
    return [
        s["adventureSlug"] for s in director.next_learning_activity(child, now=NOW)["suggestions"]
    ]


def choose(child, startable=None):
    return select_next(
        child, learning=None, registry=None, world=World(startable), now=NOW
    ).adventure_slug


@pytest.mark.parametrize("adaptive, expected", [(True, ON), (False, OFF)])
def test_dad_ranks_exactly_as_the_director(catalog, families, dad_on, adaptive, expected):
    progress(families.a1, "counting-sets", exposure=3, independent=3, streak=3)
    LearningPreferences.objects.create(child=families.a1, adaptive_enabled=adaptive)
    assert dad_order(families.a1) == director_order(families.a1) == expected


@pytest.mark.parametrize("adaptive, second", [(True, "measure-masts"), (False, "count-crates")])
def test_dads_choice_follows_the_parent_setting(catalog, families, dad_on, adaptive, second):
    """The top one may not start, so the second decides: it differs only by the setting."""
    progress(families.a1, "counting-sets", exposure=3, independent=3, streak=3)
    LearningPreferences.objects.create(child=families.a1, adaptive_enabled=adaptive)
    assert choose(families.a1) == "add-shells"
    assert choose(families.a1, {"measure-masts", "count-crates"}) == second


def test_off_is_the_same_fixed_order_whatever_the_mastery(catalog, families, dad_on):
    LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
    progress(families.a1, "counting-sets", exposure=3, independent=3, streak=3)
    with_mastery = (dad_order(families.a1), choose(families.a1, {"measure-masts", "count-crates"}))
    SkillProgress.objects.filter(child=families.a1).delete()
    without = (dad_order(families.a1), choose(families.a1, {"measure-masts", "count-crates"}))
    assert with_mastery == without == (OFF, "count-crates")


def test_a_siblings_setting_never_changes_this_childs_choice(catalog, families, dad_on):
    progress(families.a1, "counting-sets", exposure=3, independent=3, streak=3)
    before = (dad_order(families.a1), choose(families.a1, {"measure-masts", "count-crates"}))
    LearningPreferences.objects.create(child=families.a2, adaptive_enabled=False)
    assert (
        dad_order(families.a1),
        choose(families.a1, {"measure-masts", "count-crates"}),
    ) == before
