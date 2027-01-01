"""Options and selection API (CAE-04): every publication gate, isolation, erasure, flag off."""

import json

import pytest
from django.test import Client

from apps.avatars.tests.test_avatars import ready_fox
from apps.characters.models import (
    AppearanceDefinition,
    AppearancePart,
    ChildAvatarSelection,
    Rig,
    RigVersion,
)
from apps.characters.tests.helpers import force_status, make
from apps.characters.tests.spec_fixtures import humanoid_spec
from apps.characters.vocabulary import RigStatus

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


@pytest.fixture
def cae(settings):
    settings.LAI_CAE_ENABLED = True


def options_url(child):
    return f"/api/v1/children/{child.pk}/avatar/options/"


def selection_url(child):
    return f"/api/v1/children/{child.pk}/avatar/selection/"


def approved_rig(key="lai-humanoid"):
    rig = Rig.objects.create(key=key, display_name=key)
    version = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    version.approve()
    return version


def part(key, slot="skin", rigs=(), status="PUBLISHED", unlock=None):
    p = AppearancePart.objects.create(
        key=key,
        display_name=key.title(),
        slot=slot,
        kind="COLOUR",
        colour="#aabbcc",
        unlock=unlock or {"type": "FREE"},
    )
    p.rig_versions.set(rigs)
    force_status(AppearancePart.objects.filter(pk=p.pk), status)
    p.refresh_from_db()
    return p


@pytest.fixture
def world(cae, db):
    """FOX is customisable: a published composed appearance on an approved rig, two skins."""
    rig = approved_rig()
    appearance = make(
        AppearanceDefinition,
        key="fox-composed",
        display_name="Fox",
        kind="COMPOSED",
        rig_version=rig,
        allowed_slots=["skin", "hat"],
        default_parts={"skin": "sand"},
        status="PUBLISHED",
        base_asset=ready_fox().model_asset,
    )
    fox = ready_fox.__globals__["avatar"]("FOX")
    fox.appearance = appearance
    fox.save()
    return {
        "rig": rig,
        "appearance": appearance,
        "sand": part("sand", rigs=[rig]),
        "moss": part("moss", rigs=[rig]),
    }


def put(client, url, body):
    return client.put(url, data=json.dumps(body), content_type="application/json")


def slot_keys(body, slot="skin"):
    for entry in body["slots"]:
        if entry["slot"] == slot:
            return [o["key"] for o in entry["options"]]
    return None


# --- flag off ------------------------------------------------------------------------------------


def test_flag_off_the_routes_do_not_exist(api, families, cognito, settings):
    settings.LAI_CAE_ENABLED = False
    client = api(families.a)
    assert client.get(options_url(families.a1)).status_code == 404
    assert put(client, selection_url(families.a1), {"parts": {}}).status_code == 404
    assert client.delete(selection_url(families.a1)).status_code == 404


def test_flag_off_every_cae_route_is_404_for_every_method_even_with_cae_data(
    api, families, cognito, world, settings
):
    """The data exists (a published appearance, a saved choice); with the flag off the routes still
    do not."""
    client = api(families.a)
    assert put(client, selection_url(families.a1), {"parts": {"skin": "moss"}}).status_code == 200
    settings.LAI_CAE_ENABLED = False
    switch = f"/api/v1/children/{families.a1.pk}/avatar/customization/"
    assert client.get(options_url(families.a1)).status_code == 404
    assert put(client, selection_url(families.a1), {"parts": {}}).status_code == 404
    assert client.delete(selection_url(families.a1)).status_code == 404
    assert client.get(switch).status_code == 404
    assert put(client, switch, {"childMayChange": True}).status_code == 404


