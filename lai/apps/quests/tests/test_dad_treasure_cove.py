"""Phase 4 reference (Treasure Cove, N5): DAD names the next chest challenge, the child plays it
through the existing, server-graded routes, and DAD then names the next activity.

Real content (`treasure` fixture: the export imported and the Cove seed published; Pip's stage
puzzles unpublished, so each chest keeps its own band question), real `wse.v0`, `eml.v0` and
`ale.v0`, and the section 12 modes. The `families` children are Pathfinders: the Cove's
Pathfinder challenge is addition, so the mechanic is `challenge:ADD`.
"""

import json

import pytest

from apps.ai.models import AIInteractionAudit
from apps.education.models import LearningPreferences
from apps.game_sessions.models import ChallengeAttempt
from apps.game_sessions.play import chest_is_open, chest_lock
from apps.quests.dad.cove import select_challenge
from apps.regions.treasure_rush_seed import CHEST_ID, REGION_ID

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

ENGINES = ("LAI_ALE_ENABLED", "LAI_WSE_ENABLED", "LAI_EML_ENABLED", "LAI_DAD_ENABLED")


def base(child):
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


class PlayRegionState:
    """Test-only stand-in for the proposed `wse.v0` `region_state` (LAI-10): the same values,
    from the play orchestrator's own rules. DAD itself never imports `game_sessions.play`."""

    def region_state(self, child, region_id):
        from apps.catalog import authoring
        from apps.core.content_status import ContentStatus
        from apps.game_sessions import play
        from apps.regions.models import AreaPuzzle, TreasureChest

        chests = TreasureChest.objects.filter(region__region_id=region_id).select_related(
            "region__location", "required_item"
        )
        puzzles = AreaPuzzle.objects.filter(
            region__region_id=region_id, status=ContentStatus.PUBLISHED
        ).select_related("region__location")
        states = []
        for p in puzzles:
            body = authoring.body_for(None, p)
            states.append(
                {
                    "puzzleId": p.puzzle_id,
                    "solved": play.puzzle_is_solved(child, p, body),
                    "locked": play.puzzle_is_locked(child, p, body),
                }
            )
        return {
            "contract": "wse.v0",
            "regionId": region_id,
            "chests": [
                {
                    "entityId": c.entity_id,
                    "open": play.chest_is_open(child, c),
                    "lockReason": play.chest_lock(child, c),
                }
                for c in chests
            ],
            "puzzles": states,
        }


@pytest.fixture(autouse=True)
def region_state(monkeypatch):
    """Until LAI-10's `region_state` lands in `wse.v0`, DAD's default reads this stand-in."""
    from apps.quests.dad import ports

    monkeypatch.setattr(ports, "default_region_state", lambda: PlayRegionState())


@pytest.fixture
def mode(settings, treasure):
    """mode("M1" | "M2" | "M3" | "M0"): the section 12 configurations, AI selection included."""

    def set_mode(name):
        on = name != "M0"
        for flag in ENGINES:
            setattr(settings, flag, on)
        settings.LAI_DAD_AI_SELECTION_ENABLED = on
        settings.LAI_AI_PROVIDER = "disabled" if name == "M3" else "fake"
        if name == "M2":
            LearningPreferences.objects.update_or_create(
                child=treasure.families.a1, defaults={"adaptive_enabled": False}
            )

    return set_mode


class Player:
    """The child playing the Cove through the existing routes, as the client does."""

    def __init__(self, client, child):
        self.client, self.child = client, child
        response = post(client, f"{base(child)}regions/{REGION_ID}/session/")
        assert response.status_code in (200, 201), response.content
        self.session = response.json()["sessionId"]

    def issue(self, chest_id):
        url = f"{base(self.child)}sessions/{self.session}/chests/{chest_id}/challenge/"
        response = post(self.client, url)
        assert response.status_code in (200, 201), response.content
        return response.json()

    def answer(self, issued, *, right=True):
        stored = ChallengeAttempt.objects.get(pk=issued["attemptId"]).answer
        choices = issued["challenge"].get("choices") or []
        value = stored if right else next(c for c in choices if c != stored)
        url = f"{base(self.child)}attempts/{issued['attemptId']}/answer/"
        return post(self.client, url, {"answer": value})


