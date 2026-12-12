"""LAI-15: negative paths against the v1 destinations contract (`GET children/<id>/destinations/`).

docs/engineering/navigation/world-graph.md, decisions 2 and 4: deny by default, three answers
only, and a hidden destination is indistinguishable from one that does not exist. This file adds
the cases `test_destination_access.py` does not cover; it reuses that file's helpers.
"""

import uuid

import pytest

from apps.catalog.models import Location, World
from apps.game_sessions.destination_access import ISLAND_LOCKED, place_access, region_access
from apps.game_sessions.tests.test_destination_access import (
    HEART,
    REGION,
    area_row,
    body,
    heart,  # noqa: F401  (fixture)
    lock_island,
    place_row,
    url,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def test_an_unknown_child_looks_exactly_like_another_familys_child(treasure, api):
    client = api(treasure.families.a)
    other_family = client.get(url(treasure.families.b1))
    no_such_child = client.get(f"/api/v1/children/{uuid.uuid4()}/destinations/")
    assert other_family.status_code == no_such_child.status_code == 404
    # Identical apart from the per-request id, so the answer is no existence oracle.
    assert without_request_id(other_family.json()) == without_request_id(no_such_child.json())


def without_request_id(data: dict) -> dict:
    return {k: v for k, v in data.items() if k != "request_id"}


def test_a_malformed_child_id_is_not_found(treasure, api):
    client = api(treasure.families.a)
    for bad in ("not-a-uuid", "0", "..%2F..%2Fadmin"):
        assert client.get(f"/api/v1/children/{bad}/destinations/").status_code == 404


@pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
def test_the_answer_is_read_only(treasure, api, method):
    client = api(treasure.families.a)
    response = getattr(client, method)(
        url(treasure.families.a1), data={}, content_type="application/json"
    )
    assert response.status_code == 405


def test_an_invalid_token_is_refused(treasure, api):
    client = api(token="not-a-jwt")
    assert client.get(url(treasure.families.a1)).status_code in (401, 403)


def test_an_inactive_island_hides_its_places_and_areas(treasure, api):
    place = treasure.region.location
    World.objects.filter(pk=place.world_id).update(active=False)
    data = body(api(treasure.families.a), treasure.families.a1)
    assert place_row(data, place.slug) is None
    assert area_row(data, REGION) is None
    assert place_access(treasure.families.a1, place.slug) is None
    assert region_access(treasure.families.a1, REGION) is None


def test_an_inactive_place_hides_itself_and_its_area(treasure, api):
    place = treasure.region.location
    Location.objects.filter(pk=place.pk).update(active=False)
    data = body(api(treasure.families.a), treasure.families.a1)
    assert place_row(data, place.slug) is None
    assert area_row(data, REGION) is None


def test_an_island_for_another_age_band_hides_its_places(treasure, api):
    place = treasure.region.location
    World.objects.filter(pk=place.world_id).update(supported_age_bands=["EXPLORER"])
    data = body(api(treasure.families.a), treasure.families.a1)  # a Pathfinder
    assert place_row(data, place.slug) is None
    assert area_row(data, REGION) is None


def test_a_hidden_place_reads_the_same_as_one_that_does_not_exist(treasure, api):
    child = treasure.families.a1
    place = treasure.region.location
    Location.objects.filter(pk=place.pk).update(active=False)
    assert place_access(child, place.slug) == place_access(child, "no-such-place") is None
    assert region_access(child, REGION) == region_access(child, "no-such-area") is None


def test_an_island_lock_on_an_area_never_leaks_its_prerequisites(heart, api):  # noqa: F811
    """Under a travel lock the Heart says ISLAND_LOCKED with the hint, not which keys it needs."""
    lock_island(heart.region.location.world)
    data = body(api(heart.families.a), heart.families.a1)
    row = area_row(data, HEART)
    assert row is not None
    assert row["open"] is False
    assert row["reason"] == ISLAND_LOCKED
    assert "missing" not in row


def test_every_row_has_only_contract_fields(heart, api):  # noqa: F811
    data = body(api(heart.families.a), heart.families.a1)
    assert set(data) == {"version", "places", "areas"}
    allowed = {"open", "reason", "hint", "missing"}
    for row in data["places"]:
        assert set(row) <= {"slug", "island"} | allowed, row
        assert isinstance(row["open"], bool)
    for row in data["areas"]:
        assert set(row) <= {"regionId", "place"} | allowed, row
        assert isinstance(row["open"], bool)
        if row["open"]:
            assert set(row) == {"regionId", "place", "open"}, row
