"""Production settings for independent child sign-in (ADR-075; closes risk R6).

The production module is imported fresh under a controlled environment, as in
`apps/core/tests/test_settings.py`. Nothing here reaches AWS.
"""

import pytest
from django.core.exceptions import ImproperlyConfigured

from apps.core.tests.test_settings import _load, _prod_env

PROD = "config.settings.production"


def _load_prod():
    """`base` reads the environment once at import, so it is reloaded before production."""
    _load("config.settings.base")
    return _load(PROD)


CHILD_POOL = {
    "LAI_CHILD_IDENTITY_PROVIDER": "cognito",
    "COGNITO_CHILD_USER_POOL_ID": "us-test-1_CHILDPOOL1",
    "COGNITO_CHILD_CLIENT_ID": "child-client-1",
    "LAI_NUM_PROXIES": "1",
}


def test_child_sign_in_is_off_by_default_in_production(monkeypatch):
    _prod_env(monkeypatch)
    for name in [*CHILD_POOL, "LAI_CHILD_SIGN_IN_CONSENT_VERSION"]:
        monkeypatch.delenv(name, raising=False)
    prod = _load_prod()
    assert prod.LAI_CHILD_IDENTITY_PROVIDER == "disabled"
    assert prod.LAI_CHILD_SIGN_IN_CONSENT_VERSION == ""
    assert prod.LAI_CHILD_COOKIE_SECURE is True


def test_production_refuses_the_fake_pool(monkeypatch):
    _prod_env(monkeypatch, LAI_CHILD_IDENTITY_PROVIDER="fake")
    with pytest.raises(ImproperlyConfigured):
        _load_prod()


def test_a_configured_child_pool_loads(monkeypatch):
    _prod_env(monkeypatch, **CHILD_POOL)
    prod = _load_prod()
    assert prod.COGNITO_CHILD_CLIENT_ID == "child-client-1"


@pytest.mark.parametrize(
    "overrides",
    [
        {"COGNITO_CHILD_USER_POOL_ID": None},
        {"COGNITO_CHILD_CLIENT_ID": None},
        {"COGNITO_CHILD_USER_POOL_ID": "us-test-1_TESTPOOL1"},  # the parent pool
        {"COGNITO_CHILD_USER_POOL_ID": "eu-test-9_CHILDPOOL1"},  # another region
        {"COGNITO_CHILD_CLIENT_ID": "client-two"},  # a parent app client
    ],
)
def test_production_refuses_an_unsafe_child_pool(monkeypatch, overrides):
    _prod_env(monkeypatch, **{**CHILD_POOL, **overrides})
    with pytest.raises(ImproperlyConfigured):
        _load_prod()


def test_child_sign_in_needs_the_proxy_count_stated(monkeypatch):
    """LAI-09 review of #506, item 2: behind the load balancer an unset NUM_PROXIES makes every
    request look like one address, so ~50 failures would pause child sign-in for everyone."""
    _prod_env(monkeypatch, **CHILD_POOL)
    monkeypatch.delenv("LAI_NUM_PROXIES", raising=False)
    with pytest.raises(ImproperlyConfigured, match="LAI_NUM_PROXIES"):
        _load_prod()
    _prod_env(monkeypatch, **{**CHILD_POOL, "LAI_NUM_PROXIES": "0"})  # stated, even if 0
    _load_prod()


def test_with_child_sign_in_off_the_proxy_count_is_not_required(monkeypatch):
    _prod_env(monkeypatch)
    for name in [*CHILD_POOL]:
        monkeypatch.delenv(name, raising=False)
    assert _load_prod().LAI_CHILD_IDENTITY_PROVIDER == "disabled"


def test_production_refuses_a_consent_text_nobody_approved(monkeypatch):
    """OD-2: real child accounts stay off until a reviewed code change lists the approved text."""
    _prod_env(monkeypatch, **CHILD_POOL, LAI_CHILD_SIGN_IN_CONSENT_VERSION="draft-1")
    with pytest.raises(ImproperlyConfigured):
        _load_prod()


def test_an_approved_consent_text_is_accepted(monkeypatch):
    _prod_env(
        monkeypatch,
        **CHILD_POOL,
        LAI_CHILD_SIGN_IN_CONSENT_VERSION="legal-2027-01",
        LAI_PRIVACY_POLICY_URL="https://example.org/privacy",
    )
    base = _load("config.settings.base")
    monkeypatch.setattr(base, "LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS", ("legal-2027-01",))
    assert _load(PROD).LAI_CHILD_SIGN_IN_CONSENT_VERSION == "legal-2027-01"