def test_flag_off_the_avatar_answer_is_byte_identical_with_cae_data_saved(
    api, families, cognito, world, settings
):
    """With a saved choice on a published appearance, flag off serves exactly the old answer; flag
    on only adds `appearance`."""
    client = api(families.a)
    assert put(client, selection_url(families.a1), {"parts": {"skin": "moss"}}).status_code == 200
    settings.LAI_CAE_ENABLED = False
    off = client.get(avatar_url(families.a1)).json()
    settings.LAI_CAE_ENABLED = True
    on = client.get(avatar_url(families.a1)).json()
    assert "appearance" in on
    assert json.dumps({k: v for k, v in on.items() if k != "appearance"}, sort_keys=True) == (
        json.dumps(off, sort_keys=True)
    )


# --- options and the publication gates (B2) ------------------------------------------------------


def test_a_child_with_no_composed_appearance_gets_no_slots(api, families, cognito, cae):
    ready_fox()
    body = api(families.a).get(options_url(families.a1)).json()
    assert body == {
        "slots": [],
        "selection": {"parts": {}},
        "customization": {"childMayChange": False},
    }


def test_published_parts_that_fit_are_offered_with_a_default(api, families, cognito, world):
    response = api(families.a).get(options_url(families.a1))
    assert response.status_code == 200 and response["Cache-Control"] == "private, no-cache"
    body = response.json()
    assert slot_keys(body) == ["moss", "sand"]
    assert body["slots"][0]["defaultKey"] == "sand"
    assert body["selection"]["parts"] == {"skin": "sand"}
    assert slot_keys(body, "hat") is None  # no usable hat: the slot is dropped


def test_options_carry_the_served_appearance_for_the_effective_selection(
    api, families, cognito, world
):
    body = api(families.a).get(options_url(families.a1)).json()
    document = body["appearance"]
    assert set(document) == {"key", "rig", "baseRef", "parts"}
    assert [p["key"] for p in document["parts"]] == list(body["selection"]["parts"].values())


def test_a_child_with_no_composed_appearance_has_no_appearance_key(api, families, cognito, cae):
    ready_fox()
    assert "appearance" not in api(families.a).get(options_url(families.a1)).json()


def test_an_option_with_an_unmet_unlock_is_not_offered(api, families, cognito, world):
    part("gold", rigs=[world["rig"]], unlock={"type": "ITEM", "key": "gold-skin"})
    body = api(families.a).get(options_url(families.a1)).json()
    keys = [o["key"] for entry in body["slots"] for o in entry["options"]]
    assert "gold" not in keys  # needs an item the child does not own
    assert "gold" not in [p["key"] for p in body["appearance"]["parts"]]


def test_each_offered_option_carries_a_read_only_preview_part(api, families, cognito, world):
    body = api(families.a).get(options_url(families.a1)).json()
    for entry in body["slots"]:
        for option in entry["options"]:
            assert set(option["part"]) == {"kind", "ref", "colour", "socket"}
            assert option["locked"] is False


@pytest.mark.parametrize("status", ["DRAFT", "IN_REVIEW", "APPROVED", "ARCHIVED"])
def test_gate_closed_a_part_that_is_not_published_is_not_offered(
    api, families, cognito, world, status
):
    force_status(AppearancePart.objects.filter(key="moss"), status)
    assert slot_keys(api(families.a).get(options_url(families.a1)).json()) == ["sand"]


@pytest.mark.parametrize("status", ["DRAFT", "IN_REVIEW", "APPROVED", "ARCHIVED"])
def test_gate_closed_an_appearance_that_is_not_published_offers_nothing(
    api, families, cognito, world, status
):
    force_status(AppearanceDefinition.objects.filter(pk=world["appearance"].pk), status)
    assert api(families.a).get(options_url(families.a1)).json()["slots"] == []


def test_gate_closed_an_archived_rig_offers_nothing(api, families, cognito, world):
    rig = world["rig"]
    rig.status = RigStatus.ARCHIVED
    rig.save()
    assert api(families.a).get(options_url(families.a1)).json()["slots"] == []


