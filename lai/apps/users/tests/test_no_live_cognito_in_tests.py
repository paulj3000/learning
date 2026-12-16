"""The test and e2e stacks never reach a real Cognito endpoint (LAI 08, PR #119).

Earlier local runs of the Playwright acceptance stack (tests/e2e/django_server.py) sent the
recent sign-in revocation check, an unsigned Cognito `GetUser` with a synthetic token, to AWS. It
was refused, cost nothing and touched no resource, but it left the machine. These tests pin both
stacks offline: the child pool is the in-memory fake, and the revocation check answers locally
without building a boto3 client.
"""

import importlib.util
from pathlib import Path

import jwt
import pytest
from django.conf import settings

from apps.users import child_identity, recent_auth

E2E_SERVER = Path(__file__).resolve().parents[4] / "tests" / "e2e" / "django_server.py"


def _e2e_server():
    spec = importlib.util.spec_from_file_location("lai_e2e_django_server", E2E_SERVER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)  # module level only defines constants and functions
    return module


@pytest.fixture
def no_cognito(monkeypatch):
    """Any attempt to build a Cognito client fails the test."""

    def refuse(*_args, **_kwargs):
        raise AssertionError("a test reached for a real Cognito client")

    monkeypatch.setattr(recent_auth, "_cognito_client", refuse)
    monkeypatch.setattr("boto3.client", refuse)


def test_the_test_settings_use_the_fake_child_pool():
    assert settings.LAI_CHILD_IDENTITY_PROVIDER == "fake"
    assert isinstance(
        child_identity.get_child_identity_provider(), child_identity.FakeChildIdentityProvider
    )


def test_the_e2e_stack_uses_fakes_and_local_storage_only():
    env = _e2e_server().E2E_ENV
    assert env["LAI_CHILD_IDENTITY_PROVIDER"] == "fake"
    assert env["LAI_AI_PROVIDER"] == "fake"
    assert env["LAI_SPEECH_PROVIDER"] == "fake"
    assert env["LAI_SPEECH_STORAGE"] == "memory"
    assert env["LAI_ASSET_STORAGE"] == "memory"
    assert env["DJANGO_SETTINGS_MODULE"] == "config.settings.local"


def test_the_e2e_revocation_check_never_calls_cognito(monkeypatch, no_cognito):
    monkeypatch.setattr(recent_auth, "get_revocation_check", recent_auth.get_revocation_check)
    _e2e_server().check_revocation_locally()
    key = "local-only-key-for-this-test-0000"
    token = jwt.encode({"sub": "e2e-parent"}, key, algorithm="HS256")
    assert recent_auth.get_revocation_check()(token) == "e2e-parent"


def test_the_e2e_server_wires_the_local_check_before_serving():
    source = E2E_SERVER.read_text()
    main = source[source.index("def main()") :]
    assert main.index("check_revocation_locally()") < main.index('"runserver"')