def next_via_route(client, child):
    response = client.get(f"{base(child)}dad/next/?region={REGION_ID}")
    assert response.status_code == 200, response.content
    return response.json()


class TestSelection:
    def test_m0_all_off_serves_nothing(self, treasure, api, mode):
        mode("M0")
        child = treasure.families.a1
        assert select_challenge(child, REGION_ID).reasons == ("DISABLED",)
        response = api(treasure.families.a).get(f"{base(child)}dad/next/?region={REGION_ID}")
        assert response.status_code == 404

    def test_m1_the_first_chest_with_a_registered_age_appropriate_mechanic(self, treasure, mode):
        mode("M1")
        child = treasure.families.a1
        chosen = select_challenge(child, REGION_ID)
        assert (chosen.source, chosen.entity_id) == ("DETERMINISTIC", CHEST_ID)
        assert (chosen.mechanic_id, chosen.objective) == ("challenge:ADD", "addition-within-ten")
        assert chosen.reasons[:2] == ("AUTHORED_ORDER", "MECHANIC_REGISTERED")
        chest = treasure.region.chests.get(entity_id=CHEST_ID)
        assert not chest_is_open(child, chest) and chest_lock(child, chest) is None

    @pytest.mark.parametrize(
        "band, mechanic", [("SPROUT", "challenge:COUNT"), ("EXPLORER", "challenge:SUBTRACT")]
    )
    def test_each_band_gets_its_own_mechanic(self, treasure, mode, band, mechanic):
        mode("M1")
        child = treasure.families.a1
        child.age_band = band
        child.save(update_fields=["age_band"])
        assert select_challenge(child, REGION_ID).mechanic_id == mechanic

    def test_an_unregistered_mechanic_is_never_chosen(self, treasure, mode, settings):
        mode("M1")
        settings.LAI_EML_ENABLED = False
        chosen = select_challenge(treasure.families.a1, REGION_ID)
        assert chosen.entity_id is None
        assert chosen.reasons == ("NO_ELIGIBLE_CHALLENGE", "MECHANICS_UNAVAILABLE")
        assert chosen.next is not None  # the next adventure instead

    def test_an_area_wse_does_not_list_as_open_is_refused(self, treasure, mode):
        mode("M1")

        class Closed:
            def world_state(self, child):
                return {"unlocks": {"places": [], "regions": []}}

        chosen = select_challenge(treasure.families.a1, REGION_ID, world=Closed())
        assert chosen.reasons == ("AREA_NOT_OPEN",) and chosen.entity_id is None

    def test_without_wse_region_state_nothing_is_named_and_the_next_adventure_is(
        self, treasure, mode
    ):
        mode("M1")
        chosen = select_challenge(treasure.families.a1, REGION_ID, region_state=None)
        assert chosen.entity_id is None
        assert chosen.reasons == ("NO_ELIGIBLE_CHALLENGE", "REGION_STATE_UNAVAILABLE")
        assert chosen.next is not None and chosen.next.adventure_slug

    def test_a_malformed_region_state_names_nothing(self, treasure, mode):
        mode("M1")

        class Junk:
            def region_state(self, child, region_id):
                return {"chests": [{"entityId": "cove-chest"}, "x", {"open": False}], "puzzles": 3}

        chosen = select_challenge(treasure.families.a1, REGION_ID, region_state=Junk())
        assert chosen.entity_id is None

    def test_another_area_has_no_cove_chest(self, treasure, mode):
        mode("M1")
        assert select_challenge(treasure.families.a1, "no-such-area").reasons == ("AREA_NOT_OPEN",)


