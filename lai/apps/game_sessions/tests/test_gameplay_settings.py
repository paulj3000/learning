"""The per-child platforming setting (TR2-06, #135; ADR-077; owner decision O-3).

Parent-controlled and deny-by-default: no token is 401, another family's child is 404, and the
game runtime's cookie (and, once ADR-075 lands, a child session) cannot reach the route. The game
reads the setting from the region bootstrap. It is independent of the age band, and an easier
setting never changes grading, evidence, mastery, stars, rewards or the ledger.
"""

import ast
import json
from pathlib import Path

import pytest
from django.db import IntegrityError, transaction

from apps.game_sessions.models import ChildGameplaySettings
from apps.game_sessions.tests.test_game_launch import open_runtime
from apps.game_sessions.tests.test_gameplay_submissions import record
from apps.game_sessions.tests.test_treasure_cove_stages import (
    Play,
    play_every_stage,
    post,
    publish_stages,
)
from apps.users.deletion import delete_child_profile

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

REGION = "treasure-rush-cove"
DEFAULTS = {"platforming": "STANDARD", "easiestAllowed": "RELAXED", "saved": False}
_LAI = Path(__file__).resolve().parents[3]


def url(child) -> str:
    return f"/api/v1/children/{child.pk}/gameplay-settings/"


def patch(client, child, body):
    return client.patch(url(child), data=json.dumps(body), content_type="application/json")


def bootstrap(client, child) -> dict:
    response = client.get(f"/api/v1/children/{child.pk}/regions/{REGION}/")
    assert response.status_code == 200, response.json()
    return response.json()["platforming"]


# --- the parent's setting ---------------------------------------------------------------------


def test_before_any_save_the_defaults_are_returned_without_a_row(api, families):
    response = api(families.a).get(url(families.a1))
    assert response.status_code == 200
    assert response.json() == DEFAULTS
    assert not ChildGameplaySettings.objects.exists()


@pytest.mark.parametrize("setting", ["RELAXED", "STANDARD", "CHALLENGE"])
def test_the_parent_saves_each_setting(api, families, setting):
    client = api(families.a)
    body = {"platforming": setting, "easiestAllowed": "RELAXED"}
    assert patch(client, families.a1, body).json() == {**body, "saved": True}
    assert client.get(url(families.a1)).json() == {**body, "saved": True}
    assert ChildGameplaySettings.objects.filter(child=families.a1).count() == 1


def test_a_partial_update_keeps_the_other_field(api, families):
    client = api(families.a)
    patch(client, families.a1, {"platforming": "CHALLENGE"})
    saved = patch(client, families.a1, {"easiestAllowed": "STANDARD"}).json()
    assert saved == {"platforming": "CHALLENGE", "easiestAllowed": "STANDARD", "saved": True}


def test_each_child_has_their_own_setting(api, families):
    client = api(families.a)
    patch(client, families.a1, {"platforming": "CHALLENGE"})
    assert client.get(url(families.a2)).json() == DEFAULTS


def test_the_setting_is_independent_of_the_age_band(api, families):
    client = api(families.a)
    patch(client, families.a1, {"platforming": "RELAXED"})
    for band in ("SPROUT", "EXPLORER", "PATHFINDER"):
        families.a1.age_band = band
        families.a1.save(update_fields=["age_band"])
        assert client.get(url(families.a1)).json()["platforming"] == "RELAXED"
    # And a Sprout's default is Standard too (O-3: one default for every child).
    families.a2.age_band = "SPROUT"
    families.a2.save(update_fields=["age_band"])
    assert client.get(url(families.a2)).json() == DEFAULTS


@pytest.mark.parametrize(
    "body",
    [
        {"platforming": "EASY"},
        {"platforming": "relaxed"},
        {"platforming": None},
        {"platforming": 1},
        {"easiestAllowed": "HARD"},
        {"platforming": "STANDARD", "cameraMode": "FOLLOW"},
        {"setting": "STANDARD"},
        {},
        ["STANDARD"],
        "STANDARD",
        # The child's visit range may not be harder than the setting itself.
        {"platforming": "RELAXED", "easiestAllowed": "STANDARD"},
        {"platforming": "STANDARD", "easiestAllowed": "CHALLENGE"},
    ],
)
def test_invalid_updates_are_refused_and_save_nothing(api, families, body):
    response = patch(api(families.a), families.a1, body)
    assert response.status_code == 400, response.json()
    assert not ChildGameplaySettings.objects.exists()


