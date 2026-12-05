"""Deny by default, exhaustively: the parent's child-account controls (ADR-075, AUTH-05 to AUTH-07).

`test_child_sign_in.py` tests each control's behaviour. These tests generate the requests from
the URL configuration, so a new credential, device or consent route (or a new method on one) is
covered the moment it exists. Every request goes to family a's first child, which has an active
sign-in, a remembered device and a live session, and every refusal must leave all of it as it was:

1. No credentials: 401.
2. Another family's parent: 404, the same answer as an unknown child.
3. The child's own session, and a sibling's session: 401. A child never enables, renames,
   resets, pauses, resumes or removes a sign-in, forgets a device or gives consent, for
   themselves or anyone else.
4. A parent acting on one child never changes a sibling's account.
"""

import re
import uuid

import pytest

from apps.users.tests.test_child_session_routes import _routes

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

METHODS = ("get", "post", "put", "patch", "delete")
_PARAM = re.compile(r"<(?:(\w+):)?(\w+)>")
_MANAGEMENT = re.compile(r"^api/v1/children/<uuid:child_id>/(sign-in/|consents/)")


def _management_requests():
    """Every (route, method) of the parent's child-account controls in the URL configuration."""
    for route, callback in sorted(_routes().items()):
        cls = getattr(callback, "cls", None)
        if cls is None or not _MANAGEMENT.match(route):
            continue
        for method in METHODS:
            if hasattr(cls, method):
                yield route, method


def _path(route: str, child, device) -> str:
    def fill(match):
        name = match.group(2)
        if name == "child_id":
            return str(child.pk)
        if name == "device_id":
            return str(device.pk)
        return str(uuid.uuid4())

    return "/" + _PARAM.sub(fill, route)


def _send(client, method, path, **extra):
    # A body every write control would accept from its rightful owner, so a refusal is the
    # authorization, not validation.
    body = {"username": "hijacked9", "password": "a-Brand-new-passw0rd", "allowed": True}
    return getattr(client, method)(path, body, content_type="application/json", **extra)


def _state(child):
    """Everything a management request could change for one child."""
    from apps.users.models import (
        ChildAccountEvent,
        ChildCredential,
        ChildDevice,
        ChildPlaySession,
        ParentConsent,
    )

    return {
        "credentials": list(
            ChildCredential.objects.filter(child=child)
            .order_by("pk")
            .values(
                "pk",
                "status",
                "login_name",
                "remember_device_allowed",
                "tokens_valid_after",
            )
        ),
        "devices": list(
            ChildDevice.objects.filter(child=child).order_by("pk").values_list("pk", flat=True)
        ),
        "sessions": list(
            ChildPlaySession.objects.filter(child=child).order_by("pk").values_list("pk", flat=True)
        ),
        "consents": list(
            ParentConsent.objects.filter(child=child)
            .order_by("pk")
            .values("pk", "policy_version", "withdrawn_at")
        ),
        "events": ChildAccountEvent.objects.filter(child=child).count(),
    }


@pytest.fixture
def world(families, provision, sign_in):
    """a1 and a2 each signed in on their own device, a1's device remembered."""
    from types import SimpleNamespace

    from apps.users.models import ChildDevice

    a1_client, a1_body = sign_in(provision(families.a, families.a1), remember=True)
    a2_client, a2_body = sign_in(provision(families.a, families.a2, username="quillon02"))
    device = ChildDevice.objects.get(child=families.a1)
    return SimpleNamespace(
        families=families,
        device=device,
        a1=(a1_client, a1_body["csrfToken"]),
        a2=(a2_client, a2_body["csrfToken"]),
    )


def test_the_inventory_covers_every_control():
    requests = list(_management_requests())
    routes = {route for route, _ in requests}
    assert len(routes) == 9, sorted(routes)
    assert len(requests) >= 12
    # Every write a parent can make is in it, so none can slip past these tests.
    assert {method for _, method in requests} >= {"get", "post", "delete"}


def test_anonymous_requests_are_401_and_change_nothing(world, api):
    before = _state(world.families.a1)
    wrong = []
    for route, method in _management_requests():
        response = _send(api(), method, _path(route, world.families.a1, world.device))
        if response.status_code != 401:
            wrong.append((method.upper(), route, response.status_code))
    assert wrong == []
    assert _state(world.families.a1) == before


def test_another_familys_parent_gets_404_and_changes_nothing(world, api):
    before = _state(world.families.a1)
    stranger = api(world.families.b)
    wrong = []
    for route, method in _management_requests():
        response = _send(stranger, method, _path(route, world.families.a1, world.device))
        if response.status_code != 404:
            wrong.append((method.upper(), route, response.status_code))
    assert wrong == []
    assert _state(world.families.a1) == before


@pytest.mark.parametrize("who", ["a1", "a2"])
def test_a_child_session_never_reaches_a_control(world, who):
    """The child's own session (a1) and a sibling's (a2), with a valid CSRF token: 401."""
    client, csrf = getattr(world, who)
    before = _state(world.families.a1)
    wrong = []
    for route, method in _management_requests():
        path = _path(route, world.families.a1, world.device)
        response = _send(client, method, path, HTTP_X_LAI_CHILD_CSRF=csrf)
        if response.status_code != 401:
            wrong.append((method.upper(), route, response.status_code))
    assert wrong == []
    assert _state(world.families.a1) == before


def test_a_device_id_from_another_child_is_404(world, api):
    """The parent's own sibling's device, addressed through the other child: not found."""
    path = f"/api/v1/children/{world.families.a2.pk}/sign-in/devices/{world.device.pk}/"
    before = _state(world.families.a1)
    assert api(world.families.a).delete(path).status_code == 404
    assert _state(world.families.a1) == before


def test_parent_controls_on_one_child_leave_the_sibling_alone(world, api):
    from apps.users import child_auth

    sibling_before = _state(world.families.a1)
    parent = world.families.a
    child_auth.suspend_sign_in(parent, world.families.a2.pk)
    child_auth.sign_out_everywhere(parent, world.families.a2.pk)
    child_auth.withdraw_sign_in_consent(parent, world.families.a2.pk)
    assert _state(world.families.a1) == sibling_before
    # And the sibling's session still works.
    client, csrf = world.a1
    response = client.get("/api/v1/child-auth/session/", HTTP_X_LAI_CHILD_CSRF=csrf)
    assert response.status_code == 200


def test_the_rightful_parent_does_reach_the_controls(world, api):
    """The control case: the refusals above are authorization, and `_state` sees a change."""
    before = _state(world.families.a1)
    parent = api(world.families.a)
    path = f"/api/v1/children/{world.families.a1.pk}/sign-in/suspend/"
    assert parent.get(f"/api/v1/children/{world.families.a1.pk}/sign-in/").status_code == 200
    assert parent.post(path, {}, content_type="application/json").status_code in (200, 204)
    assert _state(world.families.a1) != before