class TestPlayThroughTheExistingRoutes:
    def test_the_chest_is_server_graded_and_dad_then_moves_on(self, treasure, api, mode):
        mode("M1")
        client, child = api(treasure.families.a), treasure.families.a1
        first = next_via_route(client, child)
        assert first["challenge"]["entityId"] == CHEST_ID
        player = Player(client, child)
        issued = player.issue(first["challenge"]["entityId"])
        assert player.answer(issued).status_code == 200
        chest = treasure.region.chests.get(entity_id=CHEST_ID)
        assert chest_is_open(child, chest)  # the server recorded the outcome
        after = next_via_route(client, child)
        assert (after["challenge"] or {}).get("entityId") != CHEST_ID
        if after["challenge"] is not None:  # the next chest the server's rules allow now
            following = treasure.region.chests.get(entity_id=after["challenge"]["entityId"])
            assert chest_lock(child, following) is None
        else:
            assert after["reasons"][0] == "NO_ELIGIBLE_CHALLENGE"
            assert after["next"]["contract"] == "dad.v0"

    def test_playing_until_nothing_is_eligible_hands_on_to_the_next_adventure(
        self, treasure, api, mode
    ):
        mode("M1")
        client, child = api(treasure.families.a), treasure.families.a1
        player, played = Player(client, child), []
        for _ in range(10):
            body = next_via_route(client, child)
            if body["challenge"] is None:
                break
            played.append(body["challenge"]["entityId"])
            assert player.answer(player.issue(played[-1])).status_code == 200
        assert played and len(played) == len(set(played))
        assert body["reasons"][0] == "NO_ELIGIBLE_CHALLENGE"
        following = body["next"]
        assert following["source"] in ("AI", "DETERMINISTIC")
        assert following["adventure"] is None or following["adventure"]["slug"]

    def test_repeated_misses_give_a_starting_hint_from_ale(self, treasure, api, mode):
        """A Sprout's Cove challenge is counting (no prerequisite, so ALE can recommend it):
        server-graded misses become evidence, and DAD carries ALE's hint without reordering."""
        mode("M1")
        client, child = api(treasure.families.a), treasure.families.a1
        child.age_band = "SPROUT"
        child.save(update_fields=["age_band"])
        before = select_challenge(child, REGION_ID)
        assert (before.mechanic_id, before.starting_hint_level) == ("challenge:COUNT", 0)
        player = Player(client, child)
        for _ in range(3):
            assert player.answer(player.issue(CHEST_ID), right=False).status_code == 200
        chosen = select_challenge(child, REGION_ID)
        assert chosen.entity_id == CHEST_ID  # still the same chest: misses never reorder
        assert chosen.starting_hint_level == 1 and "ALE_HINT" in chosen.reasons

    def test_no_hint_when_ale_does_not_recommend_the_skill(self, treasure, mode):
        """A new Pathfinder: ALE answers NO_CANDIDATE for addition, so DAD carries no hint."""
        mode("M1")
        chosen = select_challenge(treasure.families.a1, REGION_ID)
        assert chosen.starting_hint_level is None and "ALE_HINT" not in chosen.reasons


class TestModes:
    def misses(self, api, treasure):
        """A Sprout with three server-graded misses: in M1 ALE would give hint level 1."""
        client, child = api(treasure.families.a), treasure.families.a1
        child.age_band = "SPROUT"
        child.save(update_fields=["age_band"])
        player = Player(client, child)
        for _ in range(3):
            player.answer(player.issue(CHEST_ID), right=False)
        return client, child

    def test_m2_adaptive_off_is_the_same_fixed_order_with_no_hint(self, treasure, api, mode):
        mode("M2")
        client, child = self.misses(api, treasure)
        chosen = select_challenge(child, REGION_ID)
        assert (chosen.entity_id, chosen.starting_hint_level) == (CHEST_ID, None)
        assert "ALE_HINT" not in chosen.reasons

    def test_m3_ai_unavailable_is_deterministic(self, treasure, api, mode):
        mode("M3")
        client, child = self.misses(api, treasure)
        body = next_via_route(client, child)
        assert body["source"] == "DETERMINISTIC"
        assert body["challenge"]["entityId"] == CHEST_ID
        assert not AIInteractionAudit.objects.exists()

    def test_dad_writes_nothing(self, treasure, api, mode):
        mode("M1")
        child = treasure.families.a1
        attempts = ChallengeAttempt.objects.count()
        select_challenge(child, REGION_ID)
        next_via_route(api(treasure.families.a), child)
        assert ChallengeAttempt.objects.count() == attempts


# --- Pip's stage puzzles (published): DAD follows the story, puzzle by puzzle -------------------

