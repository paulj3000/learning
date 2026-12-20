"""A live child session gets nothing from the CAE avatar routes (ADR-097; contract section 14, B5).

The sweep in `test_child_session_isolation_sweep.py` already denies every route outside the
allow-list. This pins the two CAE routes by name, for every method, with the flag on (and off:
the answer is the same refusal, never a 404 that would tell the child a feature exists).
"""

import pytest

from .test_child_session_isolation_sweep import _path, _send, zinnia  # noqa: F401

ROUTES = (
    "api/v1/children/<uuid:child_id>/avatar/options/",
    "api/v1/children/<uuid:child_id>/avatar/selection/",
)
METHODS = ("get", "put", "delete")


@pytest.mark.parametrize("flag", [True, False])
@pytest.mark.parametrize("route", ROUTES)
@pytest.mark.parametrize("method", METHODS)
def test_a_child_session_is_refused_on_the_cae_routes(zinnia, settings, route, method, flag):  # noqa: F811
    settings.LAI_CAE_ENABLED = flag
    client, csrf, me = zinnia
    response = _send(client, method, _path(route, me), csrf)
    assert response.status_code == 401
