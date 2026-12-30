"""DAD `dad.v0` (NGE-00 directive section 8): `validate_plan` and `select_next`.

Developed against deterministic doubles of the v0 ports (contract section 5.5): the registry, ALE
and WSE doubles here have exactly the v0 shapes. Real content export; Firepeak's puzzles seeded and
published for the mechanic cases (the Q1 test module's `content` fixture).
"""

from dataclasses import dataclass, field

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.catalog.models import Adventure
from apps.quests.dad import DAD_CODES, PlanFinding, ports, select_next, validate_plan
from apps.quests.dad import select as dad_select
from apps.quests.plan_validator import CODES as Q1_CODES
from apps.regions.models import AreaPuzzle

from . import test_quest_plan_validator as q1
from .test_quest_plan_validator import AREA, plan_from

try:  # LAI-10 (#538) moves the START rule into `lifecycle`; main still has it in the views.
    from apps.game_sessions.lifecycle import may_start_new
except ImportError:
    from apps.game_sessions.lifecycle_views import may_start_new

content = q1.content  # the Q1 module's content fixture, applied to every test below

pytestmark = [
    pytest.mark.postgres,
    pytest.mark.django_db,
    pytest.mark.usefixtures("module_content", "content"),
]

BANDS = ("SPROUT", "PATHFINDER", "EXPLORER")


# --- v0 port doubles ----------------------------------------------------------------------------


@dataclass(frozen=True)
class Interaction:
    commit: str
    jump: bool = False
    non_jump_equivalent: str | None = None


PANEL = Interaction("PANEL")


@dataclass(frozen=True)
class Definition:
    mechanic_id: str
    skill_codes: tuple[str, ...] = ()
    age_bands: tuple[str, ...] = BANDS
    difficulty_levels: dict = field(default_factory=lambda: {"levels": list(BANDS)})
    required_assets: dict = field(default_factory=dict)
    required_interactions: tuple = (PANEL,)


class Registry:
    def __init__(self, *definitions):
        self.definitions = {d.mechanic_id: d for d in definitions}

    def registry(self):
        return list(self.definitions.values())

    def definition(self, mechanic_id):
        if mechanic_id not in self.definitions:
            raise LookupError(mechanic_id)
        return self.definitions[mechanic_id]


class Assets:
    def __init__(self, count):
        self.count = count

    def approved_count(self, region_id, role):
        return self.count


class Navigation:
    def __init__(self, blocked=()):
        self.blocked = set(blocked)

    def place_reachable(self, slug):
        return slug not in self.blocked

    def area_reachable(self, region_id):
        return region_id not in self.blocked


class Learning:
    def __init__(self, source, objective=None, difficulty="EASY", hint=0):
        self.source, self.objective, self.difficulty, self.hint = (
            source,
            objective,
            difficulty,
            hint,
        )
        self.requests = []

    def recommend(self, child, request):
        self.requests.append(request)
        objective = self.objective or (request["objectives"] or [None])[0]
        return {
            "contract": "ale.v0",
            "source": self.source,
            "recommendation": {
                "objective": objective,
                "difficulty": self.difficulty,
                "startingHintLevel": self.hint,
            },
        }


class World:
    """`wse.v0` `adventure_state`: only the listed slugs may start (None: all may)."""

    def __init__(self, startable=None):
        self.startable = startable

    def adventure_state(self, child, adventure):
        return {"mayStartNew": self.startable is None or adventure.slug in self.startable}


# --- validate_plan ------------------------------------------------------------------------------


def mechanic_plan():
    puzzle = AreaPuzzle.objects.filter(region__region_id=AREA).order_by("sort_order")[0]
    plan = plan_from(
        "the-volcano-awakens",
        mechanics=[{"kind": puzzle.kind, "regionId": AREA, "puzzleId": puzzle.puzzle_id}],
    )
    return plan, f"puzzle:{puzzle.kind}"


def check(plan, child, **ports):
    ports.setdefault("assets", Assets(0))
    return validate_plan(plan, child=child, **ports)