STORY = (
    "cove-map-piece-1",
    "cove-map-piece-2",
    "cove-map-piece-3",
    "cove-treasure-map",
    "cove-crocodile-creek",
    "PICKUP",  # the brass key in the sand: a step DAD does not name
    "cove-supply-dock",
    "cove-cave-carving-1",
    "cove-cave-carving-2",
    "cove-cave-carving-3",
    "cove-forgotten-cave",
    "cove-lost-treasure",
)


@pytest.fixture
def stage_play(treasure, api, mode):
    from apps.game_sessions.tests.test_treasure_cove_stages import Play, publish_stages

    mode("M1")
    publish_stages()
    play = Play(api(treasure.families.a), treasure.families.a1)
    play.accept()
    return play


class TestPipsStages:
    def test_dad_names_each_stage_in_story_order_then_hands_on(self, stage_play, treasure):
        child, named = treasure.families.a1, []
        for step in STORY:
            chosen = select_challenge(child, REGION_ID)
            if step == "PICKUP":
                assert chosen.entity_id is None
                assert chosen.reasons == ("NO_ELIGIBLE_CHALLENGE", "AREA_IN_PROGRESS")
                assert stage_play.pickup().status_code in (200, 201)
                continue
            assert (chosen.kind, chosen.entity_id) == ("PUZZLE", step), named
            assert chosen.mechanic_id.startswith("puzzle:")
            named.append(step)
            stage_play.solve(step)
        done = select_challenge(child, REGION_ID)
        assert done.reasons == ("NO_ELIGIBLE_CHALLENGE", "AREA_COMPLETE")
        assert done.next is not None

    def test_with_stages_published_no_chest_is_named(self, stage_play, treasure):
        assert select_challenge(treasure.families.a1, REGION_ID).kind == "PUZZLE"


# --- section 12.5 items 7, 8 and 10 --------------------------------------------------------------


def adventure_fits(child, slug):
    """The adventure exists, serves the child's band, and the START rule allows it now."""
    from apps.catalog.models import Adventure
    from apps.game_sessions import wse

    adventure = Adventure.objects.get(slug=slug)
    in_band = child.age_band in adventure.age_bands
    return in_band and wse.adventure_state(child, adventure)["mayStartNew"] is True


class TestOwnerQaItems:
    def test_7_the_challenge_and_the_next_adventure_suit_the_band(self, treasure, mode):
        from apps.regions import mechanics

        mode("M1")
        for band in ("SPROUT", "PATHFINDER", "EXPLORER"):
            child = treasure.families.a1
            child.age_band = band
            child.save(update_fields=["age_band"])
            chosen = select_challenge(child, REGION_ID)
            spec = treasure.region.chests.get(entity_id=chosen.entity_id).challenge_for(band)
            assert spec.age_band == band and chosen.objective == spec.skill_id
            assert band in mechanics.definition(chosen.mechanic_id).age_bands

    def test_8_the_mechanic_plays_through_the_panel_graded_once_with_no_timer(
        self, treasure, api, mode
    ):
        from apps.education.models import SkillEvidence
        from apps.regions import mechanics

        mode("M1")
        client, child = api(treasure.families.a), treasure.families.a1
        chosen = select_challenge(child, REGION_ID)
        commits = {i.commit for i in mechanics.definition(chosen.mechanic_id).required_interactions}
        assert "PANEL" in commits  # the existing panel, no jump needed
        player = Player(client, child)
        issued = player.issue(chosen.entity_id)
        text = json.dumps(issued).lower()
        assert not any(word in text for word in ("timer", "timelimit", "deadline", "expires"))
        evidence = SkillEvidence.objects.filter(child=child).count()
        first = player.answer(issued)
        again = player.answer(issued)  # a repeated submission
        assert first.status_code == 200 and again.status_code in (200, 409)
        assert SkillEvidence.objects.filter(child=child).count() == evidence + 1

    def test_10_after_completion_the_next_activity_can_be_started(self, treasure, api, mode):
        mode("M1")
        client, child = api(treasure.families.a), treasure.families.a1
        player = Player(client, child)
        for _ in range(10):
            body = next_via_route(client, child)
            if body["challenge"] is None:
                break
            player.answer(player.issue(body["challenge"]["entityId"]))
        following = body["next"]
        assert following["adventure"] is not None
        assert adventure_fits(child, following["adventure"]["slug"])
