"""D1 (owner, 2026-12-08): Bolt's Workshop has a server destination record and a Django-enforced
unlock, `ROBOT_RESCUE_COMPLETE`, before the 3D workshop is finished.

The 3D Area row (`bolts_workshop_seed`) puts the workshop under the LAI-NAV-06 G1 gate: the
bootstrap answers 404 and a session start 409 `content_unavailable` until the robot-rescue story
is finished, for a direct URL, a refresh or a replayed request alike. The key is protected and
story-produced, so the client cannot write it. The families' children are Pathfinders.
"""

import json

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.catalog.models import Adventure, Location
from apps.core.content_status import ContentStatus
from apps.game_sessions.models import AdventureSession, SessionKind
from apps.npcs import published
from apps.npcs.publishing import publish
from apps.npcs.tests.helpers import make_character, make_dialogue, make_placement, make_staff
from apps.progression import protected_changes
from apps.progression.models import WorldChange
from apps.progression.services import record_world_change
from apps.regions.bolts_workshop_publish import publish_bolts_workshop
from apps.regions.bolts_workshop_seed import (
    PLACE_SLUG,
    REGION_ID,
    UNLOCK_KEY,
    seed_bolts_workshop,
)
from apps.regions.models import AdventureLaunchPoint, LaunchObjectKind, WorldRegion
from apps.regions.treasure_rush_publish import PublishRefused
from apps.speech.tests.helpers import profile

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

STORY_PLACE = "robot-repair-reef"  # where the robot-rescue story records its completion


def base(child) -> str:
    return f"/api/v1/children/{child.pk}/"