class TestValidatePlan:
    def test_codes_extend_q1_and_are_closed(self):
        assert DAD_CODES[: len(Q1_CODES)] == Q1_CODES
        assert len(DAD_CODES) == len(set(DAD_CODES)) == len(Q1_CODES) + 4

    def test_an_authored_plan_without_mechanics_passes_with_no_registry(self, families):
        assert check(plan_from(), families.a1, registry=None) == []

    def test_a_registered_mechanic_passes(self, families):
        plan, mid = mechanic_plan()
        assert check(plan, families.a1, registry=Registry(Definition(mid))) == []

    def test_q1_findings_come_through(self, families):
        plan = plan_from()
        stages = plan["quest"]["stages"]
        stages[1]["nextStageId"], stages[1]["branches"] = stages[1]["id"], []  # a trap
        assert PlanFinding("quest.stages[1]", "UNREACHABLE") in check(
            plan, families.a1, registry=None
        )

    def test_no_registry_fails_closed(self, families):
        plan, _ = mechanic_plan()
        assert check(plan, families.a1, registry=None) == [
            PlanFinding("mechanics[0].kind", "MECHANIC_NOT_APPROVED")
        ]

    def test_a_kind_missing_from_the_registry(self, families):
        plan, _ = mechanic_plan()
        assert check(plan, families.a1, registry=Registry(Definition("puzzle:OTHER"))) == [
            PlanFinding("mechanics[0].kind", "MECHANIC_NOT_APPROVED")
        ]

    @pytest.mark.parametrize(
        "overrides",
        [
            {"age_bands": ("EXPLORER",)},
            {"difficulty_levels": {"levels": ["SPROUT", "EXPLORER"]}},
        ],
    )
    def test_difficulty_outside_the_band(self, families, overrides):
        plan, mid = mechanic_plan()
        registry = Registry(Definition(mid, **overrides))
        assert check(plan, families.a1, registry=registry) == [
            PlanFinding("mechanics[0]", "DIFFICULTY_OUT_OF_BAND")
        ]

    @pytest.mark.parametrize(
        "interactions, refused",
        [
            ((Interaction("LAND", True, None), PANEL), True),
            ((Interaction("LAND", True, "PANEL"),), True),  # no ground route at all
            ((Interaction("LAND", True, "STOMP"), PANEL), True),  # equivalent not registered
            ((Interaction("LAND", True, "PANEL"), PANEL), False),
            ((PANEL,), False),
        ],
    )
    def test_jump_only_objectives(self, families, interactions, refused):
        plan, mid = mechanic_plan()
        registry = Registry(Definition(mid, required_interactions=interactions))
        findings = check(plan, families.a1, registry=registry)
        assert (PlanFinding("mechanics[0]", "JUMP_ONLY_OBJECTIVE") in findings) is refused
        assert all(f.code == "JUMP_ONLY_OBJECTIVE" for f in findings)

    @pytest.mark.parametrize("have, refused", [(1, True), (2, False)])
    def test_assets(self, families, have, refused):
        plan, mid = mechanic_plan()
        registry = Registry(Definition(mid, required_assets={"prop": {"count": 2}}))
        findings = check(plan, families.a1, registry=registry, assets=Assets(have))
        assert findings == ([PlanFinding("mechanics[0]", "ASSET_MISSING")] if refused else [])

    def test_the_real_catalog_assets_refuse_a_slot_nothing_fills(self, families):
        plan, mid = mechanic_plan()
        registry = Registry(Definition(mid, required_assets={"no-such-kind": {"count": 1}}))
        findings = validate_plan(plan, child=families.a1, registry=registry)
        assert findings == [PlanFinding("mechanics[0]", "ASSET_MISSING")]

    def test_no_asset_port_fails_closed(self, families):
        plan, mid = mechanic_plan()
        findings = check(plan, families.a1, registry=Registry(Definition(mid)), assets=None)
        assert findings == [PlanFinding("mechanics[0]", "ASSET_MISSING")]

    def test_unreachable_destinations_from_a_route_port(self, families):
        plan, mid = mechanic_plan()
        places = {
            o["locationSlug"]
            for s in plan["quest"]["stages"]
            for o in s["objectives"]
            if "locationSlug" in o
        }
        navigation = Navigation(blocked={AREA, *places})
        findings = check(
            plan, families.a1, registry=Registry(Definition(mid)), navigation=navigation
        )
        assert PlanFinding("mechanics[0].regionId", "DESTINATION_UNREACHABLE") in findings
        assert {f.code for f in findings} == {"DESTINATION_UNREACHABLE"}

    def test_a_band_start_check(self):
        assert validate_plan(plan_from(), band="PATHFINDER", registry=None, assets=Assets(0)) == []

    def test_never_raises_on_junk(self, families):
        for junk in (None, [], "plan", {"mechanics": "x"}, {"mechanics": [1, {"kind": 3}]}):
            findings = validate_plan(junk, child=families.a1, registry=None, assets=Assets(0))
            assert findings and all(f.code in DAD_CODES for f in findings)


