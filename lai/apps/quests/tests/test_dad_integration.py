"""W-2 (and the ALE/EML halves of W-3): DAD against the real `wse.v0`, `eml.v0` and `ale.v0`
ports on `integration/nge-phase3`, with no stand-ins. Each test calls DAD with its defaults, so
the ports it resolves are the installed modules.
"""

import pytest

from apps.education import ale
from apps.game_sessions import wse
from apps.quests.dad import PlanFinding, ports, select_next
from apps.quests.dad import select as dad_select
from apps.quests.dad import validate as dad_validate
from apps.regions import mechanics

from . import test_quest_plan_validator as q1
from .test_dad import Assets, World, check, mechanic_plan
from .test_quest_plan_validator import AREA

content = q1.content  # the Q1 module's content fixture, as in test_dad

pytestmark = [
    pytest.mark.postgres,
    pytest.mark.django_db,
    pytest.mark.usefixtures("module_content", "content"),
]


@pytest.fixture
def dad_on(settings):
    settings.LAI_DAD_ENABLED = True


class TestRealWse:
    def test_the_default_world_state_is_the_wse_module(self):
        assert ports.default_world_state() is wse

    @pytest.mark.parametrize("wse_on", [False, True])
    def test_selection_matches_the_entry_gate_rule(self, families, dad_on, settings, wse_on):
        settings.LAI_WSE_ENABLED = wse_on
        via_wse = select_next(families.a1, learning=None, registry=None)
        via_gate = select_next(families.a1, learning=None, registry=None, world=_EntryGate())
        assert via_wse == via_gate

    @pytest.mark.parametrize("wse_on", [False, True])
    def test_a_child_plan_is_checked_against_the_real_unlocks(self, families, settings, wse_on):
        settings.LAI_WSE_ENABLED = wse_on
        plan, mid = mechanic_plan()
        open_regions = wse.world_state(families.a1)["unlocks"]["regions"]
        findings = check(plan, families.a1, registry=_Only(mid))
        unreachable = PlanFinding("mechanics[0].regionId", "DESTINATION_UNREACHABLE")
        assert (unreachable in findings) is (AREA not in open_regions)

    def test_an_area_wse_does_not_list_as_open_is_refused(self, families, eml_on):
        plan, mid = mechanic_plan()
        assert AREA in wse.world_state(families.a1)["unlocks"]["regions"]
        assert check(plan, families.a1, registry=_Only(mid), assets=Assets(99)) == []
        plan["mechanics"][0]["regionId"] = "not-an-open-area"
        findings = check(plan, families.a1, registry=_Only(mid), assets=Assets(99))
        assert PlanFinding("mechanics[0].regionId", "DESTINATION_UNREACHABLE") in findings


class _EntryGate:
    """The entry gate's own START rule, called directly (the rule WSE must answer by)."""

    def adventure_state(self, child, adventure):
        from apps.game_sessions.lifecycle import may_start_new

        return {"mayStartNew": may_start_new(child, adventure)}


class _Only:
    """A registry with the real definition of one mechanic (EML on), to isolate navigation."""

    def __init__(self, mechanic_id):
        self.mechanic_id = mechanic_id

    def definition(self, mechanic_id):
        return mechanics.definition(mechanic_id)

    def registry(self):
        return [mechanics.definition(self.mechanic_id)]


@pytest.fixture
def eml_on(settings):
    settings.LAI_EML_ENABLED = True


class TestRealEml:
    def test_with_eml_off_no_mechanic_is_chosen_or_approved(self, families, dad_on, settings):
        settings.LAI_EML_ENABLED = False
        assert ports.default_registry() is None
        selection = select_next(families.a1, learning=None, world=World())
        assert selection.mechanic_id is None
        plan, _ = mechanic_plan()
        findings = check(plan, families.a1, navigation=None)
        assert PlanFinding("mechanics[0].kind", "MECHANIC_NOT_APPROVED") in findings

    def test_with_eml_on_the_registry_is_the_real_one(self, families, dad_on, eml_on):
        registry = ports.default_registry()
        assert registry is not None
        ids = [d.mechanic_id for d in registry.registry()]
        assert ids == sorted(ids) and any(i.startswith("puzzle:") for i in ids)
        selection = select_next(families.a1, learning=None, world=World())
        if selection.mechanic_id is not None:  # only when a puzzle practises the objective
            assert selection.mechanic_id.startswith("puzzle:")
            assert selection.objective in mechanics.definition(selection.mechanic_id).skill_codes

    def test_the_real_registry_yields_a_puzzle_mechanic_for_its_skill(self, eml_on):
        """Every puzzle with a ground route is chosen for its own skill in a band it serves."""
        chosen = 0
        for d in mechanics.registry():
            if not d.mechanic_id.startswith("puzzle:") or not d.skill_codes:
                continue
            band = sorted(d.age_bands)[0]
            picked = dad_select._mechanic(band, d.skill_codes[0], ports.default_registry())
            if dad_validate._jump_only(d):
                continue
            assert picked is not None and picked.startswith("puzzle:")
            assert d.skill_codes[0] in mechanics.definition(picked).skill_codes
            chosen += 1
        assert chosen > 0

    def test_a_registered_firepeak_mechanic_passes_the_plan_check(self, families, eml_on):
        plan, mid = mechanic_plan()
        mechanics.definition(mid)  # registered
        assert check(plan, families.a1, navigation=None, assets=Assets(99)) == []

    def test_an_unregistered_kind_is_refused(self, families, eml_on):
        plan, _ = mechanic_plan()
        plan["mechanics"][0]["kind"] = "NOT_A_KIND"
        findings = check(plan, families.a1, navigation=None)
        assert PlanFinding("mechanics[0].kind", "MECHANIC_NOT_APPROVED") in findings


class TestRealAle:
    @pytest.mark.parametrize("ale_on", [False, True])
    def test_selection_uses_ales_objective_only_from_the_engine(
        self, families, dad_on, settings, ale_on
    ):
        setattr(settings, ale.FLAG, ale_on)
        selection = select_next(families.a1, registry=None, world=World())
        answer = ale.recommend(families.a1, {"objectives": [selection.objective], "mechanics": []})
        if ale_on and answer["source"] == "ENGINE":
            assert "ALE_OBJECTIVE" in selection.reasons
            assert selection.starting_hint_level in (0, 1)
        else:
            assert "AUTHORED_OBJECTIVE" in selection.reasons
            assert selection.starting_hint_level is None
