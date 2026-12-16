"""Deny by default, exhaustively, for the credentials main has today (LAI-AUTH-03 on main).

`test_tenant_isolation.py` proves the pattern on probe routes and checks statically that every
real route is child-scoped. These tests send real requests, generated from the URL configuration,
so a new child route or method is covered the moment it exists, and they fail if a view stops
resolving its child through the signed-in parent:

1. Every child-scoped route and method, called by one parent for another family's child, is the
   same 404 as an unknown id, and writes nothing to any child-owned table.
2. The game runtime cookie (ADR-036), the only child-bound credential on main, aimed at a sibling
   or at another family's child, gets 404 on every route it is accepted by and 401 on every other
   child route, and writes nothing.

The child-session credential of PR #119 (ADR-075) has its own sweep, which stacks on that work.
"""

import re
import uuid

import pytest
from django.apps import apps as django_apps
from django.urls import URLPattern, URLResolver

from apps.core.models import ChildOwnedModel
from apps.game_sessions.runtime_auth import (
    GameRuntimeAccessMixin,
    GameSessionCookieAuthentication,
)
from apps.users.scoping import ChildScopedMixin

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

METHODS = ("get", "post", "put", "patch", "delete")
_PARAM = re.compile(r"<(?:(\w+):)?(\w+)>")
_PLACEHOLDER_ID = uuid.UUID("00000000-0000-4000-8000-000000000001")


def _walk(patterns, prefix=""):
    for entry in patterns:
        if isinstance(entry, URLResolver):
            yield from _walk(entry.url_patterns, prefix + str(entry.pattern))
        elif isinstance(entry, URLPattern):
            yield prefix + str(entry.pattern), entry.callback


def _child_routes() -> dict[str, type]:
    """Every child-scoped API route in the real URL configuration, with its view class."""
    from config import urls

    found = {}
    for route, callback in _walk(urls.urlpatterns):
        cls = getattr(callback, "cls", None)
        if cls is not None and issubclass(cls, ChildScopedMixin) and "<uuid:child_id>" in route:
            found[route] = cls
    return found


def _requests(only=None):
    for route, cls in sorted(_child_routes().items()):
        if only is not None and not only(cls):
            continue
        for method in METHODS:
            if hasattr(cls, method):
                yield route, method


def _accepts_cookie(cls) -> bool:
    """Routes the game cookie authenticates: runtime views that keep the cookie class. Bearer-only
    variants (`npcs.api.bearer_only`) drop it and answer a cookie with 401."""
    return issubclass(cls, GameRuntimeAccessMixin) and (
        GameSessionCookieAuthentication in cls.authentication_classes
    )


def _path(route: str, child) -> str:
    """A concrete URL: the given child, a fixed placeholder for other ids and slugs."""

    def fill(match):
        converter, name = match.group(1), match.group(2)
        if name == "child_id":
            return str(child.pk)
        return str(_PLACEHOLDER_ID) if converter == "uuid" else "an-example"

    return "/" + _PARAM.sub(fill, route)


def _send(client, method, path, **headers):
    if method == "get":
        return client.get(path, **headers)
    return getattr(client, method)(path, "{}", content_type="application/json", **headers)


def _child_owned_counts() -> dict[str, int]:
    """Row counts of every child-owned table: a refused request must change none of them."""
    return {
        model._meta.label: model.objects.count()
        for model in django_apps.get_models()
        if issubclass(model, ChildOwnedModel) and not model._meta.abstract
    }


def test_the_inventory_is_not_empty():
    """Guards the sweep itself: an empty walk would pass vacuously."""
    assert len(list(_requests())) > 100
    assert len(list(_requests(_accepts_cookie))) > 10


@pytest.mark.parametrize("actor, target", [("a", "b1"), ("b", "a2")])
def test_every_child_route_and_method_is_404_for_another_familys_child(
    families, api, actor, target
):
    client = api(getattr(families, actor))
    other = getattr(families, target)
    before = _child_owned_counts()
    wrong = []
    for route, method in _requests():
        response = _send(client, method, _path(route, other))
        # 405 is not a leak (the method is refused before any lookup), but every view method
        # walked here is implemented, so anything but 404 is a finding worth reading.
        if response.status_code != 404:
            wrong.append((method.upper(), route, response.status_code))
    assert wrong == []
    assert _child_owned_counts() == before


def test_a_foreign_child_and_an_unknown_child_answer_alike_on_every_route(families, api):
    client = api(families.a)

    class Unknown:
        pk = uuid.uuid4()

    differs = []
    for route, method in _requests():
        foreign = _send(client, method, _path(route, families.b1))
        unknown = _send(client, method, _path(route, Unknown))
        if foreign.status_code != unknown.status_code:
            differs.append((method.upper(), route, foreign.status_code, unknown.status_code))
    assert differs == []


@pytest.mark.parametrize("target", ["a2", "b1"])
def test_the_game_cookie_never_reaches_another_child_on_any_route(treasure, api, target):
    from apps.game_sessions.tests.test_game_launch import open_runtime

    families = treasure.families
    runtime = open_runtime(api(families.a), families.a1)
    csrf = runtime.client.get("/api/v1/game-session/").json()["csrfToken"]
    other = getattr(families, target)
    before = _child_owned_counts()
    wrong = []
    for route, method in _requests():
        response = _send(runtime.client, method, _path(route, other), HTTP_X_LAI_GAME_CSRF=csrf)
        # The cookie's own routes resolve the child and refuse it (404); every other child route
        # does not accept the cookie at all (401). Either way, nothing about the child is served.
        expected = 404 if _accepts_cookie(_child_routes()[route]) else 401
        if response.status_code != expected:
            wrong.append((method.upper(), route, response.status_code))
    assert wrong == []
    assert _child_owned_counts() == before
