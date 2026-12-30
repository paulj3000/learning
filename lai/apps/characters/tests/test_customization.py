"""The parent's switch and the audit of who changed a look (ADR-097, owner decision 2026-12-30)."""

import pytest

from apps.characters.models import AppendOnlyViolation, AvatarChangeEvent, ChildAvatarSelection
from apps.characters.tests.test_selection_api import (  # noqa: F401  (fixtures and helpers)
    cae,
    options_url,
    put,
    selection_url,
    world,
)

# `world` and `cae` are pytest fixtures imported from the selection tests, so F811 is expected.
# ruff: noqa: F811
pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def switch_url(child):
    return f"/api/v1/children/{child.pk}/avatar/customization/"


def test_the_switch_is_off_by_default_and_options_show_it(api, families, cognito, world):
    client = api(families.a)
    assert client.get(switch_url(families.a1)).json() == {"childMayChange": False}
    assert client.get(options_url(families.a1)).json()["customization"] == {"childMayChange": False}


def test_a_parent_turns_the_switch_on_and_off_and_it_is_audited(api, families, cognito, world):
    client = api(families.a)
    assert put(client, switch_url(families.a1), {"childMayChange": True}).json() == {
        "childMayChange": True
    }
    assert client.get(options_url(families.a1)).json()["customization"] == {"childMayChange": True}
    put(client, switch_url(families.a1), {"childMayChange": False})
    events = AvatarChangeEvent.objects.filter(child=families.a1)
    assert list(events.values_list("actor", "action")) == [
        ("PARENT", "SWITCH_ON"),
        ("PARENT", "SWITCH_OFF"),
    ]


@pytest.mark.parametrize(
    "body",
    [{}, {"childMayChange": "yes"}, {"childMayChange": 1}, {"childMayChange": True, "x": 1}, []],
)
def test_the_switch_takes_exactly_one_boolean(api, families, cognito, world, body):
    response = put(api(families.a), switch_url(families.a1), body)
    assert response.status_code == 400
    families.a1.refresh_from_db()
    assert families.a1.avatar_customization_enabled is False
    assert not AvatarChangeEvent.objects.exists()


def test_another_familys_child_is_a_404_for_the_switch(api, families, cognito, world):
    client = api(families.a)
    assert client.get(switch_url(families.b1)).status_code == 404
    assert put(client, switch_url(families.b1), {"childMayChange": True}).status_code == 404
    families.b1.refresh_from_db()
    assert families.b1.avatar_customization_enabled is False


def test_the_switch_needs_authentication_and_the_flag(
    client, api, families, cognito, world, settings
):
    assert client.get(switch_url(families.a1)).status_code == 401
    settings.LAI_CAE_ENABLED = False
    assert api(families.a).get(switch_url(families.a1)).status_code == 404


def test_a_parent_can_always_choose_reset_and_override_even_with_the_switch_off(
    api,
    families,
    cognito,
    world,  # noqa: F811
):
    client = api(families.a)
    assert put(client, selection_url(families.a1), {"parts": {"skin": "moss"}}).status_code == 200
    assert client.delete(selection_url(families.a1)).status_code == 204
    assert not ChildAvatarSelection.objects.filter(child=families.a1).exists()
    assert list(
        AvatarChangeEvent.objects.filter(child=families.a1).values_list("actor", "action")
    ) == [("PARENT", "SELECT"), ("PARENT", "RESET")]


def test_the_audit_holds_no_part_keys_or_text(api, families, cognito, world):
    put(api(families.a), selection_url(families.a1), {"parts": {"skin": "moss"}})
    event = AvatarChangeEvent.objects.get()
    assert {f.name for f in event._meta.get_fields() if f.concrete} == {
        "id",
        "child",
        "actor",
        "action",
        "at",
    }
    assert "moss" not in f"{event.actor}{event.action}"


def test_an_audit_event_cannot_be_rewritten(families, db):
    event = AvatarChangeEvent.objects.create(child=families.a1, actor="PARENT", action="RESET")
    event.action = "SELECT"
    with pytest.raises(AppendOnlyViolation):
        event.save()


def test_a_refused_choice_leaves_no_audit_event(api, families, cognito, world):
    assert (
        put(api(families.a), selection_url(families.a1), {"parts": {"skin": "no"}}).status_code
        == 400
    )
    assert not AvatarChangeEvent.objects.exists()
