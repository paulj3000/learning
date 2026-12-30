"""A child session on the CAE avatar routes (ADR-097; owner decision 2026-12-30, Option 2).

A child's own session reaches exactly three routes and methods: `GET avatar/options/`,
`PUT avatar/selection/` and `DELETE avatar/selection/`, for their own child, and only while the
parent's per-child switch `avatar_customization_enabled` is on (default off). Everything else in
the avatar family, and every other child, stays refused. The route sweep in
`test_child_session_isolation_sweep.py` and the allow-list pins in `test_child_session_routes.py`
still deny every route outside `CHILD_SESSION_ROUTES`.
"""

import json

import pytest

from apps.characters.models import AvatarChangeEvent, ChildAvatarSelection
from apps.characters.tests.test_selection_api import cae, world  # noqa: F401  (fixtures)
from apps.users.child_session import CHILD_SESSION_ROUTES

from .test_child_session_isolation_sweep import _path, zinnia  # noqa: F401

# ruff: noqa: F811
pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

OPTIONS = "api/v1/children/<uuid:child_id>/avatar/options/"
SELECTION = "api/v1/children/<uuid:child_id>/avatar/selection/"
SWITCH = "api/v1/children/<uuid:child_id>/avatar/customization/"


def url(route, child):
    return _path(route, child)


def send(client, csrf, method, route, child, body=None):
    path = url(route, child)
    if method == "get":
        return client.get(path)
    data = json.dumps({} if body is None else body)
    return getattr(client, method)(
        path, data, content_type="application/json", HTTP_X_LAI_CHILD_CSRF=csrf
    )


def switch(child, enabled):
    from apps.users.models import ChildProfile

    ChildProfile.objects.filter(pk=child.pk).update(avatar_customization_enabled=enabled)
    child.refresh_from_db()


def test_the_allow_list_has_exactly_the_three_avatar_entries():
    assert CHILD_SESSION_ROUTES[OPTIONS] == frozenset({"GET", "HEAD", "OPTIONS"})
    assert CHILD_SESSION_ROUTES[SELECTION] == frozenset({"PUT", "DELETE"})
    assert SWITCH not in CHILD_SESSION_ROUTES  # the parent's switch is never a child route


# --- the switch is off (the default) -------------------------------------------------------------


@pytest.mark.parametrize(
    ("method", "route"), [("get", OPTIONS), ("put", SELECTION), ("delete", SELECTION)]
)
def test_switch_off_refuses_the_child_with_a_403_that_says_why(zinnia, world, method, route):
    client, csrf, me = zinnia
    assert me.avatar_customization_enabled is False
    response = send(client, csrf, method, route, me, {"parts": {"skin": "moss"}})
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "avatar_customization_off"
    assert not ChildAvatarSelection.objects.filter(child=me).exists()
    assert not AvatarChangeEvent.objects.exists()


# --- the switch is on ----------------------------------------------------------------------------


def test_switch_on_the_child_reads_options_changes_and_resets_their_own_look(zinnia, world):
    client, csrf, me = zinnia
    switch(me, True)
    options = send(client, csrf, "get", OPTIONS, me)
    assert options.status_code == 200
    assert options.json()["customization"] == {"childMayChange": True}
    saved = send(client, csrf, "put", SELECTION, me, {"parts": {"skin": "moss"}})
    assert saved.status_code == 200 and saved.json() == {"parts": {"skin": "moss"}}
    assert ChildAvatarSelection.objects.get(child=me).parts == {"skin": "moss"}
    assert send(client, csrf, "delete", SELECTION, me).status_code == 204
    assert not ChildAvatarSelection.objects.filter(child=me).exists()
    events = list(AvatarChangeEvent.objects.filter(child=me).values_list("actor", "action"))
    assert events == [("CHILD", "SELECT"), ("CHILD", "RESET")]


def test_a_child_cannot_choose_a_part_that_was_not_offered(zinnia, world):
    client, csrf, me = zinnia
    switch(me, True)
    for parts in ({"skin": "nope"}, {"cape": "moss"}, {"skin": 3}, "skin=moss"):
        response = send(client, csrf, "put", SELECTION, me, {"parts": parts})
        assert response.status_code == 400, parts
    assert not ChildAvatarSelection.objects.filter(child=me).exists()
    assert not AvatarChangeEvent.objects.exists()


def test_a_child_write_needs_the_csrf_header(zinnia, world):
    client, _csrf, me = zinnia
    switch(me, True)
    response = send(client, "wrong", "put", SELECTION, me, {"parts": {"skin": "moss"}})
    assert response.status_code == 403
    assert not ChildAvatarSelection.objects.filter(child=me).exists()


def test_the_flag_off_is_a_404_even_with_the_switch_on(zinnia, world, settings):
    client, csrf, me = zinnia
    switch(me, True)
    settings.LAI_CAE_ENABLED = False
    for method, route in (("get", OPTIONS), ("put", SELECTION), ("delete", SELECTION)):
        assert send(client, csrf, method, route, me).status_code == 404


# --- isolation and everything else stays refused -------------------------------------------------


@pytest.mark.parametrize("target", ["a2", "b1"])
@pytest.mark.parametrize(
    ("method", "route"), [("get", OPTIONS), ("put", SELECTION), ("delete", SELECTION)]
)
def test_a_child_reaches_no_other_childs_look_even_with_every_switch_on(
    families,
    zinnia,
    world,
    target,
    method,
    route,  # noqa: F811
):
    client, csrf, me = zinnia
    other = getattr(families, target)
    switch(me, True)
    switch(other, True)
    response = send(client, csrf, method, route, other, {"parts": {"skin": "moss"}})
    assert response.status_code == 404
    assert not ChildAvatarSelection.objects.filter(child=other).exists()


@pytest.mark.parametrize("method", ["get", "put", "delete"])
def test_a_child_session_never_reaches_the_parents_switch(zinnia, world, method):
    client, csrf, me = zinnia
    switch(me, True)
    response = send(client, csrf, method, SWITCH, me, {"childMayChange": True})
    assert response.status_code == 401
    me.refresh_from_db()
    assert me.avatar_customization_enabled is True


@pytest.mark.parametrize("method", ["get", "post", "patch"])
def test_a_child_session_is_refused_on_methods_off_the_list(zinnia, world, method):
    client, csrf, me = zinnia
    switch(me, True)
    wrong = {
        ("get", SELECTION),  # no read of the selection route
        ("post", OPTIONS),
        ("patch", SELECTION),
    }
    for route in (OPTIONS, SELECTION):
        if (method, route) in wrong or method in {"post", "patch"}:
            assert send(client, csrf, method, route, me).status_code == 401


def test_the_game_runtime_cookie_is_not_accepted(families, world):
    from django.test import Client

    anonymous = Client()
    for route in (OPTIONS, SELECTION, SWITCH):
        assert anonymous.get(url(route, families.a1)).status_code == 401