def post(client, url, body=None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def published_workshop() -> WorldRegion:
    seed_bolts_workshop()
    WorldRegion.objects.filter(region_id=REGION_ID).update(status=ContentStatus.PUBLISHED)
    return WorldRegion.objects.get(region_id=REGION_ID)


def finish_robot_rescue(child) -> None:
    """What the server records when the child finishes the robot-rescue story."""
    record_world_change(
        child, location_slug=STORY_PLACE, change_type="STORY_COMPLETED", change_key=UNLOCK_KEY
    )


@pytest.fixture
def workshop(treasure, api):
    published_workshop()
    return api(treasure.families.a), treasure.families.a1


def sessions(child):
    return AdventureSession.objects.filter(
        child=child, kind=SessionKind.REGION, region_id=REGION_ID
    )


# --- the record -------------------------------------------------------------------------------


def test_the_area_is_filed_under_the_place_with_the_robot_rescue_unlock(treasure):
    seed_bolts_workshop()
    region = WorldRegion.objects.select_related("location").get(region_id=REGION_ID)
    assert region.location.slug == PLACE_SLUG
    assert region.status == ContentStatus.DRAFT
    assert region.location.source["unlockRequirement"] == {"changeKey": UNLOCK_KEY}
    # Owner decision 2026-12-08 (option a): Sprouts keep today's route, not the 3D workshop.
    assert region.age_bands == ["PATHFINDER", "EXPLORER"]
    # The spawn matches LAI 04's bundled manifest checkpoint `bolts-workshop:door`.
    [spawn] = region.spawn_points.all()
    assert str(spawn) == "bolts-workshop:door" and spawn.is_default
    assert (spawn.label, spawn.x, spawn.z, spawn.yaw) == ("the workshop door", -8.5, 0.0, 1.5708)


def test_the_seed_is_create_only_and_keeps_an_administrators_edits(treasure):
    assert seed_bolts_workshop()  # creates the Area and its spawn point
    region = WorldRegion.objects.get(region_id=REGION_ID)
    region.title = "Bolt's Busy Workshop"
    region.save(update_fields=["title"])
    spawn = region.spawn_points.get()
    spawn.checkpoint_id = "bw-front-door"  # an administrator renames and moves the spawn
    spawn.x = 3.0
    spawn.save()
    assert seed_bolts_workshop() == []  # no crash, nothing re-created
    region.refresh_from_db()
    assert region.title == "Bolt's Busy Workshop"
    assert list(region.spawn_points.values_list("checkpoint_id", "x")) == [("bw-front-door", 3.0)]


def test_the_seed_command_needs_the_place(treasure, monkeypatch):
    from django.core.management.base import CommandError

    from apps.regions import bolts_workshop_seed

    monkeypatch.setattr(bolts_workshop_seed, "PLACE_SLUG", "no-such-place")
    with pytest.raises(CommandError):
        call_command("seed_bolts_workshop")
    assert not WorldRegion.objects.filter(region_id=REGION_ID).exists()


@pytest.mark.parametrize(
    "overrides",
    [
        {"DEBUG": False, "LAI_DEV_BOOTSTRAP_PUBLISH": False},
        # The deployed AWS dev bootstrap flag does not open it: an administrator publishes there.
        {"DEBUG": False, "LAI_DEV_BOOTSTRAP_PUBLISH": True},
        {"DEBUG": True, "LOOPBACK_HOSTS": set(), "LAI_DEV_BOOTSTRAP_PUBLISH": True},
    ],
)
def test_publishing_is_refused_outside_a_local_database(treasure, overrides):
    seed_bolts_workshop()
    with override_settings(**overrides):
        with pytest.raises(PublishRefused):
            publish_bolts_workshop()
    assert WorldRegion.objects.get(region_id=REGION_ID).status == ContentStatus.DRAFT


def test_publish_passes_the_admin_area_checks(treasure):
    seed_bolts_workshop()
    with override_settings(DEBUG=True, LAI_DEV_BOOTSTRAP_PUBLISH=False):
        assert publish_bolts_workshop() == [REGION_ID]
        assert publish_bolts_workshop() == []
    assert WorldRegion.objects.get(region_id=REGION_ID).status == ContentStatus.PUBLISHED


# --- the lock ---------------------------------------------------------------------------------


def test_the_unlock_key_is_protected_and_story_produced():
    entry = protected_changes.lookup(UNLOCK_KEY)
    assert protected_changes.is_protected(UNLOCK_KEY)
    assert entry.location_slug == STORY_PLACE
    assert [p.kind for p in entry.producers] == [protected_changes.STORY]


def test_a_draft_workshop_is_closed_to_everyone(treasure, api):
    seed_bolts_workshop()
    client, child = api(treasure.families.a), treasure.families.a1
    finish_robot_rescue(child)
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404
    # The same not-found answer as an unknown 3D Area: an unpublished one is not revealed.
    assert post(client, f"{base(child)}regions/{REGION_ID}/session/").status_code == 404
    assert not sessions(child).exists()


def test_a_locked_workshop_deep_link_neither_loads_nor_starts(workshop):
    client, child = workshop
    for _ in range(2):  # a refresh or a replayed request gets the same answer
        assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404
        refused = post(client, f"{base(child)}regions/{REGION_ID}/session/")
        assert refused.status_code == 409
        assert refused.json()["error"]["code"] == "content_unavailable"
    assert not sessions(child).exists()


def test_the_client_cannot_write_the_unlock_key(workshop):
    client, child = workshop
    for place in (STORY_PLACE, PLACE_SLUG):
        forged = post(
            client,
            f"{base(child)}world-changes/",
            {"locationSlug": place, "changeType": "STORY_COMPLETED", "changeKey": UNLOCK_KEY},
        )
        assert forged.status_code == 400
    assert not WorldChange.objects.filter(child=child, change_key=UNLOCK_KEY).exists()
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404


def test_the_key_at_another_place_does_not_unlock(workshop):
    client, child = workshop
    record_world_change(
        child, location_slug=PLACE_SLUG, change_type="STORY_COMPLETED", change_key=UNLOCK_KEY
    )
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404


def test_the_workshop_opens_once_the_robot_is_rescued(workshop):
    client, child = workshop
    finish_robot_rescue(child)
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 200
    first = post(client, f"{base(child)}regions/{REGION_ID}/session/")
    assert first.status_code == 201
    again = post(client, f"{base(child)}regions/{REGION_ID}/session/")
    assert again.status_code == 200  # re-entry resumes the same session
    assert again.json()["sessionId"] == first.json()["sessionId"]
    assert sessions(child).count() == 1


def test_one_childs_unlock_opens_nothing_for_a_sibling(workshop, treasure):
    client, child = workshop
    finish_robot_rescue(child)
    sibling = treasure.families.a2
    assert client.get(f"{base(sibling)}regions/{REGION_ID}/").status_code == 404
    assert post(client, f"{base(sibling)}regions/{REGION_ID}/session/").status_code == 409


def test_another_familys_child_is_not_found(workshop, treasure, api):
    _client, child = workshop
    finish_robot_rescue(child)
    other = api(treasure.families.b)
    assert other.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404
    assert post(other, f"{base(child)}regions/{REGION_ID}/session/").status_code == 404
    assert not sessions(child).exists()


def test_an_inactive_place_closes_the_workshop(workshop):
    client, child = workshop
    finish_robot_rescue(child)
    Location.objects.filter(slug=PLACE_SLUG).update(active=False)
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404


def workshop_area(client, child) -> dict | None:
    response = client.get(f"{base(child)}islands/")
    assert response.status_code == 200
    for island in response.json()["islands"]:
        for place in island["places"]:
            if place["placeId"] == PLACE_SLUG:
                return place
    return None


def test_islands_lists_the_secret_place_and_its_area_only_once_unlocked(workshop):
    client, child = workshop
    assert workshop_area(client, child) is None  # a secret Place stays hidden until unlocked
    finish_robot_rescue(child)
    opened = workshop_area(client, child)
    assert opened is not None
    assert opened["area"]["regionId"] == REGION_ID
    assert opened["area"]["available"] is True


def test_only_a_manifest_named_after_the_area_makes_it_playable(workshop):
    client, child = workshop
    finish_robot_rescue(child)
    region = WorldRegion.objects.get(region_id=REGION_ID)
    region.scene = {**region.scene, "bundledManifest": "something-else"}
    region.save(update_fields=["scene"])
    area = workshop_area(client, child)["area"]
    assert area["available"] is False
    assert area["lockedReason"] == "NO_CHALLENGE_FOR_AGE_BAND"


# --- every region route, as a locked child, an unlocked child and an unlocked Sprout (D1 B1) ----


LAUNCH_ID = "bw-bench"
NPC_ID = "bw-helper"


@pytest.fixture
def furnished(workshop):
    """The workshop with a real launch point and an NPC placed inside the 3D Area.

    No shipped Adventure belongs to the workshop's Place yet, so a Pathfinder Adventure is
    moved there for the test; no NPC is placed in the Area yet either (review B2 is latent).
    """
    region = WorldRegion.objects.get(region_id=REGION_ID)
    adventure = Adventure.objects.filter(
        active=True, age_bands__contains=["PATHFINDER", "SPROUT"]
    ).first()
    adventure.location = region.location
    adventure.save(update_fields=["location"])
    AdventureLaunchPoint.objects.create(
        region=region,
        launch_id=LAUNCH_ID,
        entity_id="bw-bench-entity",
        object_kind=LaunchObjectKind.OTHER,
        adventure=adventure,
        label="Help Bolt",
        status=ContentStatus.PUBLISHED,
    )
    helper = make_character(NPC_ID)
    helper.voice_profile = profile("bw-helper", "Justin")
    helper.save()
    make_dialogue(helper)
    make_placement(helper, "bw-helper-spot", region=region)
    publish(make_staff())
    return workshop


def in_catalog(client, child, npc_id) -> bool:
    response = client.get(f"{base(child)}npcs/")
    assert response.status_code == 200
    return npc_id in {c["npcId"] for c in response.json()["characters"]}


def speak(client, child, npc_id) -> int:
    """`POST audio/speech/` for the NPC's first line (REV-05 P3-3)."""
    reference = {
        "kind": "npcDialogueNode",
        "npcId": npc_id,
        "release": published.current().number,
        "dialogueKey": "hello",
        "nodeKey": "greet",
    }
    return post(client, f"{base(child)}audio/speech/", {"reference": reference}).status_code


def region_routes(client, child) -> dict[str, object]:
    """Status of every children/<id>/... route that resolves the workshop, or an NPC inside it,
    for `child`."""
    b = base(child)
    listed = client.get(f"{b}regions/")
    assert listed.status_code == 200
    ids = [entry["regionId"] for entry in listed.json()["regions"]]
    area_npcs = f"{b}regions/{REGION_ID}/npcs/"
    place_npcs = f"{b}places/{PLACE_SLUG}/npcs/"
    talk = {"trigger": "on_interact"}
    place_list = client.get(place_npcs)
    return {
        "listed": REGION_ID in ids,
        "bootstrap": client.get(f"{b}regions/{REGION_ID}/").status_code,
        "adventures": client.get(f"{b}regions/{REGION_ID}/adventures/").status_code,
        "launch-point": post(
            client, f"{b}regions/{REGION_ID}/launch-points/{LAUNCH_ID}/start/"
        ).status_code,
        "session": post(client, f"{b}regions/{REGION_ID}/session/").status_code,
        "ticket": post(client, f"{b}game-launches/", {"regionId": REGION_ID}).status_code,
        "npcs": client.get(area_npcs).status_code,
        "area-npc-talk": post(client, f"{area_npcs}{NPC_ID}/interactions/", talk).status_code,
        # The Area's NPC is never reachable through the Place routes (review B2).
        "place-npc-listed": place_list.status_code == 200
        and NPC_ID in place_list.json().get("characters", {}),
        "place-npc-talk": post(client, f"{place_npcs}{NPC_ID}/interactions/", talk).status_code,
        "audio": client.get(f"{b}audio/manifests/regions/{REGION_ID}/").status_code,
        # The Area's NPC through the child-wide routes (REV-05 P3-3).
        "catalog-listed": in_catalog(client, child, NPC_ID),
        "area-npc-speech": speak(client, child, NPC_ID),
    }


DENIED = {
    "listed": False,
    "bootstrap": 404,
    "adventures": 404,
    "launch-point": 404,
    "session": 409,
    "ticket": 404,
    "npcs": 404,
    "area-npc-talk": 404,
    "place-npc-listed": False,
    "place-npc-talk": 404,
    "audio": 404,
    "catalog-listed": False,
    "area-npc-speech": 404,
}


def test_a_locked_child_is_refused_on_every_region_route(furnished):
    client, child = furnished
    assert region_routes(client, child) == DENIED
    assert not sessions(child).exists()


def test_an_unlocked_child_is_allowed_on_every_region_route(furnished):
    client, child = furnished
    finish_robot_rescue(child)
    assert region_routes(client, child) == {
        "listed": True,
        "bootstrap": 200,
        "adventures": 200,
        "launch-point": 201,
        "session": 201,
        "ticket": 201,
        "npcs": 200,
        "area-npc-talk": 200,
        # Still not through the Place: the Area's NPC answers only on the Area route (B2).
        "place-npc-listed": False,
        "place-npc-talk": 404,
        "audio": 200,
        "catalog-listed": True,
        "area-npc-speech": 200,
    }


def test_an_unlocked_sprout_never_gets_the_3d_workshop(furnished):
    client, child = furnished
    child.age_band = "SPROUT"
    child.save(update_fields=["age_band"])
    finish_robot_rescue(child)
    assert region_routes(client, child) == DENIED
    assert not sessions(child).exists()
    # Today's route is kept: the Place is listed for the Sprout, without a 3D Area.
    place = workshop_area(client, child)
    assert place is not None and place["area"] is None


def test_a_ticket_cannot_be_redeemed_once_the_area_is_out_of_reach(workshop):
    client, child = workshop
    finish_robot_rescue(child)
    issued = post(client, f"{base(child)}game-launches/", {"regionId": REGION_ID})
    assert issued.status_code == 201
    WorldChange.objects.filter(child=child, change_key=UNLOCK_KEY).delete()
    redeemed = post(client, "/api/v1/game-launches/redeem/", {"ticket": issued.json()["ticket"]})
    assert redeemed.status_code == 409
    assert redeemed.json()["error"]["code"] == "launch_ticket_invalid"


# --- the Place routes of the secret Place itself (LAI-NAV-D1-F1) -------------------------------

PLACE_NPC = "bw-place-helper"


@pytest.fixture
def place_furnished(workshop):
    """A Place-level NPC at the workshop's secret Place (none ships yet; content homes one)."""
    from apps.npcs.models import NpcPlacement

    place = Location.objects.select_related("world").get(slug=PLACE_SLUG)
    helper = make_character(PLACE_NPC)
    helper.voice_profile = profile("bw-place-helper", "Justin")
    helper.save()
    make_dialogue(helper)
    NpcPlacement.objects.create(
        character=helper, placement_key="bw-place-spot", world=place.world, location=place
    )
    publish(make_staff())
    return workshop


def place_routes(client, child) -> dict[str, object]:
    b = base(child)
    npcs = f"{b}places/{PLACE_SLUG}/npcs/"
    listed = client.get(npcs)
    return {
        "place-npcs": listed.status_code,
        "place-npc-listed": listed.status_code == 200
        and PLACE_NPC in listed.json().get("characters", {}),
        "place-npc-talk": post(
            client, f"{npcs}{PLACE_NPC}/interactions/", {"trigger": "on_interact"}
        ).status_code,
        "place-audio": client.get(f"{b}audio/manifests/places/{PLACE_SLUG}/").status_code,
        "catalog-listed": in_catalog(client, child, PLACE_NPC),
        "place-npc-speech": speak(client, child, PLACE_NPC),
    }


PLACE_DENIED = {
    "place-npcs": 404,
    "place-npc-listed": False,
    "place-npc-talk": 404,
    "place-audio": 404,
    "catalog-listed": False,
    "place-npc-speech": 404,
}
PLACE_OPEN = {
    "place-npcs": 200,
    "place-npc-listed": True,
    "place-npc-talk": 200,
    "place-audio": 200,
    "catalog-listed": True,
    "place-npc-speech": 200,
}


def test_a_locked_child_gets_nothing_from_the_secret_place_routes(place_furnished):
    client, child = place_furnished
    assert place_routes(client, child) == PLACE_DENIED


def test_an_unlocked_child_gets_the_secret_place_routes(place_furnished):
    client, child = place_furnished
    finish_robot_rescue(child)
    assert place_routes(client, child) == PLACE_OPEN


def test_an_unlocked_sprout_keeps_the_place_routes_but_not_the_3d_area(place_furnished):
    client, child = place_furnished
    child.age_band = "SPROUT"
    child.save(update_fields=["age_band"])
    finish_robot_rescue(child)
    assert place_routes(client, child) == PLACE_OPEN  # the Place is the Sprout's route
    assert client.get(f"{base(child)}regions/{REGION_ID}/").status_code == 404


def test_a_sibling_unlock_does_not_open_the_place_routes(place_furnished, treasure):
    client, child = place_furnished
    finish_robot_rescue(treasure.families.a2)
    assert place_routes(client, child) == PLACE_DENIED


def conversation_actions(client, child, conversation) -> dict[str, int]:
    """Every Place NPC route that acts on an open conversation (REV-05 P3-5)."""
    at = f"{base(child)}places/{PLACE_SLUG}/npcs/{PLACE_NPC}/interactions/{conversation}/"
    return {
        "hint": post(client, f"{at}hint/").status_code,
        "choose": post(client, f"{at}choose/", {"choiceKey": "wave-back"}).status_code,
        "advance": post(client, f"{at}advance/").status_code,
        "end": post(client, f"{at}end/").status_code,
    }


def start_place_conversation(client, child) -> str:
    started = post(
        client,
        f"{base(child)}places/{PLACE_SLUG}/npcs/{PLACE_NPC}/interactions/",
        {"trigger": "on_interact"},
    )
    assert started.status_code == 200, started.json()
    return started.json()["conversationId"]


#: Past the gate every action answers; the hint is a 409 only because this scripted NPC has no AI
#: hints (`dialogue_unavailable`), not a 404.
OPEN_ACTIONS = {"hint": 409, "choose": 200, "advance": 200, "end": 200}


def test_the_place_conversation_routes_answer_once_unlocked(place_furnished):
    client, child = place_furnished
    finish_robot_rescue(child)
    conversation = start_place_conversation(client, child)
    assert conversation_actions(client, child, conversation) == OPEN_ACTIONS


def test_the_place_conversation_routes_refuse_once_the_place_is_out_of_reach(place_furnished):
    client, child = place_furnished
    finish_robot_rescue(child)
    conversation = start_place_conversation(client, child)
    WorldChange.objects.filter(child=child, change_key=UNLOCK_KEY).delete()
    assert conversation_actions(client, child, conversation) == {
        "hint": 404,
        "choose": 404,
        "advance": 404,
        "end": 404,
    }
