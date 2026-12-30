"""Validator Q1 for assembled quest plans (LAI-AI-07; plan tests T7-1 and T7-2; OD-29, OD-31).

T7-1: one test per refused case in plan section 3.2, each with its issue path and code.
T7-2: a plan built from authored parts passes, and the existing quest engine runs it to completion.
Real content export; Firepeak's puzzles seeded and published for the mechanic cases.
"""

import copy

import pytest

from apps.catalog.models import Adventure, Location, Quest
from apps.core.content_status import ContentStatus
from apps.quests import engine
from apps.quests.plan_validator import (
    CODES,
    PlanIssue,
    current_catalog_version,
    validate_band_plan,
    validate_quest_plan,
)
from apps.regions.models import AreaPuzzle, WorldRegion

pytestmark = [
    pytest.mark.postgres,
    pytest.mark.django_db,
    pytest.mark.usefixtures("module_content"),
]

BASE = "light-the-harbor"
SEED = "0123456789abcdef"
AREA = "firepeak-volcano"


@pytest.fixture
def content():
    from apps.catalog.importer import import_content
    from apps.regions.firepeak_seed import seed_firepeak

    import_content()
    seed_firepeak()
    WorldRegion.objects.filter(region_id="firepeak-volcano").update(status=ContentStatus.PUBLISHED)
    AreaPuzzle.objects.filter(region__region_id="firepeak-volcano").update(
        status=ContentStatus.PUBLISHED
    )
    return current_catalog_version()


def with_solve(plan):
    """The base quest's repair stage as the SOLVE it was before OD-39 (now a BUILD on the world
    change every variant records), so the validator's SOLVE checks keep a real adventure."""
    plan["quest"]["stages"][1]["objectives"][0] = {
        "id": "lighthouse-solve",
        "kind": "SOLVE",
        "adventureSlug": "the-dark-lighthouse-groups",
        "label": "Power up the machine inside the lighthouse",
    }
    return plan


def plan_from(quest_id=BASE, **extra):
    """A plan that reuses an authored quest unchanged, less its authored consequences."""
    source = copy.deepcopy(Quest.objects.get(slug=quest_id).source)
    source["completion"] = {"journalNote": source["completion"]["journalNote"]}
    for stage in source["stages"]:
        stage.pop("worldChanges", None)
    return {
        "schema": "lai.quest-plan",
        "version": 1,
        "seed": SEED,
        "catalogVersion": current_catalog_version(),
        "baseQuestId": quest_id,
        "mechanics": [],
        "quest": source,
        **extra,
    }


def check(plan, child, version=None):
    return validate_quest_plan(plan, child, version or current_catalog_version())


def codes(issues):
    return {issue.code for issue in issues}


def has(issues, path, code):
    assert PlanIssue(path, code) in issues, issues


# --- T7-2: a plan from authored parts --------------------------------------------------------


class TestAValidPlan:
    def test_a_plan_from_authored_parts_passes(self, content, families):
        assert check(plan_from(), families.a1) == []

    def test_the_quest_engine_runs_it_to_completion(self, content, families):
        plan = plan_from()
        assert check(plan, families.a1) == []
        quest = plan["quest"]
        context = engine.QuestContext(
            world_change_keys=frozenset({"CLOCKWORK_LIGHTHOUSE_FIXED"}),
            completed_adventure_slugs=frozenset({"the-dark-lighthouse-groups"}),
            npc_memory_flags=frozenset({("harbor-master", "heardAboutLighthouse")}),
        )
        result = engine.advance_quest(
            quest["stages"],
            quest["completion"],
            engine.start_state(quest["entryStageId"]),
            context,
        )
        assert result.just_completed and result.state.status == "COMPLETED"
        assert result.world_changes == ()  # the plan itself writes nothing

    def test_reordered_and_relabelled_authored_parts_pass(self, content, families):
        plan = plan_from()
        stage = plan["quest"]["stages"][0]
        stage["title"] = "Say hello at the docks"
        stage["objectives"][0]["label"] = "Say hello to the Harbor Master"
        stage["objectives"][0]["id"] = "plan-talk"
        assert check(plan, families.a1) == []

    def test_a_published_mechanic_bound_to_a_build_objective_passes(self, content, families):
        puzzle = AreaPuzzle.objects.filter(region__region_id=AREA).order_by("sort_order")[0]
        plan = plan_from(
            "the-volcano-awakens",
            mechanics=[{"kind": puzzle.kind, "regionId": AREA, "puzzleId": puzzle.puzzle_id}],
        )
        assert check(plan, families.a1) == []

    def test_every_code_is_closed(self):
        assert len(CODES) == len(set(CODES)) == 12