def test_gate_closed_a_tampered_rig_is_refused_by_the_reader(api, families, cognito, world):
    RigVersion.objects.filter(pk=world["rig"].pk).update(spec={"joints": {"x": "y"}})
    assert api(families.a).get(options_url(families.a1)).json()["slots"] == []


def test_gate_closed_a_part_for_another_rig_is_not_offered(api, families, cognito, world):
    other = approved_rig("other-humanoid")
    part("foreign", rigs=[other])
    assert "foreign" not in slot_keys(api(families.a).get(options_url(families.a1)).json())


def test_gate_closed_an_identity_that_is_not_available_is_not_customisable(
    api, families, cognito, world
):
    from apps.avatars.models import PlayerAvatar

    PlayerAvatar.objects.filter(avatar_key="FOX").update(status="DISABLED")
    assert api(families.a).get(options_url(families.a1)).json()["slots"] == []


def test_a_locked_part_is_not_offered_until_the_child_owns_the_item(
    api, families, cognito, world, monkeypatch
):
    part("gold", rigs=[world["rig"]], unlock={"type": "ITEM", "key": "gold-skin"})
    client = api(families.a)
    assert "gold" not in slot_keys(client.get(options_url(families.a1)).json())
    monkeypatch.setattr("apps.characters.unlocks.owned_item_ids", lambda child: {"gold-skin"})
    assert "gold" in slot_keys(client.get(options_url(families.a1)).json())


# --- selection -----------------------------------------------------------------------------------


def test_a_parent_saves_a_choice_and_it_persists(api, families, cognito, world):
    client = api(families.a)
    saved = put(client, selection_url(families.a1), {"parts": {"skin": "moss"}})
    assert saved.status_code == 200 and saved.json() == {"parts": {"skin": "moss"}}
    assert client.get(options_url(families.a1)).json()["selection"]["parts"] == {"skin": "moss"}


@pytest.mark.parametrize(
    ("parts", "code"),
    [
        ({"skin": "nope"}, "option_not_available"),
        ({"hat": "anything"}, "slot_not_offered"),
        ({"cape": "red"}, "slot_not_offered"),
        ({"skin": 3}, "selection_invalid"),
        ("skin=moss", "selection_invalid"),
        (None, "selection_invalid"),
    ],
)
def test_a_refused_choice_is_a_typed_400_and_saves_nothing(
    api, families, cognito, world, parts, code
):
    response = api(families.a).put(
        selection_url(families.a1),
        data=json.dumps({"parts": parts}),
        content_type="application/json",
    )
    assert response.status_code == 400
    assert response.json()["code"] == code and "moss" not in response.json()["message"]
    assert not ChildAvatarSelection.objects.exists()


def test_an_unpublished_or_locked_part_cannot_be_chosen(api, families, cognito, world):
    part("secret", rigs=[world["rig"]], status="DRAFT")
    part("gold", rigs=[world["rig"]], unlock={"type": "ITEM", "key": "gold-skin"})
    client = api(families.a)
    for key in ("secret", "gold"):
        r = put(client, selection_url(families.a1), {"parts": {"skin": key}})
        assert r.status_code == 400 and r.json()["code"] == "option_not_available"


def test_a_choice_for_a_non_customisable_child_is_refused(api, families, cognito, cae):
    ready_fox()
    r = put(api(families.a), selection_url(families.a1), {"parts": {"skin": "x"}})
    assert r.status_code == 400 and r.json()["code"] == "not_customisable"


def test_a_part_retired_after_saving_falls_back_to_the_default(api, families, cognito, world):
    client = api(families.a)
    put(client, selection_url(families.a1), {"parts": {"skin": "moss"}})
    force_status(AppearancePart.objects.filter(key="moss"), "ARCHIVED")
    assert client.get(options_url(families.a1)).json()["selection"]["parts"] == {"skin": "sand"}


