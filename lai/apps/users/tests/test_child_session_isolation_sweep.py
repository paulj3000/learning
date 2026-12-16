"""The child session, exhaustively (LAI-AUTH-03 child half of PR #238, on LAI-08 child sign-in v2).

`test_child_session_routes.py` pins the allowlist statically and `test_child_sign_in.py` proves
the credential on chosen routes. These tests send real requests generated from the URL
configuration with a real child session (the child's own cookie and CSRF token, no parent token),
so every route and method is covered the moment it exists:

1. Cross-child and cross-family: on every child-scoped route and implemented method, a session
   aimed at a sibling, another family's child or an unknown id gets 404 where the route allows a
   child session and 401 where it does not; the answers for a foreign and an unknown child are
   the same; nothing child-owned is written.
2. Parent versus child on the child's own id: every route or method outside the allowlist is
   401 and writes nothing.
3. Outside child routes, the cookie (with its CSRF token) gets exactly what an anonymous request
   gets: it is never a parent credential.
4. What an allowed read returns names no sibling and no other family's child, so a view that
   reads parent-wide data through `request.user` (the parent, for a child session) is caught.
5. Revocation and expiry: once the parent signs the child out everywhere, or the session has
   expired, every allowed route answers 401.
"""

import re
import uuid
from datetime import timedelta

import pytest
from django.apps import apps as django_apps
from django.urls import URLPattern, URLResolver
from django.utils import timezone

from apps.core.models import ChildOwnedModel
from apps.users import child_auth
from apps.users.child_session import child_session_allowed
from apps.users.models import ChildPlaySession
from apps.users.scoping import ChildScopedMixin

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

METHODS = ("get", "post", "put", "patch", "delete")
_PARAM = re.compile(r"<(?:(\w+):)?(\w+)>")
_PLACEHOLDER_ID = uuid.UUID("00000000-0000-4000-8000-000000000001")
#: Routes the child session itself uses (sign-in, restore, sign-out): they read the cookie by
#: design and are tested in `test_child_sign_in.py`.
_CHILD_AUTH_PREFIX = "api/v1/child-auth/"


def _walk(patterns, prefix=""):
    for entry in patterns:
        if isinstance(entry, URLResolver):
            yield from _walk(entry.url_patterns, prefix + str(entry.pattern))
        elif isinstance(entry, URLPattern):
            yield prefix + str(entry.pattern), entry.callback


def _all_routes() -> dict[str, type]:
    from config import urls

    found = {}
    for route, callback in _walk(urls.urlpatterns):
        cls = getattr(callback, "cls", None)
        if cls is not None and route.startswith("api/"):
            found[route] = cls
    return found


def _is_child_route(route: str, cls: type) -> bool:
    return issubclass(cls, ChildScopedMixin) and "<uuid:child_id>" in route


def _requests(child_routes: bool):
    for route, cls in sorted(_all_routes().items()):
        if _is_child_route(route, cls) != child_routes:
            continue
        if not child_routes and route.startswith(_CHILD_AUTH_PREFIX):
            continue
        for method in METHODS:
            if hasattr(cls, method):
                yield route, method


class _Probe:
    """Enough of a request for `child_session_allowed` to judge a route and method."""

    def __init__(self, route: str, method: str):
        self.resolver_match = type("Match", (), {"route": route})()
        self.method = method.upper()


def _allowed(route: str, method: str) -> bool:
    return child_session_allowed(_Probe(route, method))


def _path(route: str, child) -> str:
    def fill(match):
        converter, name = match.group(1), match.group(2)
        if name == "child_id":
            return str(child.pk)
        return str(_PLACEHOLDER_ID) if converter == "uuid" else "an-example"

    return "/" + _PARAM.sub(fill, route)


def _send(client, method, path, csrf):
    if method == "get":
        return client.get(path)
    return getattr(client, method)(
        path, "{}", content_type="application/json", HTTP_X_LAI_CHILD_CSRF=csrf
    )


def _child_owned_counts() -> dict[str, int]:
    return {
        model._meta.label: model.objects.count()
        for model in django_apps.get_models()
        if issubclass(model, ChildOwnedModel) and not model._meta.abstract
    }


class _Unknown:
    pk = uuid.UUID("00000000-0000-4000-8000-0000000000ff")


@pytest.fixture
def zinnia(families, provision, sign_in):
    """(client, csrf, child): family A's first child, signed in with their own sign-in."""
    client, body = sign_in(provision(families.a, families.a1))
    return client, body["csrfToken"], families.a1


