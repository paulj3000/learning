"""`CognitoChildIdentityProvider.authenticate` (server-side child sign-in, OD-10), with a stub
boto client: no AWS call is made. Tokens are signed with the child pool's local test key.

The pool's tokens never leave Django: they are checked here (issuer, client, token use, expiry,
signature), the refresh token is revoked, and only `(issuer, sub, username, auth_time)` is
returned. Every way a token can be wrong is "unavailable", never a sign-in.
"""

import time

import pytest
from botocore.exceptions import ClientError

from apps.users import child_identity
from apps.users.child_identity import (
    ChildIdentityUnavailable,
    CognitoChildIdentityProvider,
    InvalidCredentials,
)
from apps.users.tests.conftest import CHILD_CLIENT_ID, CHILD_POOL_ID, PASSWORD

pytestmark = pytest.mark.django_db


class StubCognito:
    def __init__(self, response=None, error=None):
        self.response, self.error = response, error
        self.calls, self.revoked = [], []

    def admin_initiate_auth(self, **params):
        self.calls.append(params)
        if self.error:
            raise ClientError({"Error": {"Code": self.error}}, "AdminInitiateAuth")
        return self.response

    def revoke_token(self, **params):
        self.revoked.append(params)


@pytest.fixture
def stub(child_pool, monkeypatch):
    holder = {}

    def install(response=None, error=None):
        holder["stub"] = StubCognito(response, error)
        monkeypatch.setattr(child_identity, "_admin_client", lambda region: holder["stub"])
        return holder["stub"]

    return install


class _Credential:
    subject = "child-sub-0001"
    provider_username = "c-0123456789abcdef0123456789abcdef"


def _result(child_pool, **claims):
    return {
        "AuthenticationResult": {
            "AccessToken": child_pool.token(_Credential(), **claims),
            "RefreshToken": "refresh-value-0001",
            "IdToken": "id-token-not-used",
        }
    }


def test_a_correct_password_signs_in_on_the_server_only(child_pool, stub):
    cognito = stub(_result(child_pool))
    auth = CognitoChildIdentityProvider().authenticate("zinnia01", PASSWORD)
    assert (auth.issuer, auth.subject, auth.username) == (
        child_pool.issuer,
        _Credential.subject,
        _Credential.provider_username,
    )
    (call,) = cognito.calls
    assert call["UserPoolId"] == CHILD_POOL_ID
    assert call["ClientId"] == CHILD_CLIENT_ID
    assert call["AuthFlow"] == "ADMIN_USER_PASSWORD_AUTH"
    assert call["AuthParameters"]["USERNAME"] == "zinnia01"
    assert cognito.revoked == [{"Token": "refresh-value-0001", "ClientId": CHILD_CLIENT_ID}]
    assert not hasattr(auth, "access_token") and "refresh" not in repr(auth)


@pytest.mark.parametrize(
    "code", ["NotAuthorizedException", "UserNotFoundException", "PasswordResetRequiredException"]
)
def test_wrong_details_are_one_answer(stub, code):
    stub(error=code)
    with pytest.raises(InvalidCredentials):
        CognitoChildIdentityProvider().authenticate("zinnia01", "Wrong-Password-1")


@pytest.mark.parametrize("code", ["TooManyRequestsException", "InternalErrorException"])
def test_pool_faults_are_unavailable(stub, code):
    stub(error=code)
    with pytest.raises(ChildIdentityUnavailable):
        CognitoChildIdentityProvider().authenticate("zinnia01", PASSWORD)


@pytest.mark.parametrize(
    "claims",
    [
        {"client_id": "test-client-id-0001"},  # the parent app client
        {"client_id": "someone-elses-client"},
        {"iss": "https://cognito-idp.us-test-1.amazonaws.com/us-test-1_TESTPOOL1"},
        {"token_use": "id"},
        {"exp": int(time.time()) - 120},
    ],
)
def test_a_token_that_does_not_verify_is_never_a_sign_in(child_pool, stub, claims):
    cognito = stub(_result(child_pool, **claims))
    with pytest.raises(ChildIdentityUnavailable):
        CognitoChildIdentityProvider().authenticate("zinnia01", PASSWORD)
    assert cognito.revoked  # the refresh token is revoked whatever happened


def test_a_token_signed_by_another_key_is_refused(child_pool, stub):
    from apps.users.tests.helpers import KeyPair

    response = _result(child_pool)
    response["AuthenticationResult"]["AccessToken"] = child_pool.token(
        _Credential(), key_pair=KeyPair("kid-child-1")
    )
    stub(response)
    with pytest.raises(ChildIdentityUnavailable):
        CognitoChildIdentityProvider().authenticate("zinnia01", PASSWORD)


def test_a_challenge_is_unavailable(stub):
    stub({"ChallengeName": "NEW_PASSWORD_REQUIRED", "Session": "x"})
    with pytest.raises(ChildIdentityUnavailable):
        CognitoChildIdentityProvider().authenticate("zinnia01", PASSWORD)


def test_without_a_client_nothing_is_called(stub, settings):
    cognito = stub()
    settings.COGNITO_CHILD_CLIENT_ID = ""
    with pytest.raises(ChildIdentityUnavailable):
        CognitoChildIdentityProvider().authenticate("zinnia01", PASSWORD)
    assert cognito.calls == []


def test_the_disabled_provider_refuses_sign_in():
    with pytest.raises(ChildIdentityUnavailable):
        child_identity.DisabledChildIdentityProvider().authenticate("zinnia01", PASSWORD)


def test_nothing_secret_is_logged(child_pool, stub, caplog):
    import logging

    caplog.set_level(logging.DEBUG)
    stub(_result(child_pool, client_id="someone-elses-client"))
    with pytest.raises(ChildIdentityUnavailable):
        CognitoChildIdentityProvider().authenticate("zinnia01", PASSWORD)
    for secret in [PASSWORD, "zinnia01", "refresh-value-0001", _Credential.subject]:
        assert secret not in caplog.text