# --- select_next --------------------------------------------------------------------------------


@pytest.fixture
def dad_on(settings):
    settings.LAI_DAD_ENABLED = True


def ranked_slugs(child):
    return [candidate.slug for candidate, _ in dad_select._ranking(child, None)]


class TestSelectNext:
    def test_the_flag_is_off_by_default(self, settings):
        """The code default, whatever the environment sets (LAI_DAD_ENABLED absent)."""
        from apps.quests.dad.flags import dad_enabled

        if hasattr(settings, "LAI_DAD_ENABLED"):
            del settings.LAI_DAD_ENABLED
        assert dad_enabled() is False

    def test_off_selects_nothing_and_reads_nothing(self, families, settings):
        settings.LAI_DAD_ENABLED = False  # pinned, so it holds in every section 12 mode
        with CaptureQueriesContext(connection) as queries:
            selection = select_next(families.a1)
        assert selection.as_dict() == {
            "contract": "dad.v0",
            "source": "FALLBACK",
            "adventure": None,
            "objective": None,
            "difficulty": None,
            "mechanicId": None,
            "startingHintLevel": None,
            "reasons": ["DISABLED"],
        }
        assert len(queries) == 0

    def test_never_selects_an_adventure_the_entry_gate_refuses(self, families, dad_on):
        """The unlock rule: the real START rule decides, whatever the ranking says."""
        for child in (families.a1, families.a2, families.b1):
            selection = select_next(child, learning=None, registry=None)
            assert selection.source == "DETERMINISTIC"
            assert selection.adventure_slug is not None
            adventure = Adventure.objects.get(slug=selection.adventure_slug)
            assert may_start_new(child, adventure)
            refused = [
                slug
                for slug in ranked_slugs(child)
                if not may_start_new(child, Adventure.objects.get(slug=slug))
            ]
            assert selection.adventure_slug not in refused

    def test_skips_to_the_next_ranked_when_the_top_one_may_not_start(self, families, dad_on):
        child = families.a1
        top, second = ranked_slugs(child)[:2]
        first = select_next(child, learning=None, registry=None, world=World())
        assert first.adventure_slug == top
        others = set(ranked_slugs(child)) - {top}
        skipped = select_next(child, learning=None, registry=None, world=World(others))
        assert skipped.adventure_slug == second

    def test_nothing_startable(self, families, dad_on):
        selection = select_next(families.a1, learning=None, registry=None, world=World(set()))
        assert (selection.adventure_slug, selection.reasons) == (None, ("NO_ELIGIBLE_ADVENTURE",))

    def test_context_restricts_and_excludes(self, families, dad_on):
        child = families.a1
        top = ranked_slugs(child)[0]
        assert (
            select_next(
                child, {"exclude": [top]}, learning=None, registry=None, world=World()
            ).adventure_slug
            != top
        )
        island = (
            Adventure.objects.select_related("location__world").get(slug=top).location.world.slug
        )
        restricted = select_next(
            child, {"worldSlug": island}, learning=None, registry=None, world=World()
        )
        chosen = Adventure.objects.select_related("location__world").get(
            slug=restricted.adventure_slug
        )
        assert chosen.location.world.slug == island
        nowhere = select_next(child, {"worldSlug": "no-such-island"}, learning=None, registry=None)
        assert nowhere.reasons == ("NO_ELIGIBLE_ADVENTURE",)

    def test_ale_picks_the_objective_when_it_answered(self, families, dad_on):
        child = families.a1
        base = select_next(child, learning=None, registry=None, world=World())
        objectives = list(dad_select._ranking(child, None)[0][0].objective_ids)
        if len(objectives) < 2:
            pytest.skip("the top adventure has one objective in this export")
        learning = Learning("ENGINE", objective=objectives[1], difficulty="HARD")
        chosen = select_next(child, learning=learning, registry=None, world=World())
        assert chosen.adventure_slug == base.adventure_slug
        assert (chosen.objective, chosen.difficulty) == (objectives[1], "HARD")
        assert "ALE_OBJECTIVE" in chosen.reasons
        assert learning.requests == [{"objectives": objectives, "mechanics": []}]

    @pytest.mark.parametrize(
        "learning",
        [None, Learning("FALLBACK"), Learning("ENGINE", objective="not-in-this-adventure")],
    )
    def test_otherwise_the_first_authored_objective(self, families, dad_on, learning):
        child = families.a1
        selection = select_next(child, learning=learning, registry=None, world=World())
        first = dad_select._ranking(child, None)[0][0].objective_ids
        assert selection.objective == (first[0] if first else None)
        assert selection.difficulty is None
        assert selection.starting_hint_level is None
        assert "ALE_OBJECTIVE" not in selection.reasons

    @pytest.mark.parametrize(
        "hint, carried", [(0, 0), (1, 1), (2, None), ("1", None), (True, None)]
    )
    def test_ales_starting_hint_level_is_carried_never_raised(
        self, families, dad_on, hint, carried
    ):
        learning = Learning("ENGINE", hint=hint)
        selection = select_next(families.a1, learning=learning, registry=None, world=World())
        assert "ALE_OBJECTIVE" in selection.reasons
        assert selection.starting_hint_level == carried
        assert selection.as_dict()["startingHintLevel"] == carried

    def test_a_registered_mechanic_for_the_objective(self, families, dad_on):
        child = families.a1
        objective = select_next(child, learning=None, registry=None, world=World()).objective
        assert objective is not None
        registry = Registry(
            Definition("puzzle:Z_LAST", skill_codes=(objective,)),
            Definition("puzzle:B_GOOD", skill_codes=(objective,)),
            Definition(
                "puzzle:A_JUMP_ONLY",
                skill_codes=(objective,),
                required_interactions=(Interaction("LAND", True, None),),
            ),
            Definition("puzzle:A_OTHER_BAND", skill_codes=(objective,), age_bands=("SPROUT",)),
            Definition("puzzle:A_OTHER_SKILL", skill_codes=("something-else",)),
            Definition("challenge:A_FLAG_ONLY", skill_codes=(objective,)),  # N10
            Definition("step:a-flag-only", skill_codes=(objective,)),  # N10
        )
        selection = select_next(child, learning=None, registry=registry, world=World())
        assert selection.mechanic_id == "puzzle:B_GOOD"
        assert "MECHANIC_REGISTERED" in selection.reasons
        none = select_next(child, learning=None, registry=Registry(), world=World())
        assert none.mechanic_id is None and "NO_MECHANIC" in none.reasons

    def test_deterministic_and_read_only(self, families, dad_on):
        child = families.a1
        with CaptureQueriesContext(connection) as queries:
            first = select_next(child, learning=None, registry=None)
            second = select_next(child, learning=None, registry=None)
        assert first == second
        writes = [
            q["sql"]
            for q in queries.captured_queries
            if q["sql"].lstrip().upper().startswith(("INSERT", "UPDATE", "DELETE"))
        ]
        assert writes == []