# --- T7-1: each refused case ---------------------------------------------------------------


class TestShapeAndProvenance:
    @pytest.mark.parametrize("raw", [None, [], "plan", 1])
    def test_not_an_object(self, families, raw):
        assert check(raw, families.a1, "v") == [PlanIssue("", "SHAPE")]

    def test_an_unknown_top_level_key(self, content, families):
        has(check(plan_from(note="hi"), families.a1), "note", "SHAPE")

    def test_a_bad_seed_or_version(self, content, families):
        issues = check(plan_from(seed="not-hex", version=2), families.a1)
        has(issues, "seed", "SHAPE")
        has(issues, "schema", "SHAPE")

    def test_a_stale_catalog(self, content, families):
        has(check(plan_from(catalogVersion="old"), families.a1), "catalogVersion", "STALE_CATALOG")

    def test_an_unknown_base_quest(self, content, families):
        has(
            check(plan_from(baseQuestId="nope"), families.a1),
            "baseQuestId",
            "BASE_QUEST_UNAVAILABLE",
        )

    def test_an_inactive_base_quest(self, content, families):
        Quest.objects.filter(slug=BASE).update(active=False)
        has(check(plan_from(), families.a1), "baseQuestId", "BASE_QUEST_UNAVAILABLE")

    def test_a_quest_id_other_than_the_base(self, content, families):
        plan = plan_from()
        plan["quest"]["id"] = "brand-new-quest"
        has(check(plan, families.a1), "quest.id", "BASE_QUEST_UNAVAILABLE")

    def test_changed_prerequisites(self, content, families):
        plan = plan_from()
        plan["quest"]["prerequisites"] = []
        has(check(plan, families.a1), "quest.prerequisites", "BASE_QUEST_UNAVAILABLE")


class TestAgeBands:
    def test_a_band_the_base_quest_lacks(self, content, families):
        plan = plan_from("repair-the-bridge")  # PATHFINDER and EXPLORER
        plan["quest"]["ageBands"] = ["SPROUT", "PATHFINDER"]
        has(check(plan, families.a1), "quest.ageBands", "AGE_BAND")

    def test_bands_that_exclude_the_child(self, content, families):
        plan = plan_from()
        plan["quest"]["ageBands"] = ["EXPLORER"]
        has(check(plan, families.a1), "quest.ageBands", "AGE_BAND")

    def test_a_base_quest_not_for_the_childs_band(self, content, families):
        has(
            check(plan_from("restore-the-great-storybook-sprouts"), families.a1),
            "baseQuestId",
            "BASE_QUEST_UNAVAILABLE",
        )


