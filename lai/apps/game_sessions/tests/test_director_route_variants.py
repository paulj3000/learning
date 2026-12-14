"""Director route variants (LAI-AI-06 slice D4; owner decision OD-30; plan test T6-6).

A route variant is an optional objective of the child's current quest stage, named in contract
v3 only when every destination it names is open for this child. A locked or hidden destination is
never chosen, and a hidden one is never revealed. The choice is deterministic, reads only server
records, writes nothing, and is off unless the engine, the realm and
`LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED` are on.
"""

import pytest
from django.utils import timezone

from apps.ai.adventure import contracts_v3
from apps.ai.adventure.pacing import GENTLER, STEADY, SUPPORT_IN_PLACE
from apps.catalog.importer import import_content
from apps.catalog.models import Adventure, Location, Quest, World
from apps.catalog.tests.helpers import base_collections, write_export
from apps.game_sessions import route_variants
from apps.quests.models import QuestProgress, QuestStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REALM = "treasure-rush"
QUEST = "repair"

#: The stage's objectives, in authored order. Only the optional ones can ever be variants.
OBJECTIVES = [
    {"id": "o1", "label": "Solve", "kind": "SOLVE", "adventureSlug": "fix-bridge"},
    # hidden: a secret Place the child has not earned
    {
        "id": "o-grotto",
        "label": "Peek",
        "kind": "DISCOVER",
        "discoveryKey": "glow",
        "locationSlug": "grotto",
        "optional": True,
    },
    # visible but locked: its Island needs a world change the child lacks
    {
        "id": "o-far",
        "label": "Sail",
        "kind": "FIND",
        "itemId": "map",
        "locationSlug": "far-cove",
        "optional": True,
    },
    # the server cannot prove this kind, so it is never offered
    {"id": "o-help", "label": "Help", "kind": "HELP_NPC", "npcId": "pip", "optional": True},
    # an adventure for another age band
    {"id": "o-tale", "label": "Listen", "kind": "SOLVE", "adventureSlug": "tale", "optional": True},
    # an unknown Place
    {
        "id": "o-nowhere",
        "label": "Look",
        "kind": "FIND",
        "itemId": "x",
        "locationSlug": "nowhere",
        "optional": True,
    },
    # open: the home Island's Bay
    {
        "id": "o-bay",
        "label": "Shells",
        "kind": "COLLECT",
        "itemIds": ["shell-1", "shell-2"],
        "locationSlug": "bay",
        "optional": True,
    },
    # open too, later in authored order
    {
        "id": "o-bay-2",
        "label": "Rope",
        "kind": "FIND",
        "itemId": "rope",
        "locationSlug": "bay",
        "optional": True,
    },
]


@pytest.fixture
def catalog(tmp_path):
    collections = base_collections()
    collections["islands.json"]["islands"].append(
        {
            "slug": "far-isle",
            "title": "Far Isle",
            "tagline": "Far",
            "description": "Far away.",
            "isHome": False,
            "supportedAgeBands": ["SPROUT", "PATHFINDER"],
            "pack": {
                "version": 1,
                "locationSlugs": ["far-cove"],
                "adventureSlugs": [],
                "questIds": [],
            },
        }
    )
    for slug, world in (("grotto", "home-island"), ("far-cove", "far-isle")):
        collections["locations.json"]["locations"].append(
            {
                "slug": slug,
                "worldSlug": world,
                "title": slug.title(),
                "tagline": "t",
                "description": "d",
                "skills": [],
                "decoration": "",
            }
        )
    collections["islands.json"]["islands"][0]["pack"]["locationSlugs"].append("grotto")
    collections["quests.json"]["quests"][0]["stages"][0]["objectives"] = OBJECTIVES
    import_content(write_export(tmp_path / "catalog", collections))
    # Access rules live in each record's authored `source` (ADR-047), as the importer keeps it.
    far = World.objects.get(slug="far-isle")
    far.source = {
        **far.source,
        "travelRequirement": {
            "anyOfChangeKeys": ["BOAT_BUILT"],
            "lockedHint": "Build a boat first.",
        },
    }
    far.save()
    grotto = Location.objects.get(slug="grotto")
    grotto.source = {**grotto.source, "unlockRequirement": {"changeKey": "GROTTO_FOUND"}}
    grotto.save()
    return Quest.objects.get(slug=QUEST)