@pytest.mark.parametrize(
    "name,value",
    [
        ("LAI_CHILD_SIGN_IN_MAX_FAILURES", "2"),
        ("LAI_CHILD_SIGN_IN_MAX_FAILURES", "51"),
        ("LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS", "9"),
        ("LAI_CHILD_SIGN_IN_FAILURE_WINDOW_SECONDS", "10"),
        ("LAI_CHILD_SESSION_IDLE_SECONDS", "60"),
        ("LAI_CHILD_SESSION_MAX_SECONDS", "999999"),
    ],
)
def test_limits_and_lifetimes_are_bounded(monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    with pytest.raises(ImproperlyConfigured):
        _load("config.settings.base")
    monkeypatch.delenv(name)
    _load("config.settings.base")  # leave a clean module behind


def test_the_approved_lifetimes_are_the_defaults(monkeypatch):
    """OD-8: 12 h absolute, 2 h idle, 30 days remember me, 5 min recent sign-in."""
    for name in [
        "LAI_CHILD_SESSION_MAX_SECONDS",
        "LAI_CHILD_SESSION_IDLE_SECONDS",
        "LAI_CHILD_DEVICE_REMEMBER_SECONDS",
        "LAI_RECENT_AUTH_MAX_AGE_SECONDS",
    ]:
        monkeypatch.delenv(name, raising=False)
    base = _load("config.settings.base")
    assert base.LAI_CHILD_SESSION_MAX_SECONDS == 12 * 3600
    assert base.LAI_CHILD_SESSION_IDLE_SECONDS == 2 * 3600
    assert base.LAI_CHILD_DEVICE_REMEMBER_SECONDS == 30 * 86400
    assert base.LAI_RECENT_AUTH_MAX_AGE_SECONDS == 300


@pytest.fixture(autouse=True)
def _restore_base(monkeypatch):
    """Leave a `base` module read from the test environment for whatever runs next."""
    yield
    monkeypatch.undo()
    _load("config.settings.base")


@pytest.mark.parametrize(
    "rate",
    [None, "20/min", "10/minute", "1200/hour", "1000/day"],
)
def test_production_accepts_the_designed_sign_in_rate_or_stricter(monkeypatch, rate):
    _prod_env(monkeypatch, LAI_CHILD_SIGN_IN_RATE=rate)
    _load_prod()


@pytest.mark.parametrize(
    "overrides",
    [
        # The e2e stack's own rate (tests/e2e/django_server.py) must never reach a deployment.
        {"LAI_CHILD_SIGN_IN_RATE": "600/min"},
        {"LAI_CHILD_SIGN_IN_RATE": "21/min"},
        {"LAI_CHILD_SIGN_IN_RATE": "1/s"},
        {"LAI_CHILD_SIGN_IN_RATE": "1201/hour"},
        {"LAI_CHILD_SIGN_IN_RATE": "lots"},
        {"LAI_CHILD_SIGN_IN_MAX_FAILURES": "11"},
        {"LAI_CHILD_SIGN_IN_FAILURE_WINDOW_SECONDS": "600"},
        {"LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS": "51"},
        {"LAI_CHILD_SIGN_IN_ADDRESS_WINDOW_SECONDS": "600"},
    ],
)
def test_production_refuses_looser_sign_in_limits(monkeypatch, overrides):
    _prod_env(monkeypatch, **overrides)
    with pytest.raises(ImproperlyConfigured):
        _load_prod()


def test_the_e2e_rate_is_refused_by_production(monkeypatch):
    from apps.users.tests.test_no_live_cognito_in_tests import _e2e_server

    rate = _e2e_server().E2E_ENV["LAI_CHILD_SIGN_IN_RATE"]
    _prod_env(monkeypatch, LAI_CHILD_SIGN_IN_RATE=rate)
    with pytest.raises(ImproperlyConfigured, match="LAI_CHILD_SIGN_IN_RATE"):
        _load_prod()


def test_the_owner_approved_version_is_accepted_with_a_published_policy(monkeypatch):
    _prod_env(
        monkeypatch,
        **CHILD_POOL,
        LAI_CHILD_SIGN_IN_CONSENT_VERSION="2026-12-20",
        LAI_PRIVACY_POLICY_URL="https://example.org/privacy",
    )
    assert _load_prod().LAI_CHILD_SIGN_IN_CONSENT_VERSION == "2026-12-20"


@pytest.mark.parametrize("url", ["", "/privacy-policy", "http://example.org/privacy"])
def test_production_needs_a_published_https_privacy_policy_for_the_consent(monkeypatch, url):
    """The consent links to the Privacy Policy: no real address, no sign-in consent."""
    _prod_env(
        monkeypatch,
        **CHILD_POOL,
        LAI_CHILD_SIGN_IN_CONSENT_VERSION="2026-12-20",
        LAI_PRIVACY_POLICY_URL=url,
    )
    with pytest.raises(ImproperlyConfigured, match="PRIVACY_POLICY"):
        _load_prod()


def test_the_local_development_version_is_never_production_approved(monkeypatch):
    _prod_env(
        monkeypatch,
        **CHILD_POOL,
        LAI_CHILD_SIGN_IN_CONSENT_VERSION="local-development",
        LAI_PRIVACY_POLICY_URL="https://example.org/privacy",
    )
    with pytest.raises(ImproperlyConfigured):
        _load_prod()