class TestObjectives:
    def test_an_unprovable_kind(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["objectives"][0]["kind"] = "HELP_NPC"
        has(check(plan, families.a1), "quest.stages[0].objectives[0].kind", "UNPROVABLE_OBJECTIVE")

    @pytest.mark.parametrize(
        ("field", "value"),
        [
            ("npcId", "invented-npc"),
            ("memoryFlag", "inventedFlag"),
        ],
    )
    def test_an_invented_reference(self, content, families, field, value):
        plan = plan_from()
        plan["quest"]["stages"][0]["objectives"][0][field] = value
        has(check(plan, families.a1), "quest.stages[0].objectives[0]", "NOT_AUTHORED")

    def test_an_invented_world_change_key(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][2]["objectives"][0]["changeKey"] = "TREASURE_FOR_EVERYONE"
        has(check(plan, families.a1), "quest.stages[2].objectives[0]", "NOT_AUTHORED")

    def test_an_unknown_objective_field(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["objectives"][0]["answer"] = "42"
        has(check(plan, families.a1), "quest.stages[0].objectives[0].answer", "SHAPE")

    def test_an_unknown_adventure(self, content, families):
        plan = with_solve(plan_from())
        plan["quest"]["stages"][1]["objectives"][0]["adventureSlug"] = "no-such-adventure"
        issues = check(plan, families.a1)
        has(issues, "quest.stages[1].objectives[0].adventureSlug", "ADVENTURE_UNAVAILABLE")

    def test_an_adventure_for_another_band(self, content, families):
        Adventure.objects.filter(slug="the-dark-lighthouse-groups").update(age_bands=["EXPLORER"])
        has(
            check(with_solve(plan_from()), families.a1),
            "quest.stages[1].objectives[0].adventureSlug",
            "ADVENTURE_UNAVAILABLE",
        )

    def test_an_adventure_whose_place_is_not_open(self, content, families):
        adventure = Adventure.objects.select_related("location").get(
            slug="the-dark-lighthouse-groups"
        )
        Location.objects.filter(pk=adventure.location_id).update(active=False)  # hidden
        has(
            check(with_solve(plan_from()), families.a1),
            "quest.stages[1].objectives[0].adventureSlug",
            "DESTINATION_NOT_OPEN",
        )

    def test_a_hidden_or_unknown_place_reads_like_a_locked_one(self, content, families):
        plan = plan_from()
        objective = plan["quest"]["stages"][0]["objectives"][0]
        objective["locationSlug"] = "no-such-place"
        unknown = check(plan, families.a1)
        has(unknown, "quest.stages[0].objectives[0].locationSlug", "DESTINATION_NOT_OPEN")


class TestBandStart:
    """The band-start context, the only one AI-07 assembly uses for a draft (manager ruling,
    2026-12-13): any child of the band, with no world changes yet."""

    def lock_behind_a_world_change(self):
        adventure = Adventure.objects.select_related("location").get(
            slug="the-dark-lighthouse-groups"
        )
        place = adventure.location
        place.source = {**(place.source or {}), "unlockRequirement": {"changeKey": "TEST_GATE"}}
        place.save(update_fields=["source"])
        return place

    @pytest.mark.parametrize("band", ["PATHFINDER", "EXPLORER"])
    def test_an_authored_plan_passes_at_the_start_of_play(self, content, families, band):
        # The authored quest, its repair stage a BUILD on the world change since OD-39, for
        # every band it serves (OD-38).
        assert validate_band_plan(plan_from(), band, current_catalog_version()) == []

    def test_a_destination_opened_only_by_a_world_change_is_refused(self, content, families):
        from django.utils import timezone

        from apps.progression.models import WorldChange

        place = self.lock_behind_a_world_change()
        WorldChange.objects.create(
            child=families.a1,
            location_slug=place.slug,
            change_type="BUILD",
            change_key="TEST_GATE",
            source_session_id="test",
            created_at=timezone.now(),
        )
        # Open for this child: the only issue is that `with_solve` differs from the authored
        # quest since OD-39 (NOT_AUTHORED), never the destination.
        not_authored = PlanIssue("quest.stages[1].objectives[0]", "NOT_AUTHORED")
        assert check(with_solve(plan_from()), families.a1) == [not_authored]
        issues = validate_band_plan(
            with_solve(plan_from()), "PATHFINDER", current_catalog_version()
        )
        assert sorted(issues, key=lambda i: (i.path, i.code)) == [
            not_authored,
            PlanIssue("quest.stages[1].objectives[0].adventureSlug", "DESTINATION_NOT_OPEN"),
        ]

    def test_it_reads_no_child(self, content):
        from apps.game_sessions.destination_access import ChildAccess

        access = ChildAccess.band_start("PATHFINDER")
        assert access.child is None and access.keys == set() and access.band == "PATHFINDER"

    @pytest.mark.parametrize("band", ["", "TODDLER", None, 3, ["PATHFINDER"]])
    def test_an_unknown_band_is_refused(self, content, band):
        assert validate_band_plan(plan_from(), band, current_catalog_version()) == [
            PlanIssue("", "AGE_BAND")
        ]

    def test_a_band_the_plan_does_not_serve(self, content):
        has(
            validate_band_plan(plan_from("repair-the-bridge"), "SPROUT", current_catalog_version()),
            "baseQuestId",
            "BASE_QUEST_UNAVAILABLE",
        )


class TestConsequences:
    def test_a_completion_world_change(self, content, families):
        plan = plan_from()
        plan["quest"]["completion"]["worldChanges"] = [{"changeKey": "X"}]
        has(check(plan, families.a1), "quest.completion.worldChanges", "CONSEQUENCE_NOT_ALLOWED")

    def test_a_stage_world_change(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["worldChanges"] = [{"changeKey": "X"}]
        has(check(plan, families.a1), "quest.stages[0].worldChanges", "CONSEQUENCE_NOT_ALLOWED")

    def test_npc_memory_flags_on_completion(self, content, families):
        plan = plan_from()
        plan["quest"]["completion"]["setsNpcMemoryFlags"] = [{"npcId": "pip", "flags": ["x"]}]
        has(
            check(plan, families.a1),
            "quest.completion.setsNpcMemoryFlags",
            "CONSEQUENCE_NOT_ALLOWED",
        )

    @pytest.mark.parametrize("field", ["reward", "rewards", "rewardRuleId", "points"])
    def test_any_reward_at_all(self, content, families, field):
        has(check(plan_from(**{field: 5}), families.a1), field, "CONSEQUENCE_NOT_ALLOWED")

    def test_a_reward_on_an_objective(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["objectives"][0]["reward"] = {"coins": 10}
        has(
            check(plan, families.a1),
            "quest.stages[0].objectives[0].reward",
            "CONSEQUENCE_NOT_ALLOWED",
        )


class TestReachability:
    def test_an_unknown_next_stage(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["nextStageId"] = "nowhere"
        has(check(plan, families.a1), "quest.stages[0].nextStageId", "UNREACHABLE")

    def test_an_unknown_entry_stage(self, content, families):
        plan = plan_from()
        plan["quest"]["entryStageId"] = "nowhere"
        has(check(plan, families.a1), "quest.entryStageId", "UNREACHABLE")

    def test_an_orphan_stage(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][1]["nextStageId"] = "the-lamp-turns-again"
        plan["quest"]["stages"][0]["nextStageId"] = "the-lamp-turns-again"  # skips stage 1
        has(check(plan, families.a1), "quest.stages[1]", "UNREACHABLE")

    def test_no_reachable_final_stage(self, content, families):
        plan = plan_from()
        stages = plan["quest"]["stages"]
        stages[2]["nextStageId"] = stages[0]["id"]  # a cycle with no way out
        has(check(plan, families.a1), "quest.stages", "UNREACHABLE")

    def test_a_stage_that_cannot_reach_a_final_stage_is_a_trap(self, content, families):
        """DAD gap 1: SOME reachable stage is final, but a child routed into stage 1 never
        finishes. Its only exit is itself, and the engine's `visited` stops a cycle without
        completing the quest."""
        plan = plan_from()
        stages = plan["quest"]["stages"]
        stages[1]["nextStageId"] = stages[1]["id"]
        stages[1]["branches"] = []
        has(check(plan, families.a1), "quest.stages[1]", "UNREACHABLE")

    def test_the_trap_really_strands_the_child_in_the_engine(self, content, families):
        """The same plan, run by the real engine: it never completes, whatever the child does."""
        plan = plan_from()
        quest = plan["quest"]
        stages = quest["stages"]
        stages[1]["nextStageId"] = stages[1]["id"]
        stages[1]["branches"] = []
        everything = engine.QuestContext(
            world_change_keys=frozenset({"CLOCKWORK_LIGHTHOUSE_FIXED"}),
            completed_adventure_slugs=frozenset({"the-dark-lighthouse-groups"}),
            npc_memory_flags=frozenset({("harbor-master", "heardAboutLighthouse")}),
        )
        before = engine.QuestContext(
            npc_memory_flags=frozenset({("harbor-master", "heardAboutLighthouse")}),
        )
        state = engine.advance_quest(
            stages, quest["completion"], engine.start_state(quest["entryStageId"]), before
        ).state
        assert state.current_stage_id == stages[1]["id"]
        for _ in range(3):
            state = engine.advance_quest(stages, quest["completion"], state, everything).state
        assert state.status != "COMPLETED" and state.current_stage_id == stages[1]["id"]

    def test_a_duplicate_stage_id(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][1]["id"] = plan["quest"]["stages"][0]["id"]
        has(check(plan, families.a1), "quest.stages[1].id", "UNREACHABLE")

    def test_a_stage_with_only_optional_objectives(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["objectives"][0]["optional"] = True
        has(check(plan, families.a1), "quest.stages[0].objectives", "UNREACHABLE")

    def test_an_unprovable_branch_condition(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["branches"][0]["conditions"] = [
            {"type": "SKILL_STATUS", "skillId": "x"}
        ]
        has(
            check(plan, families.a1),
            "quest.stages[0].branches[0].conditions[0]",
            "UNPROVABLE_OBJECTIVE",
        )

    def test_a_condition_on_an_objective_the_plan_lacks(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["branches"][0]["conditions"] = [
            {"type": "OBJECTIVE_COMPLETED", "objectiveId": "ghost"}
        ]
        has(
            check(plan, families.a1),
            "quest.stages[0].branches[0].conditions[0].objectiveId",
            "NOT_AUTHORED",
        )

    @pytest.mark.parametrize(
        "condition, field",
        [
            ({"type": "WORLD_CHANGE", "changeKey": "INVENTED_KEY"}, "changeKey"),
            ({"type": "ITEM_OWNED", "itemId": "invented-item"}, "itemId"),
        ],
    )
    def test_a_condition_on_an_invented_key_or_item(self, content, families, condition, field):
        """DAD gap 2: a branch that waits on a key or item nothing authored can produce."""
        plan = plan_from()
        plan["quest"]["stages"][0]["branches"][0]["conditions"] = [condition]
        has(
            check(plan, families.a1),
            f"quest.stages[0].branches[0].conditions[0].{field}",
            "NOT_AUTHORED",
        )

    def test_an_authored_world_change_condition_passes(self, content, families):
        plan = plan_from()  # the base quest branches on CLOCKWORK_LIGHTHOUSE_FIXED
        assert plan["quest"]["stages"][0]["branches"][0]["conditions"][0]["type"] == "WORLD_CHANGE"
        assert check(plan, families.a1) == []

    def test_too_many_stages(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"] = plan["quest"]["stages"] * 3
        has(check(plan, families.a1), "quest.stages", "SHAPE")


class TestMechanics:
    def first_puzzle(self):
        return AreaPuzzle.objects.filter(region__region_id=AREA).order_by("sort_order")[0]

    def mechanic(self, puzzle, **changes):
        return {
            "kind": puzzle.kind,
            "regionId": "firepeak-volcano",
            "puzzleId": puzzle.puzzle_id,
            **changes,
        }

    def test_an_unknown_kind(self, content, families):
        plan = plan_from(
            "the-volcano-awakens", mechanics=[self.mechanic(self.first_puzzle(), kind="TELEPORT")]
        )
        has(check(plan, families.a1), "mechanics[0].kind", "MECHANIC_NOT_APPROVED")

    def test_the_wrong_kind_for_the_puzzle(self, content, families):
        puzzle = self.first_puzzle()
        other = next(k for k in AreaPuzzle._meta.get_field("kind").choices if k[0] != puzzle.kind)
        plan = plan_from("the-volcano-awakens", mechanics=[self.mechanic(puzzle, kind=other[0])])
        has(check(plan, families.a1), "mechanics[0].puzzleId", "MECHANIC_NOT_APPROVED")

    def test_an_unpublished_puzzle(self, content, families):
        puzzle = self.first_puzzle()
        AreaPuzzle.objects.filter(pk=puzzle.pk).update(status=ContentStatus.DRAFT)
        plan = plan_from("the-volcano-awakens", mechanics=[self.mechanic(puzzle)])
        has(check(plan, families.a1), "mechanics[0].puzzleId", "MECHANIC_NOT_APPROVED")

    def test_a_puzzle_in_an_area_not_open(self, content, families):
        puzzle = self.first_puzzle()
        WorldRegion.objects.filter(region_id="firepeak-volcano").update(status=ContentStatus.DRAFT)
        plan = plan_from("the-volcano-awakens", mechanics=[self.mechanic(puzzle)])
        has(check(plan, families.a1), "mechanics[0].puzzleId", "MECHANIC_NOT_APPROVED")

    def test_a_puzzle_no_build_objective_completes(self, content, families):
        plan = plan_from(mechanics=[self.mechanic(self.first_puzzle())])  # the lighthouse quest
        has(check(plan, families.a1), "mechanics[0].puzzleId", "MECHANIC_NOT_APPROVED")

    def test_a_kind_that_declares_secret_fields(self, content, families, monkeypatch):
        from apps.regions import puzzles

        real = puzzles.describe

        def with_secret(kind):
            return {**real(kind), "secretFields": ["answer"]}

        monkeypatch.setattr(puzzles, "describe", with_secret)
        plan = plan_from("the-volcano-awakens", mechanics=[self.mechanic(self.first_puzzle())])
        has(check(plan, families.a1), "mechanics[0].kind", "MECHANIC_NOT_APPROVED")


class TestCopy:
    @pytest.mark.parametrize(
        "text",
        [
            "Tell me your home address so I can visit",
            "Visit https://example.com for prizes",
        ],
    )
    def test_unsafe_copy_is_refused_wherever_it_is(self, content, families, text):
        plan = plan_from()
        plan["quest"]["stages"][0]["objectives"][0]["label"] = text
        plan["quest"]["summary"] = text
        issues = check(plan, families.a1)
        has(issues, "quest.stages[0].objectives[0].label", "UNSAFE_COPY")
        has(issues, "quest.summary", "UNSAFE_COPY")

    def test_empty_or_long_copy_is_a_shape_issue(self, content, families):
        plan = plan_from()
        plan["quest"]["title"] = ""
        plan["quest"]["completion"]["journalNote"] = "x" * 201
        issues = check(plan, families.a1)
        has(issues, "quest.title", "SHAPE")
        has(issues, "quest.completion.journalNote", "SHAPE")


class TestNoWritesAndIsolation:
    def test_validating_writes_nothing(self, content, families):
        from apps.progression.models import WorldChange
        from apps.quests.models import QuestProgress

        before = (Quest.objects.count(), QuestProgress.objects.count(), WorldChange.objects.count())
        check(plan_from(), families.a1)
        after = (Quest.objects.count(), QuestProgress.objects.count(), WorldChange.objects.count())
        assert before == after

    def test_the_same_plan_gives_the_same_issues(self, content, families):
        plan = plan_from(seed="zz")
        assert len({repr(check(plan, families.a1)) for _ in range(5)}) == 1

    def test_every_issue_code_is_closed(self, content, families):
        plan = plan_from(reward=1, seed="x", catalogVersion="old")
        plan["quest"]["entryStageId"] = "nowhere"
        assert codes(check(plan, families.a1)) <= set(CODES)


def _set(path, value):
    """A mutation that puts `value` at `path` in the plan (keys and list indexes)."""

    def mutate(plan):
        target = plan
        for key in path[:-1]:
            target = target[key]
        target[path[-1]] = value

    return mutate


S0 = ("quest", "stages", 0)
UNHASHABLE = [
    ("objective kind", (*S0, "objectives", 0, "kind"), ["FIND"]),
    ("objective reference", (*S0, "objectives", 0, "npcId"), {"x": 1}),
    ("objective reference list", (*S0, "objectives", 0, "memoryFlag"), ["a", ["b"]]),
    ("location slug", (*S0, "objectives", 0, "locationSlug"), ["bay"]),
    ("BUILD change key", ("quest", "stages", 2, "objectives", 0, "changeKey"), ["K"]),
    ("next stage", (*S0, "nextStageId"), ["a"]),
    ("entry stage", ("quest", "entryStageId"), ["a"]),
    ("stage id", (*S0, "id"), ["a"]),
    ("condition type", (*S0, "branches", 0, "conditions", 0, "type"), ["ALWAYS"]),
    ("condition change key", (*S0, "branches", 0, "conditions", 0, "changeKey"), {"k": 1}),
    ("branch target", (*S0, "branches", 0, "nextStageId"), {"a": 1}),
    ("base quest", ("baseQuestId",), ["light-the-harbor"]),
    ("bands", ("quest", "ageBands"), [["PATHFINDER"]]),
    ("a boolean is not a count", (*S0, "objectives", 0, "npcId"), True),
]


class TestNeverRaises:
    """LAI-09 on #455: an unhashable or mistyped value is a SHAPE issue, never an exception."""

    @pytest.mark.parametrize(("name", "path", "value"), UNHASHABLE, ids=[u[0] for u in UNHASHABLE])
    def test_a_mistyped_value_is_a_shape_issue(self, content, families, name, path, value):
        plan = plan_from()
        _set(path, value)(plan)
        issues = check(plan, families.a1)
        assert "SHAPE" in codes(issues), issues

    @pytest.mark.parametrize(
        "field", ["kind", "regionId", "puzzleId"], ids=["kind", "region", "puzzle"]
    )
    def test_a_mistyped_mechanic_is_a_shape_issue(self, content, families, field):
        puzzle = AreaPuzzle.objects.filter(region__region_id=AREA).order_by("sort_order")[0]
        mechanic = {"kind": puzzle.kind, "regionId": AREA, "puzzleId": puzzle.puzzle_id}
        mechanic[field] = [mechanic[field]]
        plan = plan_from("the-volcano-awakens", mechanics=[mechanic])
        has(check(plan, families.a1), f"mechanics[0].{field}", "SHAPE")

    def test_a_condition_objective_id_list_is_a_shape_issue(self, content, families):
        plan = plan_from()
        plan["quest"]["stages"][0]["branches"][0]["conditions"] = [
            {"type": "OBJECTIVE_COMPLETED", "objectiveId": ["x"]}
        ]
        has(
            check(plan, families.a1),
            "quest.stages[0].branches[0].conditions[0].objectiveId",
            "SHAPE",
        )

    def test_an_unexpected_failure_is_reported_not_raised(self, content, families, monkeypatch):
        from apps.quests import plan_validator

        def boom(*args, **kwargs):
            raise TypeError("x")

        monkeypatch.setattr(plan_validator, "_stages", boom)
        assert PlanIssue("", "SHAPE") in check(plan_from(), families.a1)


class TestAuthoredForTheBand:
    def test_a_reference_authored_only_for_another_band_is_not_authored(self, content, families):
        """LAI-09 note (a): the reference must be authored in an active quest for the child's
        band, not just any active quest. `repair-the-bridge`'s TALK_TO is in no other quest."""
        bridge = Quest.objects.get(slug="repair-the-bridge")
        talk = {**bridge.source["stages"][0]["objectives"][0], "id": "plan-talk"}
        plan = plan_from()
        plan["quest"]["stages"][0]["objectives"][0] = talk
        assert PlanIssue("quest.stages[0].objectives[0]", "NOT_AUTHORED") not in check(
            plan, families.a1
        )  # a Pathfinder quest: authored for this band
        Quest.objects.filter(slug="repair-the-bridge").update(age_bands=["EXPLORER"])
        has(check(plan, families.a1), "quest.stages[0].objectives[0]", "NOT_AUTHORED")

    def test_an_authored_optional_objective_counts_as_authored(self, content, families):
        """`optional` is not part of a reference, and an authored optional objective is in the
        authored set like any other (repair-the-bridge, stage 1, the optional FIND)."""
        bridge = Quest.objects.get(slug="repair-the-bridge")
        optional = bridge.source["stages"][1]["objectives"][1]
        assert optional.get("optional") is True
        plan = plan_from()
        plan["quest"]["stages"][0]["objectives"].append({**optional, "id": "plan-find"})
        assert PlanIssue("quest.stages[0].objectives[1]", "NOT_AUTHORED") not in check(
            plan, families.a1
        )


def _leaf_paths(value, path=()):
    if isinstance(value, dict):
        for key, child in value.items():
            yield from _leaf_paths(child, (*path, key))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            yield from _leaf_paths(child, (*path, index))
    yield path


class TestEveryPositionIsGuarded:
    """Every position of a valid plan, replaced by each odd value, is reported by a rule: the
    root backstop (`PlanIssue("", "SHAPE")`) is never what catches it, and nothing raises."""

    ODD = (["x"], {"x": 1}, True, None, 3, 1.5)

    def test_no_odd_value_anywhere_needs_the_backstop(self, content, families):
        puzzle = AreaPuzzle.objects.filter(region__region_id=AREA).order_by("sort_order")[0]
        base = plan_from(
            "the-volcano-awakens",
            mechanics=[{"kind": puzzle.kind, "regionId": AREA, "puzzleId": puzzle.puzzle_id}],
        )
        tried = 0
        for path in _leaf_paths(base):
            if not path:
                continue
            for odd in self.ODD:
                plan = copy.deepcopy(base)
                _set(path, odd)(plan)
                issues = check(plan, families.a1)
                assert PlanIssue("", "SHAPE") not in issues, (path, odd)
                tried += 1
        assert tried > 100
