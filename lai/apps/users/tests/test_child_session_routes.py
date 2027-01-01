"""The child-session allowlist is the whole of a child's API surface (ADR-075). Pinned here.

A route joins `CHILD_SESSION_ROUTES` only after a review that its view acts only on `self.child`
(never on the parent's other children or account). These tests make the list fail closed: an
entry that does not match a real child-scoped route, a method the view does not have, or a
parent-control route is a failure, not a silent no-op.
"""

from apps.users.child_session import CHILD_SESSION_ROUTES, _normalized
from apps.users.scoping import ChildScopedMixin
from apps.users.tests.test_tenant_isolation import walk

# Parent controls: never reachable with a child session, whatever the method.
FORBIDDEN_FRAGMENTS = (
    "sign-in/",
    "consents/",
    "photo/",
    "game-launches/",
    "ai/history/",
    "ai/safety-events/",
    "coop-sessions/",
    "gameplay-settings/",  # parent-only platforming setting (ADR-077, LAI 06)
)


_C = "api/v1/children/<uuid:child_id>/"

# Every child-scoped route a child session may NOT use, each with its reason. Together with
# `CHILD_SESSION_ROUTES` this is the whole child-scoped API: a new route must be put on one list
# or the other, after review, and the drift test below fails until it is (LAI-08 v2).
DENIED_TO_CHILD_SESSIONS: dict[str, str] = {
    f"{_C}island/settings/": "parent-only switch for child island changes (MLI-05, D15)",
    f"{_C}photo/": "parent manages the child's photo (LAI 07 private-asset review)",
    f"{_C}photo/content/": "the photo itself (LAI 07 private-asset review)",
    f"{_C}sign-in/": "parent controls the child's sign-in",
    f"{_C}sign-in/password/": "parent-managed password reset",
    f"{_C}sign-in/remember-me/": "parent's remember-me switch (OD-8)",
    f"{_C}sign-in/suspend/": "parent pauses the sign-in",
    f"{_C}sign-in/resume/": "parent resumes the sign-in",
    f"{_C}sign-in/sign-out-everywhere/": "parent ends every child session",
    f"{_C}sign-in/devices/": "parent's remembered-device list",
    f"{_C}sign-in/devices/<uuid:device_id>/": "parent forgets a device",
    f"{_C}sign-in/sessions/": "parent's list of the child's sign-ins",
    f"{_C}sign-in/sessions/<uuid:session_id>/": "parent ends one sign-in",
    f"{_C}consents/child-sign-in/": "parent consent (G9)",
    f"{_C}avatar/customization/": "the parent's per-child avatar switch (ADR-097)",
    f"{_C}game-launches/": "parent launches the Android game (ADR-036)",
    f"{_C}gameplay-settings/": "parent-only platforming setting (ADR-077)",
    f"{_C}coop-sessions/": "co-op spans siblings (pending LAI 04 review)",
    f"{_C}coop-sessions/<uuid:coop_id>/": "co-op spans siblings (pending LAI 04 review)",
    f"{_C}coop-sessions/<uuid:coop_id>/slots/": "co-op spans siblings (pending LAI 04 review)",
    f"{_C}coop-sessions/<uuid:coop_id>/presence/": "co-op spans siblings (pending LAI 04 review)",
    f"{_C}coop-sessions/<uuid:coop_id>/complete/": "co-op spans siblings (pending LAI 04 review)",
    f"{_C}learning-profile/": "the AI learning profile: owner privacy decision pending",
    f"{_C}learning-profile/preferences/": "parent's learning preferences (LAI-AI-03)",
    f"{_C}learning-insights/": "the parent's insights view (AP-09)",
    f"{_C}story-artifacts/<uuid:artifact_id>/": "deleting a story is a parent reset",
    f"{_C}ai/safety-events/": "parent and admin safety review",
    f"{_C}ai/history/": "parent erases AI history",
    f"{_C}analytics/subject-summary/": "parent-dashboard data (LAE)",
    f"{_C}analytics/skill-trends/": "parent-dashboard data (LAE)",
    f"{_C}analytics/recommendations/": "parent-dashboard data (LAE)",
}


def _child_scoped_routes() -> set[str]:
    return {
        _normalized(route)
        for route, callback in _routes().items()
        if getattr(callback, "cls", None) is not None
        and issubclass(callback.cls, ChildScopedMixin)
        and "<uuid:child_id>" in route
    }


def test_every_child_scoped_route_is_either_allowed_or_explicitly_denied():
    """Drift guard: a new child-scoped route fails here until it is reviewed onto one list."""
    scoped = _child_scoped_routes()
    allowed, denied = set(CHILD_SESSION_ROUTES), set(DENIED_TO_CHILD_SESSIONS)
    assert sorted(scoped - allowed - denied) == []
    assert sorted(allowed & denied) == []
    assert sorted(denied - scoped) == []  # no stale entries


def _routes():
    from config import urls

    return {route: callback for route, callback in walk(urls.urlpatterns)}


def test_every_allowlisted_route_is_a_real_child_scoped_route():
    routes = _routes()
    normalized = {_normalized(route): callback for route, callback in routes.items()}
    for route, methods in CHILD_SESSION_ROUTES.items():
        assert route in normalized, route
        cls = normalized[route].cls
        assert issubclass(cls, ChildScopedMixin), route
        assert "<uuid:child_id>" in route, route
        implemented = {
            m.upper() for m in ("get", "post", "put", "patch", "delete") if hasattr(cls, m)
        }
        # Every write a child may make is a write the view has; a listed read the view lacks
        # is only a 405, but the entry must still match something the view does.
        assert methods - {"HEAD", "OPTIONS", "GET"} <= implemented, (route, methods, implemented)
        assert methods & implemented, (route, methods, implemented)


# The only DELETE a child session may make: resetting their own avatar look to the default, and
# only while the parent's switch is on (ADR-097, owner decision 2026-12-30). A new entry here is
# an owner decision, not a test edit.
CHILD_DELETES = {f"{_C}avatar/selection/"}


def test_no_child_session_route_deletes_or_reaches_a_parent_control():
    deletes = {route for route, methods in CHILD_SESSION_ROUTES.items() if "DELETE" in methods}
    assert deletes == CHILD_DELETES
    for route in CHILD_SESSION_ROUTES:
        assert not any(fragment in route for fragment in FORBIDDEN_FRAGMENTS), route


def test_routes_without_a_child_never_take_a_child_session():
    assert all(
        route.startswith("api/v1/children/<uuid:child_id>/") for route in CHILD_SESSION_ROUTES
    )


def test_no_view_bypasses_the_scoping_hooks():
    """The child-session authenticator is added only by `ChildScopedMixin.get_authenticators`."""
    for route, callback in _routes().items():
        cls = getattr(callback, "cls", None)
        if cls is None or not issubclass(cls, ChildScopedMixin):
            continue
        for name in ("get_authenticators",):
            owner = next(k for k in cls.__mro__ if name in vars(k))
            assert owner.__name__ in {"ChildScopedMixin", "APIView"}, (route, owner)
        assert "ChildSessionAuthentication" not in [
            a.__name__ for a in getattr(cls, "authentication_classes", [])
        ], route