@pytest.fixture
def variants_on(settings):
    settings.LAI_AI_ADVENTURE_ENGINE_ENABLED = True
    settings.LAI_AI_ADVENTURE_ENGINE_REALMS = [REALM]
    settings.LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED = True


def started(child, quest, *, stage="s1", done=()):
    now = timezone.now()
    return QuestProgress.objects.create(
        child=child,
        quest=quest,
        status=QuestStatus.ACTIVE,
        current_stage_id=stage,
        completed_objective_ids=list(done),
        started_at=now,
        last_updated_at=now,
    )


def variant(child, pacing=STEADY, quest=QUEST):
    return route_variants.route_variant(child, realm_id=REALM, quest_id=quest, pacing=pacing)


def ids(child):
    return [v["objectiveId"] for v in route_variants.eligible_variants(child, QUEST)]


class TestEligibility:
    def test_only_open_provable_optional_objectives_are_eligible(
        self, families, catalog, variants_on
    ):
        started(families.a1, catalog)
        assert ids(families.a1) == ["o-bay", "o-bay-2"]

    def test_a_locked_destination_becomes_eligible_once_it_opens(
        self, families, catalog, variants_on
    ):
        from apps.progression.models import WorldChange

        started(families.a1, catalog)
        WorldChange.objects.create(
            child=families.a1,
            location_slug="bay",
            change_type="BUILD",
            change_key="BOAT_BUILT",
            source_session_id="test",
            created_at=timezone.now(),
        )
        assert "o-far" in ids(families.a1)

    def test_a_hidden_destination_is_never_offered_or_revealed(
        self, families, catalog, variants_on
    ):
        started(families.a1, catalog)
        found = route_variants.eligible_variants(families.a1, QUEST)
        assert "grotto" not in repr(found) and "o-grotto" not in repr(found)
        assert all(set(v) == {"questId", "objectiveId"} for v in found)

    def test_a_completed_objective_is_not_offered_again(self, families, catalog, variants_on):
        started(families.a1, catalog, done=["o-bay"])
        assert ids(families.a1) == ["o-bay-2"]

    def test_a_required_objective_is_never_a_variant(self, families, catalog, variants_on):
        started(families.a1, catalog)
        assert "o1" not in ids(families.a1)

    def test_no_quest_started_means_nothing(self, families, catalog, variants_on):
        assert ids(families.a1) == []

    def test_a_completed_quest_means_nothing(self, families, catalog, variants_on):
        progress = started(families.a1, catalog)
        progress.status = QuestStatus.COMPLETED
        progress.completed_at = timezone.now()
        progress.save()
        assert ids(families.a1) == []

    def test_an_unknown_stage_means_nothing(self, families, catalog, variants_on):
        started(families.a1, catalog, stage="no-such-stage")
        assert ids(families.a1) == []

    def test_an_unknown_or_inactive_quest_means_nothing(self, families, catalog, variants_on):
        started(families.a1, catalog)
        assert route_variants.eligible_variants(families.a1, "no-such-quest") == []
        Quest.objects.filter(slug=QUEST).update(active=False)
        assert ids(families.a1) == []

    def test_a_quest_for_another_age_band_means_nothing(self, families, catalog, variants_on):
        started(families.a1, catalog)
        families.a1.age_band = "EXPLORER"
        families.a1.save()
        assert ids(families.a1) == []

    def test_an_adventure_variant_needs_the_childs_band_and_an_active_adventure(
        self, families, catalog, variants_on
    ):
        started(families.a1, catalog)
        bay = Location.objects.get(slug="bay")  # an open Place (a Place-less adventure is skipped)
        Adventure.objects.filter(slug="tale").update(location=bay)
        assert "o-tale" not in ids(families.a1)  # SPROUT only
        Adventure.objects.filter(slug="tale").update(age_bands=["PATHFINDER"])
        assert "o-tale" in ids(families.a1)
        Adventure.objects.filter(slug="tale").update(active=False)
        assert "o-tale" not in ids(families.a1)

    def test_another_childs_quest_never_counts(self, families, catalog, variants_on):
        started(families.a2, catalog)
        started(families.b1, catalog)
        assert ids(families.a1) == []


