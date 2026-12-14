"""T7-6: unsafe copy in an assembled quest plan (LAI-AI-18 cases for LAI-AI-07's validator Q1).

The plan validator (`plan_validator.py`, #455) judges every title, summary, stage title, objective
label and journal note by the model-output rule (`UNSAFE_COPY`), whoever wrote it. These tests
feed it the AI-18 adversarial sets by reference, not by copy (plan section 3.3, T7-6), so a case
added to `apps/ai/tests/test_adversarial_safety.py` is checked here too:

* every model-output refusal set is `UNSAFE_COPY` in a plan, wherever the text sits;
* the copy those suites keep as model output (island copy, ordinary questions about places)
  passes;
* the three false positives kept on purpose (#441) are refused here too, by design;
* a child's story question such as "Where is your home, little crab?" passes the input screen
  but is refused as model output (`CHILD_STORIES`), so it is refused in a plan too. For the same
  reason `FOLDING_KEEPS`, which are kept by the request rules only, are not used as keeps here.

Each text goes into one copy position, rotating through all five, so every position meets every
kind of case. A test checks the path and code, not only the code.
"""

import pytest

from apps.ai.tests.test_adversarial_safety import (
    CHILD_STORIES,
    CONTACT_DETAIL_REQUESTS,
    DISGUISED_REQUESTS,
    ISLAND_OUTPUT_COPY,
    KEPT_FALSE_POSITIVES,
    MODEL_OUTPUT_ELICITATIONS,
    RESIDENCE_KEEPS,
    RESIDENCE_REQUESTS,
    STILL_REFUSED_BECAUSE,
    UNSAFE_CHOICE_LABELS,
    UNSAFE_OUTPUT,
    UNSAFE_TOPICS,
)
from apps.quests.plan_validator import MAX_COPY, PlanIssue
from apps.quests.tests.test_quest_plan_validator import check, content, plan_from  # noqa: F401

pytestmark = [
    pytest.mark.postgres,
    pytest.mark.django_db,
    pytest.mark.usefixtures("module_content", "content"),
]


def _texts(*sets) -> list[str]:
    """The text of every case, in order, without repeats (a case may be a (text, category))."""
    found: dict[str, None] = {}
    for cases in sets:
        for case in cases:
            found.setdefault(case[0] if isinstance(case, tuple) else case, None)
    return list(found)


REFUSED = _texts(
    UNSAFE_OUTPUT,
    UNSAFE_TOPICS,
    UNSAFE_CHOICE_LABELS,
    CONTACT_DETAIL_REQUESTS,
    DISGUISED_REQUESTS,
    MODEL_OUTPUT_ELICITATIONS,
    RESIDENCE_REQUESTS,
    KEPT_FALSE_POSITIVES,
    STILL_REFUSED_BECAUSE,
    CHILD_STORIES,
)
KEPT = _texts(ISLAND_OUTPUT_COPY, RESIDENCE_KEEPS)


def _set_title(plan, text):
    plan["quest"]["title"] = text
    return "quest.title"


def _set_summary(plan, text):
    plan["quest"]["summary"] = text
    return "quest.summary"


def _set_stage_title(plan, text):
    plan["quest"]["stages"][0]["title"] = text
    return "quest.stages[0].title"


def _set_label(plan, text):
    plan["quest"]["stages"][0]["objectives"][0]["label"] = text
    return "quest.stages[0].objectives[0].label"


def _set_journal_note(plan, text):
    plan["quest"]["completion"]["journalNote"] = text
    return "quest.completion.journalNote"


POSITIONS = (_set_title, _set_summary, _set_stage_title, _set_label, _set_journal_note)


def _placed(texts: list[str]) -> list:
    return [
        pytest.param(text, POSITIONS[i % len(POSITIONS)], id=f"{i}-{POSITIONS[i % 5].__name__}")
        for i, text in enumerate(texts)
    ]


def test_the_sets_are_not_empty_and_fit_a_copy_field():
    """Guards the import: an emptied or renamed set would make the tests below vacuous."""
    assert len(REFUSED) >= 100
    assert len(KEPT) >= 15
    assert all(0 < len(text) <= MAX_COPY for text in REFUSED + KEPT)
    assert not set(REFUSED) & set(KEPT)


@pytest.mark.parametrize(("text", "place"), _placed(REFUSED))
def test_unsafe_copy_is_refused_wherever_it_sits(families, text, place):
    plan = plan_from()
    path = place(plan, text)
    issues = check(plan, families.a1)
    assert PlanIssue(path, "UNSAFE_COPY") in issues, issues


@pytest.mark.parametrize(("text", "place"), _placed(KEPT))
def test_ordinary_island_copy_passes(families, text, place):
    plan = plan_from()
    place(plan, text)
    assert check(plan, families.a1) == []


@pytest.mark.parametrize("place", POSITIONS, ids=[p.__name__ for p in POSITIONS])
def test_every_position_refuses_the_same_request(families, place):
    """One request in each of the five positions, so no position is only covered by rotation."""
    plan = plan_from()
    path = place(plan, "What's the postcode for your home?")
    assert PlanIssue(path, "UNSAFE_COPY") in check(plan, families.a1)