def test_the_inventory_is_not_empty():
    """Guards the sweep: an empty or one-sided walk would pass vacuously."""
    child = list(_requests(child_routes=True))
    assert len(child) > 130
    assert sum(_allowed(r, m) for r, m in child) > 90
    assert sum(not _allowed(r, m) for r, m in child) > 35
    assert len(list(_requests(child_routes=False))) > 8


@pytest.mark.parametrize("target", ["a2", "b1", "unknown"])
def test_a_child_session_reaches_no_other_child_on_any_route(families, zinnia, target):
    client, csrf, _me = zinnia
    other = _Unknown if target == "unknown" else getattr(families, target)
    before = _child_owned_counts()
    wrong = []
    for route, method in _requests(child_routes=True):
        response = _send(client, method, _path(route, other), csrf)
        expected = 404 if _allowed(route, method) else 401
        if response.status_code != expected:
            wrong.append((method.upper(), route, response.status_code, expected))
    assert wrong == []
    assert _child_owned_counts() == before


def test_a_sibling_a_stranger_and_an_unknown_child_answer_alike(families, zinnia):
    client, csrf, _me = zinnia
    differs = []
    for route, method in _requests(child_routes=True):
        if not _allowed(route, method):
            continue
        answers = {
            _send(client, method, _path(route, who), csrf).status_code
            for who in (families.a2, families.b1, _Unknown)
        }
        if len(answers) != 1:
            differs.append((method.upper(), route, sorted(answers)))
    assert differs == []


def test_every_route_outside_the_allowlist_is_401_for_the_childs_own_id(zinnia):
    """Parent controls (profile edits, deletion, photos, launches, sign-in management, AI
    history, learning insights) never accept the child's own session."""
    client, csrf, me = zinnia
    before = _child_owned_counts()
    wrong = []
    for route, method in _requests(child_routes=True):
        if _allowed(route, method):
            continue
        response = _send(client, method, _path(route, me), csrf)
        if response.status_code != 401:
            wrong.append((method.upper(), route, response.status_code))
    assert wrong == []
    assert _child_owned_counts() == before


def test_outside_child_routes_the_cookie_is_worth_nothing_more_than_anonymous(
    families, zinnia, child_client
):
    client, csrf, _me = zinnia
    anonymous = child_client()
    differs = []
    for route, method in _requests(child_routes=False):
        path = _path(route, families.a1)
        with_cookie = _send(client, method, path, csrf).status_code
        without = _send(anonymous, method, path, csrf).status_code
        if with_cookie != without:
            differs.append((method.upper(), route, with_cookie, without))
    assert differs == []


def test_allowed_reads_name_no_sibling_and_no_other_family(families, zinnia):
    """The child session authenticates as the parent (`request.user`), so a view that reads
    parent-wide data would hand a child their sibling's profile. Every allowed read of the child's
    own id is checked for the sibling's and the other family's ids and nicknames."""
    client, csrf, me = zinnia
    others = [families.a2, families.b1, families.b2]
    needles = [str(o.pk) for o in others] + [o.nickname for o in others]
    leaks, read = [], 0
    for route, method in _requests(child_routes=True):
        if method != "get" or not _allowed(route, method):
            continue
        response = client.get(_path(route, me))
        if response.status_code == 200:
            read += 1
        body = response.content.decode("utf-8", "replace")
        found = [needle for needle in needles if needle in body]
        if found:
            leaks.append((route, response.status_code, found))
    assert leaks == []
    assert read > 20  # the check read real answers, not only 404s


def _allowed_reads(me):
    return [
        _path(route, me)
        for route, method in _requests(child_routes=True)
        if method == "get" and _allowed(route, method)
    ]


def test_sign_out_everywhere_closes_every_allowed_route(families, zinnia):
    client, _csrf, me = zinnia
    child_auth.sign_out_everywhere(families.a, me.pk)
    still_open = [p for p in _allowed_reads(me) if client.get(p).status_code != 401]
    assert still_open == []


def test_an_expired_session_closes_every_allowed_route(zinnia):
    client, _csrf, me = zinnia
    long_ago = timezone.now() - timedelta(days=400)
    ChildPlaySession.objects.filter(child=me).update(
        created_at=long_ago, last_seen_at=long_ago, expires_at=long_ago + timedelta(hours=1)
    )
    still_open = [p for p in _allowed_reads(me) if client.get(p).status_code != 401]
    assert still_open == []
