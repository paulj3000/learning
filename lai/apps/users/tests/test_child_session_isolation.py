"""Deny by default, exhaustively: every child route against a child session (ADR-075, AUTH-03).

`test_child_session_routes.py` pins the allowlist statically and `test_child_sign_in.py` samples
requests. These tests generate the requests from the URL configuration itself, so a new route or
method is covered the moment it exists:

1. Every allowlisted route and method, aimed at a sibling or at another family's child, is the
   same 404 as an unknown id.
2. Every child route or method that is not on the allowlist answers a child session with 401,
   even for the session's own child.
3. Progress written through a child session belongs to that child: the parent sees the same row,
   and no sibling or other family gains one.
"""

import re
import uuid

import pytest

from apps.users.child_session import CHILD_SESSION_ROUTES, _normalized
from apps.users.scoping import ChildScopedMixin
from apps.users.tests.test_child_session_routes import _routes

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

METHODS = ("get", "post", "put", "patch", "delete")
_PARAM = re.compile(r"<(?:(\w+):)?(\w+)>")
_OTHER_ID = uuid.UUID("00000000-0000-4000-8000-000000000001")


def _path(route: str, child) -> str:
    """A concrete URL for a route pattern: the given child, placeholder ids and slugs."""

    def fill(match):
        converter, name = match.group(1), match.group(2)
        if name == "child_id":
            return str(child.pk)
        return str(_OTHER_ID) if converter == "uuid" else "an-example"

    return "/" + _PARAM.sub(fill, route)


def _child_routes() -> dict[str, type]:
    """Every child-scoped route in the URL configuration, keyed by its allowlist spelling."""
    found = {}
    for route, callback in _routes().items():
        cls = getattr(callback, "cls", None)
        if cls is not None and issubclass(cls, ChildScopedMixin) and "<uuid:child_id>" in route:
            found[_normalized(route)] = cls
    return found


def _allowed_requests():
    for route, methods in sorted(CHILD_SESSION_ROUTES.items()):
        for method in sorted(m.lower() for m in methods - {"HEAD", "OPTIONS"}):
            yield route, method


def _refused_requests():
    for route, cls in sorted(_child_routes().items()):
        allowed = CHILD_SESSION_ROUTES.get(route, frozenset())
        for method in METHODS:
            if hasattr(cls, method) and method.upper() not in allowed:
                yield route, method


def _send(client, method, path, csrf):
    return getattr(client, method)(
        path, {}, content_type="application/json", HTTP_X_LAI_CHILD_CSRF=csrf
    )


def test_the_inventories_are_not_empty():
    assert len(list(_allowed_requests())) > 50
    assert len(list(_refused_requests())) > 20


@pytest.mark.parametrize("who", ["a2", "b1"])
def test_every_allowlisted_request_for_another_child_is_404(families, provision, sign_in, who):
    client, body = sign_in(provision(families.a, families.a1))
    other = getattr(families, who)
    wrong = []
    for route, method in _allowed_requests():
        response = _send(client, method, _path(route, other), body["csrfToken"])
        if response.status_code != 404:
            wrong.append((method.upper(), route, response.status_code))
    assert wrong == []


def test_every_request_off_the_allowlist_is_401_even_for_the_own_child(
    families, provision, sign_in
):
    client, body = sign_in(provision(families.a, families.a1))
    wrong = []
    for route, method in _refused_requests():
        response = _send(client, method, _path(route, families.a1), body["csrfToken"])
        if response.status_code != 401:
            wrong.append((method.upper(), route, response.status_code))
    assert wrong == []


def test_a_deleted_route_or_method_never_reaches_a_child_session(families, provision, sign_in):
    """No allowlisted entry grants DELETE, so every reset stays the parent's."""
    client, body = sign_in(provision(families.a, families.a1))
    for route, cls in _child_routes().items():
        if hasattr(cls, "delete"):
            response = _send(client, "delete", _path(route, families.a1), body["csrfToken"])
            assert response.status_code == 401, route


def test_progress_written_by_a_child_session_belongs_to_that_child(
    families, provision, sign_in, api
):
    from apps.progression.models import WorldChange

    client, body = sign_in(provision(families.a, families.a1))
    change = {
        "locationSlug": "lantern-tide-pools",
        "changeType": "UNLOCK",
        "changeKey": "TIDE_GATE_OPEN",
    }
    path = f"/api/v1/children/{families.a1.pk}/world-changes/"
    csrf = {"HTTP_X_LAI_CHILD_CSRF": body["csrfToken"]}

    # The client cannot choose the owner: an owner field is refused and nothing is written.
    for field, value in (("child", families.b1.pk), ("childId", families.a2.pk)):
        sneaky = {**change, field: str(value)}
        refused = client.post(path, sneaky, content_type="application/json", **csrf)
        assert refused.status_code == 400, field
    assert not WorldChange.objects.exists()

    response = client.post(path, change, content_type="application/json", **csrf)
    assert response.status_code in (200, 201), response.content
    assert WorldChange.objects.filter(child=families.a1, change_key="TIDE_GATE_OPEN").count() == 1
    for other in (families.a2, families.b1, families.b2):
        assert not WorldChange.objects.filter(child=other).exists()

    # The parent sees the very same record through their own sign-in (one identity, AUTH-09).
    seen = api(families.a).get(path)
    assert seen.status_code == 200
    assert "TIDE_GATE_OPEN" in seen.content.decode()
    assert api(families.b).get(path).status_code == 404