class TestChoice:
    def test_steady_offers_the_first_eligible_variant(self, families, catalog, variants_on):
        started(families.a1, catalog)
        assert variant(families.a1) == {"questId": QUEST, "objectiveId": "o-bay"}

    def test_no_pacing_suggestion_counts_as_steady(self, families, catalog, variants_on):
        started(families.a1, catalog)
        assert variant(families.a1, pacing=None) == {"questId": QUEST, "objectiveId": "o-bay"}

    @pytest.mark.parametrize("pace", [GENTLER, SUPPORT_IN_PLACE])
    def test_a_gentler_pace_offers_no_extra_detour(self, families, catalog, variants_on, pace):
        started(families.a1, catalog)
        assert variant(families.a1, pacing=pace) is None

    def test_the_same_records_always_give_the_same_variant(self, families, catalog, variants_on):
        started(families.a1, catalog)
        assert len({repr(variant(families.a1)) for _ in range(20)}) == 1

    def test_divergent_children_get_divergent_variants(self, families, catalog, variants_on):
        started(families.a1, catalog)
        started(families.a2, catalog, done=["o-bay"])
        assert variant(families.a1)["objectiveId"] == "o-bay"
        assert variant(families.a2)["objectiveId"] == "o-bay-2"

    @pytest.mark.parametrize("done", [(), ("o-bay",)])
    def test_the_variant_composes_into_a_valid_v3_decision(
        self, families, catalog, variants_on, done
    ):
        started(families.a1, catalog, done=done)
        decision = {
            "schema": "lai.adventure-decision",
            "version": 3,
            "signalId": "signal-0004",
            "source": "FALLBACK",
            "component": None,
            "pacing": STEADY,
            "hintOffer": None,
            "routeVariant": variant(families.a1),
        }
        assert contracts_v3.validate_decision_v3(decision) == []


class TestFlagsOD30:
    def test_the_flag_is_off_by_default(self, settings):
        from apps.ai.adventure import flags

        if hasattr(settings, "LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED"):
            del settings.LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED
        assert flags.route_variants_enabled() is False

    @pytest.mark.parametrize(
        "flag",
        [
            "LAI_AI_ADVENTURE_ENGINE_ENABLED",
            "LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED",
        ],
    )
    def test_off_gives_nothing_and_reads_nothing(
        self, families, catalog, variants_on, settings, flag, django_assert_num_queries
    ):
        started(families.a1, catalog)
        setattr(settings, flag, False)
        with django_assert_num_queries(0):
            assert variant(families.a1) is None

    def test_a_realm_not_allowlisted_gives_nothing(self, families, catalog, variants_on, settings):
        started(families.a1, catalog)
        settings.LAI_AI_ADVENTURE_ENGINE_REALMS = ["firepeak"]
        assert variant(families.a1) is None


class TestNoWrites:
    def test_choosing_writes_nothing(self, families, catalog, variants_on):
        from apps.progression.models import WorldChange

        progress = started(families.a1, catalog)
        before = (
            QuestProgress.objects.get(pk=progress.pk).completed_objective_ids,
            WorldChange.objects.count(),
            QuestProgress.objects.count(),
        )
        variant(families.a1)
        after = (
            QuestProgress.objects.get(pk=progress.pk).completed_objective_ids,
            WorldChange.objects.count(),
            QuestProgress.objects.count(),
        )
        assert before == after

    def test_the_query_count_is_bounded(
        self, families, catalog, variants_on, django_assert_max_num_queries
    ):
        started(families.a1, catalog)
        with django_assert_max_num_queries(10):
            variant(families.a1)


class TestAnAdventureWithNoPlace:
    """LAI-09 on #454: an adventure with no Place cannot be shown to be reachable, so an objective
    naming one is skipped (fail closed), as the AI-07 plan validator also refuses it."""

    def test_an_adventure_with_no_place_is_never_offered(self, families, catalog, variants_on):
        started(families.a1, catalog)
        Adventure.objects.filter(slug="tale").update(age_bands=["PATHFINDER"], location=None)
        assert "o-tale" not in ids(families.a1)

    def test_an_adventure_whose_place_is_open_is_offered(self, families, catalog, variants_on):
        started(families.a1, catalog)
        bay = Location.objects.get(slug="bay")
        Adventure.objects.filter(slug="tale").update(age_bands=["PATHFINDER"], location=bay)
        assert "o-tale" in ids(families.a1)