def test_lowering_the_setting_below_the_childs_range_is_refused(api, families):
    client = api(families.a)
    patch(client, families.a1, {"platforming": "CHALLENGE", "easiestAllowed": "CHALLENGE"})
    assert patch(client, families.a1, {"platforming": "STANDARD"}).status_code == 400
    assert client.get(url(families.a1)).json()["platforming"] == "CHALLENGE"
    both = {"platforming": "STANDARD", "easiestAllowed": "STANDARD"}
    assert patch(client, families.a1, both).status_code == 200


# --- deny by default --------------------------------------------------------------------------


def test_no_token_is_401_for_read_and_write(api, families):
    assert api().get(url(families.a1)).status_code == 401
    assert patch(api(), families.a1, {"platforming": "RELAXED"}).status_code == 401
    assert not ChildGameplaySettings.objects.exists()


def test_another_familys_child_is_a_404_for_read_and_write(api, families):
    intruder = api(families.b)
    patch(api(families.a), families.a1, {"platforming": "CHALLENGE"})
    assert intruder.get(url(families.a1)).status_code == 404
    assert patch(intruder, families.a1, {"platforming": "RELAXED"}).status_code == 404
    assert ChildGameplaySettings.objects.get(child=families.a1).platforming == "CHALLENGE"
    assert not ChildGameplaySettings.objects.filter(child__parent=families.b).exists()


def test_an_unknown_child_is_the_same_404(api, families):
    import uuid

    client = api(families.a)
    unknown = f"/api/v1/children/{uuid.uuid4()}/gameplay-settings/"
    assert client.get(unknown).status_code == 404
    other = api(families.a).get(url(families.b1))
    assert other.status_code == 404
    assert other.json()["error"]["code"] == client.get(unknown).json()["error"]["code"]


def test_other_verbs_are_refused(api, families):
    client = api(families.a)
    assert client.post(url(families.a1), {}, content_type="application/json").status_code == 405
    assert client.put(url(families.a1), {}, content_type="application/json").status_code == 405
    assert client.delete(url(families.a1)).status_code == 405


def test_the_game_runtime_cannot_read_or_change_the_setting(treasure, api):
    """The WebView's game cookie authenticates region play only: the parent's setting is 401."""
    child = treasure.families.a1
    runtime = open_runtime(api(treasure.families.a), child)
    assert runtime.get(url(child)).status_code == 401
    response = runtime.client.patch(
        url(child),
        data=json.dumps({"platforming": "RELAXED"}),
        content_type="application/json",
        HTTP_X_LAI_GAME_CSRF=runtime.client.get("/api/v1/game-session/").json()["csrfToken"],
    )
    assert response.status_code == 401
    assert not ChildGameplaySettings.objects.exists()
    # It still gets the setting the parent chose, read-only, in the region it plays.
    assert runtime.get(f"/api/v1/children/{child.pk}/regions/{REGION}/").json()["platforming"]


# --- the engine reads it from the region bootstrap --------------------------------------------


def test_the_region_bootstrap_serves_the_setting(treasure, api):
    client = api(treasure.families.a)
    child = treasure.families.a1
    assert bootstrap(client, child) == {"setting": "STANDARD", "easiestAllowed": "RELAXED"}
    patch(client, child, {"platforming": "CHALLENGE", "easiestAllowed": "STANDARD"})
    assert bootstrap(client, child) == {"setting": "CHALLENGE", "easiestAllowed": "STANDARD"}
    assert bootstrap(client, treasure.families.a2)["setting"] == "STANDARD"


def test_the_region_route_cannot_change_the_setting(treasure, api):
    client = api(treasure.families.a)
    child = treasure.families.a1
    region = f"/api/v1/children/{child.pk}/regions/{REGION}/"
    body = json.dumps({"platforming": {"setting": "RELAXED"}})
    assert client.patch(region, body, content_type="application/json").status_code == 405
    assert not ChildGameplaySettings.objects.exists()


# --- an easier setting never changes what is learned or earned --------------------------------


def test_identical_play_under_relaxed_and_challenge_records_identically(treasure, api):
    publish_stages()
    client = api(treasure.families.a)
    patch(client, treasure.families.a1, {"platforming": "RELAXED"})
    patch(client, treasure.families.a2, {"platforming": "CHALLENGE", "easiestAllowed": "CHALLENGE"})
    relaxed = Play(client, treasure.families.a1)
    challenge = Play(client, treasure.families.a2)
    play_every_stage(relaxed, wrong_first=True)
    play_every_stage(challenge, wrong_first=True)
    assert record(relaxed.child) == record(challenge.child)
    assert record(relaxed.child)["evidence"]