def test_delete_resets_to_the_default(api, families, cognito, world):
    client = api(families.a)
    put(client, selection_url(families.a1), {"parts": {"skin": "moss"}})
    assert client.delete(selection_url(families.a1)).status_code == 204
    assert not ChildAvatarSelection.objects.exists()
    assert client.get(options_url(families.a1)).json()["selection"]["parts"] == {"skin": "sand"}


# --- isolation and erasure (B6) ------------------------------------------------------------------


def test_another_familys_child_is_a_404_for_every_method_and_auth_is_required(
    api, families, cognito, world
):
    client = api(families.a)
    assert client.get(options_url(families.b1)).status_code == 404
    assert put(client, selection_url(families.b1), {"parts": {}}).status_code == 404
    assert client.delete(selection_url(families.b1)).status_code == 404
    assert Client().get(options_url(families.a1)).status_code == 401
    assert Client().put(selection_url(families.a1)).status_code == 401


def test_a_siblings_choice_never_appears_for_another_child(api, families, cognito, world):
    client = api(families.a)
    put(client, selection_url(families.a1), {"parts": {"skin": "moss"}})
    families.a2.avatar_key = "FOX"
    families.a2.save()
    # The sibling sees the default, never the first child's choice, and has no saved row.
    assert client.get(options_url(families.a2)).json()["selection"]["parts"] == {"skin": "sand"}
    assert ChildAvatarSelection.objects.for_child(families.a2).count() == 0


def test_the_selection_is_erased_with_the_child(api, families, cognito, world):
    put(api(families.a), selection_url(families.a1), {"parts": {"skin": "moss"}})
    assert ChildAvatarSelection.objects.count() == 1
    families.a1.delete()
    assert ChildAvatarSelection.objects.count() == 0


def test_the_answer_carries_no_child_data(api, families, cognito, world):
    client = api(families.a)
    put(client, selection_url(families.a1), {"parts": {"skin": "moss"}})
    text = client.get(options_url(families.a1)).content.decode()
    assert families.a1.nickname not in text and str(families.a1.pk) not in text


# --- the resolved appearance on GET /avatar/ (the runtime's read) ---------------------------------


def avatar_url(child):
    return f"/api/v1/children/{child.pk}/avatar/"


def test_the_avatar_answer_names_the_chosen_parts_when_cae_is_on(api, families, cognito, world):
    client = api(families.a)
    put(client, selection_url(families.a1), {"parts": {"skin": "moss"}})
    body = client.get(avatar_url(families.a1)).json()
    assert body["model"]["ref"] == "player-fox"  # the whole model is still described
    appearance = body["appearance"]
    rig = appearance["rig"]
    assert (rig["key"], rig["version"]) == ("lai-humanoid", 1)
    assert rig["joints"]["head"] and rig["sockets"]["head"] and rig["socketOffsets"] == {}
    assert rig["clips"]["required"] == ["idle"] and rig["clips"]["libraryRef"] is None
    assert appearance["parts"] == [
        {
            "slot": "skin",
            "key": "moss",
            "kind": "COLOUR",
            "ref": None,
            "colour": "#aabbcc",
            "socket": None,
        }
    ]


def test_the_avatar_answer_is_unchanged_when_cae_is_off(api, families, cognito, world, settings):
    settings.LAI_CAE_ENABLED = False
    assert "appearance" not in api(families.a).get(avatar_url(families.a1)).json()


def test_the_whole_model_is_served_when_no_composed_appearance_exists(api, families, cognito, cae):
    ready_fox()
    body = api(families.a).get(avatar_url(families.a1)).json()
    assert "appearance" not in body and body["model"]["ref"] == "player-fox"


def test_a_retired_part_drops_out_of_the_resolved_answer(api, families, cognito, world):
    client = api(families.a)
    put(client, selection_url(families.a1), {"parts": {"skin": "moss"}})
    force_status(AppearancePart.objects.filter(key="moss"), "ARCHIVED")
    parts = client.get(avatar_url(families.a1)).json()["appearance"]["parts"]
    assert [p["key"] for p in parts] == ["sand"]
