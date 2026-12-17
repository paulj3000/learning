"""`tests/contracts/dad-v0.json`: the dad.v0 selection body, case by case (W-6)."""

import json
from pathlib import Path

import pytest

from apps.education.tests import test_director
from apps.quests.dad import select_next

catalog = test_director.catalog  # the director tests' catalog fixture

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

VECTORS = json.loads(
    (Path(__file__).resolve().parents[4] / "tests/contracts/dad-v0.json").read_text()
)


class World:
    def __init__(self, startable):
        self.startable = startable

    def adventure_state(self, child, adventure):
        return {"mayStartNew": self.startable is None or adventure.slug in self.startable}


class Learning:
    def __init__(self, recommendation):
        self.recommendation = recommendation

    def recommend(self, child, request):
        r = self.recommendation
        return {
            "contract": "ale.v0",
            "source": r["source"],
            "recommendation": {k: r[k] for k in ("objective", "difficulty", "startingHintLevel")},
        }

    def learner_state(self, child):
        return {"contract": "ale.v0", "adaptiveEnabled": True}


def test_the_vectors_name_the_contract():
    assert (VECTORS["contract"], VECTORS["version"]) == ("dad.v0", 0)


@pytest.mark.parametrize("case", VECTORS["cases"], ids=lambda c: c["name"])
def test_each_case(case, catalog, families, settings):
    given = case["given"]
    settings.LAI_DAD_ENABLED = given["dadEnabled"]
    learning = Learning(given["ale"]) if given["ale"] else None
    selection = select_next(
        families.a1,
        learning=learning,
        registry=None,
        world=World(given["startable"]),
        now=test_director.NOW,
    )
    assert selection.as_dict() == case["expect"]