# --- the child's per-visit easier choice (#187, #201) ---------------------------------------

MAP = "cove-treasure-map"
#: The child's per-visit "make it easier" pick is client state, clamped to
#: [easiestAllowed, setting] and never sent to Django (#201, agreed with LAI 04). If a client
#: ever sent it with an answer, the server refuses the whole request and records nothing, so the
#: pick can never lower, mark or change a grade, evidence, mastery or a reward.
VISIT_CHOICE_FIELDS = ("platforming", "visitPlatformingChoice", "easiestAllowed")


def _at_the_map(treasure, api) -> Play:
    publish_stages()
    play = Play(api(treasure.families.a), treasure.families.a1)
    play.accept()
    for n in (1, 2, 3):
        play.solve(f"cove-map-piece-{n}")
    return play


@pytest.mark.parametrize("field", VISIT_CHOICE_FIELDS)
def test_an_answer_carrying_a_visit_choice_is_refused_and_records_nothing(treasure, api, field):
    play = _at_the_map(treasure, api)
    before = record(play.child)
    url = f"{play.base}sessions/{play.session}/puzzles/{MAP}/solve/"
    beside = post(play.client, url, {"submission": play.right(MAP), field: "RELAXED"})
    inside = post(play.client, url, {"submission": {**play.right(MAP), field: "RELAXED"}})
    assert beside.status_code == 400, beside.json()
    assert inside.status_code == 400, inside.json()
    assert record(play.child) == before


def test_after_a_refused_visit_choice_the_same_answer_earns_the_full_record(treasure, api):
    """The refusal costs nothing: the next plain answer is graded and recorded as usual."""
    refused = _at_the_map(treasure, api)
    url = f"{refused.base}sessions/{refused.session}/puzzles/{MAP}/solve/"
    post(refused.client, url, {"submission": refused.right(MAP), "platforming": "RELAXED"})
    refused.solve(MAP)

    plain = Play(refused.client, treasure.families.a2)
    plain.accept()
    for n in (1, 2, 3):
        plain.solve(f"cove-map-piece-{n}")
    plain.solve(MAP)

    assert record(refused.child) == record(plain.child)
    assert record(refused.child)["evidence"]


#: The only code that may read the setting. Grading, evidence, mastery, rewards and scoring
#: never import it, so an easier setting cannot reduce what a child achieves (O-3).
READERS = {
    "apps/game_sessions/gameplay_settings.py",
    "apps/game_sessions/play_state.py",
}


def test_only_the_settings_api_and_the_bootstrap_read_the_setting():
    readers = set()
    for path in (_LAI / "apps").rglob("*.py"):
        if "/tests/" in str(path) or "/migrations/" in str(path):
            continue
        source = path.read_text(encoding="utf-8")
        names = {
            node.id if isinstance(node, ast.Name) else node.attr
            for node in ast.walk(ast.parse(source))
            if isinstance(node, ast.Name | ast.Attribute)
        }
        if names & {
            "ChildGameplaySettings",
            "platforming_payload",
            "settings_for",
            "gameplay_settings",
        }:
            readers.add(str(path.relative_to(_LAI)))
    assert readers - {"apps/game_sessions/urls.py"} == READERS


# --- storage ----------------------------------------------------------------------------------


def test_one_row_per_child_and_the_database_refuses_a_bad_range(families):
    ChildGameplaySettings.objects.create(child=families.a1)
    with pytest.raises(IntegrityError), transaction.atomic():
        ChildGameplaySettings.objects.create(child=families.a1)
    with pytest.raises(IntegrityError), transaction.atomic():
        ChildGameplaySettings.objects.create(
            child=families.a2, platforming="RELAXED", easiest_allowed="CHALLENGE"
        )
    with pytest.raises(IntegrityError), transaction.atomic():
        ChildGameplaySettings.objects.create(child=families.b1, platforming="TURBO")


def test_the_setting_goes_with_the_child(api, families):
    patch(api(families.a), families.a1, {"platforming": "RELAXED"})
    delete_child_profile(families.a, families.a1.pk)
    assert not ChildGameplaySettings.objects.exists()