# --- wse.v0 wiring --------------------------------------------------------------------------------


def wse_view(places=(), regions=()):
    """A `wse.v0` `world_state` view (contract section 5.2; `tests/contracts/wse-v0.json` shape)."""
    return {
        "contract": "wse.v0",
        "source": "FALLBACK",
        "schemaVersion": 1,
        "changeKeys": [],
        "placeCheckpoints": {},
        "unlocks": {"places": list(places), "regions": list(regions)},
    }


class FakeWseModule:
    """Stands in for the `apps.game_sessions.wse` module: `world_state` and `adventure_state`."""

    def __init__(self, view, may_start=True):
        self.view, self.may_start, self.calls = view, may_start, []

    def world_state(self, child):
        self.calls.append(("world_state", child.pk))
        return self.view

    def adventure_state(self, child, adventure):
        self.calls.append(("adventure_state", adventure.slug))
        return {"contract": "wse.v0", "mayStartNew": self.may_start}


@pytest.fixture
def with_wse(monkeypatch):
    def install(module):
        real = ports.importlib.import_module

        def fake(path):
            if path == "apps.game_sessions.wse":
                return module
            return real(path)

        monkeypatch.setattr(ports.importlib, "import_module", fake)
        return module

    return install


class TestWsePorts:
    def test_the_defaults_are_the_published_modules(self, families, settings):
        """W-2 and W-3: DAD imports only the engines' published modules."""
        from apps.education import ale
        from apps.game_sessions import wse
        from apps.regions import mechanics

        assert ports.default_world_state() is wse
        assert ports.default_learning_engine() is ale
        settings.LAI_EML_ENABLED = True
        assert ports.default_registry() is mechanics
        settings.LAI_EML_ENABLED = False
        assert ports.default_registry() is None
        assert isinstance(ports.default_navigation(families.a1), ports.WseNavigation)
        assert ports.default_navigation(None) is None

    def test_wse_navigation_reads_the_unlocks(self):
        nav = ports.WseNavigation(wse_view(places=["harbor"], regions=["cove"]))
        assert nav.place_reachable("harbor") and not nav.place_reachable("castle")
        assert nav.area_reachable("cove") and not nav.area_reachable("firepeak-volcano")
        junk = ports.WseNavigation({"unlocks": {"places": [3, None], "regions": "x"}})
        assert not junk.place_reachable("3") and not junk.area_reachable("x")

    def test_with_wse_a_child_plan_is_checked_against_its_unlocks(self, families, with_wse):
        plan, mid = mechanic_plan()
        places = {
            o["locationSlug"]
            for s in plan["quest"]["stages"]
            for o in s["objectives"]
            if "locationSlug" in o
        }
        wse = with_wse(FakeWseModule(wse_view(places=places, regions=[])))
        findings = check(plan, families.a1, registry=Registry(Definition(mid)))
        assert findings == [PlanFinding("mechanics[0].regionId", "DESTINATION_UNREACHABLE")]
        assert wse.calls == [("world_state", families.a1.pk)]  # read once per plan
        wse.view = wse_view(places=places, regions=[AREA])
        assert check(plan, families.a1, registry=Registry(Definition(mid))) == []

    def test_a_band_start_plan_never_reads_wse(self, with_wse):
        wse = with_wse(FakeWseModule(wse_view()))
        assert validate_plan(plan_from(), band="PATHFINDER", registry=None, assets=Assets(0)) == []
        assert wse.calls == []

    def test_select_next_asks_wse_for_may_start_new(self, families, dad_on, with_wse):
        wse = with_wse(FakeWseModule(wse_view(), may_start=False))
        selection = select_next(families.a1, learning=None, registry=None)
        assert selection.reasons == ("NO_ELIGIBLE_ADVENTURE",)
        assert wse.calls and all(kind == "adventure_state" for kind, _ in wse.calls)
        wse.may_start = True
        assert select_next(families.a1, learning=None, registry=None).adventure_slug


class DisabledRegistry:
    """eml.v0 with `LAI_EML_ENABLED` off: every call raises `MechanicsDisabled` (a LookupError)."""

    def registry(self):
        raise LookupError("MechanicsDisabled")

    def definition(self, mechanic_id):
        raise LookupError("MechanicsDisabled")


def test_a_disabled_registry_gives_no_mechanic_and_refuses_plan_mechanics(families, dad_on):
    selection = select_next(families.a1, learning=None, registry=DisabledRegistry(), world=World())
    assert selection.mechanic_id is None and "NO_MECHANIC" in selection.reasons
    plan, _mid = mechanic_plan()
    findings = check(plan, families.a1, registry=DisabledRegistry())
    assert PlanFinding("mechanics[0].kind", "MECHANIC_NOT_APPROVED") in findings
