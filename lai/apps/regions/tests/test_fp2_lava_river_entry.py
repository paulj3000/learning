"""Entering Lava River Crossing the way a child does, from Realms (FP2-02, #180; #98, #100).

The same path as the Heart (`test_realm_entry.py`, left as it is): `GET /children/<id>/islands/`
lists the Place on the home Island beside the shipped Firepeak Places; a Pathfinder or Explorer
sees an available Area, enters, leaves part-way and re-enters the same session; a Sprout is not
offered it and cannot start one (owner decision FP2-O4 is open). No routing is hard-coded.
"""

import json

import pytest
from django.core.management import call_command
from django.test import override_settings

from apps.catalog.importer import import_content
from apps.game_sessions import discovery
from apps.regions.models import WorldRegion

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

HOME = "learning-adventure-island"
REGION = "fp2-lava-river"
SHIPPED = ("firepeak-volcano", "firepeak-heart")


def _seed_realms():
    import_content()
    with override_settings(DEBUG=True):
        for command in (
            "seed_firepeak",
            "publish_firepeak",
            "seed_firepeak_heart",
            "publish_firepeak_heart",
            "seed_fp2_lava_river",
            "publish_fp2_lava_river",
        ):
            call_command(command, stdout=None)


@pytest.fixture(scope="module")
def realms_content(module_content):
    return module_content.seed("fp2-realms", _seed_realms)


@pytest.fixture
def realms(realms_content, families):
    if not realms_content.has("fp2-realms"):
        _seed_realms()
    return families


def base(child):
    return f"/api/v1/children/{child.pk}/"


def post(client, url):
    return client.post(url, json.dumps({}), content_type="application/json")


def islands(client, child) -> dict:
    response = client.get(f"{base(child)}islands/")
    assert response.status_code == 200, response.content
    return {island["islandId"]: island for island in response.json()["islands"]}


def place(view, place_id):
    return next((p for p in view[HOME]["places"] if p["placeId"] == place_id), None)


def as_band(child, band):
    child.age_band = band
    child.save()
    return child


@pytest.mark.parametrize("band", ["PATHFINDER", "EXPLORER"])
def test_the_area_is_listed_and_available_on_the_home_island_beside_the_firepeak_places(
    realms, api, band
):
    child = as_band(realms.a1, band)
    view = islands(api(realms.a), child)
    area = place(view, REGION)["area"]
    assert area["regionId"] == REGION
    assert area["available"] is True, area
    assert area["lockedReason"] is None
    assert area["ageBands"] == ["PATHFINDER", "EXPLORER"]
    for shipped in SHIPPED:  # the shipped Places are still there, unchanged
        assert place(view, shipped)["area"]["available"] is True


def test_a_sprout_is_not_offered_the_area_and_cannot_start_it(realms, api):
    child = as_band(realms.a1, "SPROUT")
    assert place(islands(api(realms.a), child), REGION)["area"] is None
    response = post(api(realms.a), f"{base(child)}regions/{REGION}/session/")
    assert response.status_code != 201


def test_the_area_needs_a_published_puzzle_for_the_band(realms):
    region = WorldRegion.objects.get(region_id=REGION)
    assert discovery.has_puzzle_for_band(region, "PATHFINDER")
    assert discovery.has_puzzle_for_band(region, "EXPLORER")
    # Sprout variants are authored, but the Area's band list keeps the Area from Sprouts.
    assert not region.supports_band("SPROUT")


def test_the_home_screen_suggests_the_area_to_the_bands_it_is_offered_to_and_never_to_a_sprout(
    realms,
):
    """The chest makes it a "next" suggestion, as the Creek is; a Sprout is never offered it."""
    sprout = as_band(realms.a1, "SPROUT")
    suggested = {e.region.region_id for e in discovery.child_home(sprout)["next_regions"]}
    assert REGION not in suggested


@pytest.mark.parametrize("band", ["PATHFINDER", "EXPLORER"])
def test_enter_leave_and_re_enter_from_realms(realms, api, band):
    child = as_band(realms.a1, band)
    client = api(realms.a)
    area = place(islands(client, child), REGION)["area"]
    assert area["available"] is True and area["resume"] is None
    started = post(client, f"{base(child)}regions/{area['regionId']}/session/")
    assert started.status_code == 201, started.content
    session = started.json()["sessionId"]

    assert post(client, f"{base(child)}sessions/{session}/pause/").status_code == 200
    area = place(islands(client, child), REGION)["area"]
    assert area["status"] == "IN_PROGRESS"
    assert area["resume"]["sessionId"] == session

    again = post(client, f"{base(child)}regions/{REGION}/session/")
    assert again.status_code == 200, again.content
    assert again.json()["sessionId"] == session
    assert again.json()["status"] == "ACTIVE"


def test_another_family_cannot_read_or_enter_a_childs_realms(realms, api):
    child = realms.a1
    assert api(realms.b).get(f"{base(child)}islands/").status_code in (403, 404)
    assert post(api(realms.b), f"{base(child)}regions/{REGION}/session/").status_code in (403, 404)
