"""Child-pool user administration (LAI-AUTH-05, ADR-075).

Django is the only thing that creates or changes users in the child Cognito pool: the pool has
no public sign-up, and a parent's request reaches it only through `apps.users.child_auth`.
This module is the narrow adapter to that pool. It knows nothing about parents or children: it
receives Django's opaque `provider_username`, the login name the child types, and a password in
transit, and returns the pool's immutable `sub`.

- `CognitoChildIdentityProvider` calls the Cognito admin API with Django's own AWS credentials
  (an IAM policy scoped to the child pool ARN and these actions only; infra/lib/childIdentity*).
  Never used by tests or local development.
- `FakeChildIdentityProvider` keeps users in memory, for local development and tests (mocked
  Cognito). It enforces the same rules the pool does (unique aliases, disabled users).
- `disabled` refuses every call, which is the default and the production default until the owner
  approves the child pool.

Passwords are never logged, returned, stored or put in an exception. Errors carry a coarse code.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import threading
import time
import uuid
from dataclasses import dataclass, field
from functools import lru_cache

from django.conf import settings
from django.views.decorators.debug import sensitive_variables

logger = logging.getLogger("lai.auth")


class ChildIdentityError(Exception):
    """The child pool refused or could not run a call. `code` is safe to log."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


class ChildIdentityUnavailable(ChildIdentityError):
    """Not configured, network, throttling or a Cognito fault: retry later, nothing changed."""


class LoginNameTaken(ChildIdentityError):
    def __init__(self):
        super().__init__("login_name_taken")


class PasswordRejected(ChildIdentityError):
    """The pool's password policy refused the password."""

    def __init__(self):
        super().__init__("password_rejected")


class UserMissing(ChildIdentityError):
    def __init__(self):
        super().__init__("user_missing")


class InvalidCredentials(ChildIdentityError):
    """Wrong login name or password, or a disabled user: one answer, nothing more is said."""

    def __init__(self):
        super().__init__("invalid_credentials")


@dataclass(frozen=True)
class ChildAuthentication:
    """A successful child-pool sign-in, as Django saw it. Holds no token and no password."""

    issuer: str
    subject: str
    username: str  # the pool's opaque internal username (Django's `provider_username`)
    auth_time: int  # epoch seconds


def child_pool_issuer() -> str:
    """The child pool's issuer URL, or "" when it is not configured."""
    region = settings.COGNITO_REGION
    pool_id = settings.COGNITO_CHILD_USER_POOL_ID
    if not (region and pool_id):
        return ""
    return f"https://cognito-idp.{region}.amazonaws.com/{pool_id}"


def new_provider_username() -> str:
    """The pool's internal username for a new child: opaque, never shown, never an identity key."""
    return f"c-{uuid.uuid4().hex}"


class ChildIdentityProvider:
    """What Django needs from the child pool. Every method is idempotent where Cognito allows."""

    def issuer(self) -> str:
        raise NotImplementedError

    def authenticate(self, login_name: str, password: str) -> ChildAuthentication:
        """Check a login name and password (server side only, OD-10).

        Raises InvalidCredentials or ChildIdentityUnavailable. No token reaches the browser.
        """
        raise NotImplementedError

    def create_user(self, provider_username: str, login_name: str, password: str) -> str:
        """Create an enabled user with a permanent password; return its `sub`."""
        raise NotImplementedError

    def set_password(self, provider_username: str, password: str) -> None:
        raise NotImplementedError

    def set_login_name(self, provider_username: str, login_name: str) -> None:
        raise NotImplementedError

    def disable_user(self, provider_username: str) -> None:
        raise NotImplementedError

    def enable_user(self, provider_username: str) -> None:
        raise NotImplementedError

    def sign_out_everywhere(self, provider_username: str) -> None:
        """Revoke the user's Cognito refresh tokens (Django sessions are revoked separately)."""
        raise NotImplementedError

    def delete_user(self, provider_username: str) -> None:
        """Delete the user; deleting a user that is already gone succeeds."""
        raise NotImplementedError


class _NotAuthorized(ChildIdentityError):
    """Cognito refused the credentials (internal: `authenticate` turns it into one answer)."""

    def __init__(self):
        super().__init__("not_authorized")


def _refuse(*_args, **_kwargs):
    raise ChildIdentityUnavailable("not_configured")


class DisabledChildIdentityProvider(ChildIdentityProvider):
    """Independent child sign-in is off: every administrative call is refused, nothing changes."""

    def issuer(self) -> str:
        return ""

    authenticate = create_user = set_password = set_login_name = _refuse
    disable_user = enable_user = sign_out_everywhere = delete_user = _refuse


@dataclass
class _FakeUser:
    sub: str
    login_name: str
    # A salted digest so the fake can check a sign-in; the real pool keeps passwords itself.
    password_digest: str = field(default="", repr=False)
    password_set: bool = True
    enabled: bool = True
    sign_outs: int = 0
    sign_ins: int = 0


def _fake_digest(sub: str, password: str) -> str:
    return hashlib.sha256(f"{sub}:{password}".encode()).hexdigest()


@dataclass
class FakeChildIdentityProvider(ChildIdentityProvider):
    """In-memory child pool (mocked Cognito). Holds a salted digest, never a password."""

    pool_issuer: str = "https://cognito-idp.us-west-1.amazonaws.com/us-west-1_FakeChildPool"
    users: dict[str, _FakeUser] = field(default_factory=dict)
    fail_next: str | None = None
    min_password_length: int = 8
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def issuer(self) -> str:
        return child_pool_issuer() or self.pool_issuer

    def _maybe_fail(self):
        if self.fail_next:
            code, self.fail_next = self.fail_next, None
            raise ChildIdentityUnavailable(code)

    def _user(self, provider_username: str) -> _FakeUser:
        user = self.users.get(provider_username)
        if user is None:
            raise UserMissing
        return user

    def _check_alias(self, login_name: str, owner: str | None) -> None:
        for name, user in self.users.items():
            if name != owner and user.login_name == login_name.lower():
                raise LoginNameTaken

    @sensitive_variables("password")
    def _check_password(self, password: str) -> None:
        if not isinstance(password, str) or len(password) < self.min_password_length:
            raise PasswordRejected

    @sensitive_variables("password")
    def create_user(self, provider_username, login_name, password):
        with self._lock:
            self._maybe_fail()
            self._check_password(password)
            if provider_username in self.users:  # a retried provisioning call
                user = self.users[provider_username]
                self._check_alias(login_name, provider_username)
                user.login_name = login_name.lower()  # the retry may carry a new name
                user.password_digest = _fake_digest(user.sub, password)
                return user.sub
            self._check_alias(login_name, None)
            sub = str(uuid.uuid4())
            self.users[provider_username] = _FakeUser(
                sub=sub,
                login_name=login_name.lower(),
                password_digest=_fake_digest(sub, password),
            )
            return sub

    @sensitive_variables("password")
    def set_password(self, provider_username, password):
        with self._lock:
            self._maybe_fail()
            self._check_password(password)
            user = self._user(provider_username)
            user.password_set = True
            user.password_digest = _fake_digest(user.sub, password)

    @sensitive_variables("password")
    def authenticate(self, login_name, password):
        with self._lock:
            self._maybe_fail()
            wanted = login_name.lower() if isinstance(login_name, str) else ""
            match = next(
                ((name, user) for name, user in self.users.items() if user.login_name == wanted),
                None,
            )
            if match is None:
                raise InvalidCredentials
            name, user = match
            if not (
                user.enabled
                and isinstance(password, str)
                and hmac.compare_digest(user.password_digest, _fake_digest(user.sub, password))
            ):
                raise InvalidCredentials
            user.sign_ins += 1
            return ChildAuthentication(
                issuer=self.issuer(),
                subject=user.sub,
                username=name,
                auth_time=int(time.time()),
            )

    def set_login_name(self, provider_username, login_name):
        with self._lock:
            self._maybe_fail()
            user = self._user(provider_username)
            self._check_alias(login_name, provider_username)
            user.login_name = login_name.lower()

    def disable_user(self, provider_username):
        with self._lock:
            self._maybe_fail()
            self._user(provider_username).enabled = False

    def enable_user(self, provider_username):
        with self._lock:
            self._maybe_fail()
            self._user(provider_username).enabled = True

    def sign_out_everywhere(self, provider_username):
        with self._lock:
            self._maybe_fail()
            self._user(provider_username).sign_outs += 1

    def delete_user(self, provider_username):
        with self._lock:
            self._maybe_fail()
            self.users.pop(provider_username, None)


class CognitoChildIdentityProvider(ChildIdentityProvider):
    """The Cognito admin API on the child pool. Signed with Django's AWS credentials."""

    def issuer(self) -> str:
        return child_pool_issuer()

    @sensitive_variables("password", "response", "tokens")
    def authenticate(self, login_name, password):
        """`AdminInitiateAuth` with `ADMIN_USER_PASSWORD_AUTH` (Django's IAM role only).

        The pool's app client allows no other flow, so nobody can sign a child in from a
        browser, and no child ever holds a token that could change their own password or delete
        their pool user (R1). The tokens are checked here, the refresh token is revoked, and
        everything is dropped before this returns.
        """
        from .authentication import verify_child_access_token

        client_id = settings.COGNITO_CHILD_CLIENT_ID
        if not client_id:
            raise ChildIdentityUnavailable("not_configured")
        try:
            response = self._call(
                "admin_initiate_auth",
                ClientId=client_id,
                AuthFlow="ADMIN_USER_PASSWORD_AUTH",
                AuthParameters={"USERNAME": login_name, "PASSWORD": password},
            )
        except (UserMissing, _NotAuthorized):
            raise InvalidCredentials from None
        tokens = response.get("AuthenticationResult") or {}
        if response.get("ChallengeName") or not tokens.get("AccessToken"):
            # A permanent password is always set by Django, so a challenge means a pool change.
            logger.warning("child identity call failed: unexpected_challenge")
            raise ChildIdentityUnavailable("unexpected_challenge")
        try:
            issuer, verified = verify_child_access_token(tokens["AccessToken"])
        except Exception:  # AuthenticationFailed / AuthenticationUnavailable from the verifier
            logger.warning("child identity call failed: token_unverified")
            raise ChildIdentityUnavailable("token_unverified") from None
        finally:
            self._revoke(tokens.get("RefreshToken"), client_id)
        if not (verified.sub and verified.username and verified.auth_time):
            raise ChildIdentityUnavailable("missing_claim")
        return ChildAuthentication(
            issuer=issuer,
            subject=verified.sub,
            username=verified.username,
            auth_time=verified.auth_time,
        )

    @sensitive_variables("refresh_token")
    def _revoke(self, refresh_token, client_id) -> None:
        """Best effort: the refresh token was never sent anywhere, revoking it is hygiene."""
        if not refresh_token:
            return
        from botocore.exceptions import BotoCoreError, ClientError

        try:
            _admin_client(settings.COGNITO_REGION).revoke_token(
                Token=refresh_token, ClientId=client_id
            )
        except (BotoCoreError, ClientError):
            logger.warning("child identity follow-up deferred: revoke_token")

    def _call(self, operation: str, **params):
        from botocore.exceptions import BotoCoreError, ClientError

        pool_id = settings.COGNITO_CHILD_USER_POOL_ID
        if not (pool_id and settings.COGNITO_REGION):
            raise ChildIdentityUnavailable("not_configured")
        try:
            return getattr(_admin_client(settings.COGNITO_REGION), operation)(
                UserPoolId=pool_id, **params
            )
        except ClientError as error:
            code = error.response.get("Error", {}).get("Code", "")
            if code in {"UsernameExistsException", "AliasExistsException"}:
                raise LoginNameTaken from None
            if code in {"InvalidPasswordException"}:
                raise PasswordRejected from None
            if code == "UserNotFoundException":
                raise UserMissing from None
            if operation == "admin_initiate_auth" and code in {
                "NotAuthorizedException",
                "PasswordResetRequiredException",
                "UserNotConfirmedException",
            }:
                raise _NotAuthorized from None
            logger.warning("child identity call failed: %s", code or "client_error")
            raise ChildIdentityUnavailable(code or "client_error") from None
        except BotoCoreError:
            logger.warning("child identity call failed: network")
            raise ChildIdentityUnavailable("network") from None

    @sensitive_variables("password")
    def create_user(self, provider_username, login_name, password):
        try:
            response = self._call(
                "admin_create_user",
                Username=provider_username,
                # The login name is the `preferred_username` alias: the child signs in with it,
                # the parent can change it, and the internal username never changes.
                UserAttributes=[{"Name": "preferred_username", "Value": login_name}],
                MessageAction="SUPPRESS",  # no email or phone exists to send anything to
            )
            attributes = response.get("User", {}).get("Attributes", [])
        except LoginNameTaken:
            # A retried call finds its own user; any other holder of the alias is a real clash.
            existing = self._existing(provider_username)
            if existing is None:
                raise
            attributes = existing
            # The parent may have retried with another name: the pool follows Django.
            self.set_login_name(provider_username, login_name)
        self.set_password(provider_username, password)
        for attribute in attributes:
            if attribute.get("Name") == "sub" and isinstance(attribute.get("Value"), str):
                return attribute["Value"]
        raise ChildIdentityUnavailable("no_sub")

    def _existing(self, provider_username):
        try:
            return self._call("admin_get_user", Username=provider_username).get(
                "UserAttributes", []
            )
        except UserMissing:
            return None

    @sensitive_variables("password")
    def set_password(self, provider_username, password):
        self._call(
            "admin_set_user_password",
            Username=provider_username,
            Password=password,
            Permanent=True,
        )

    def set_login_name(self, provider_username, login_name):
        self._call(
            "admin_update_user_attributes",
            Username=provider_username,
            UserAttributes=[{"Name": "preferred_username", "Value": login_name}],
        )

    def disable_user(self, provider_username):
        self._call("admin_disable_user", Username=provider_username)

    def enable_user(self, provider_username):
        self._call("admin_enable_user", Username=provider_username)

    def sign_out_everywhere(self, provider_username):
        self._call("admin_user_global_sign_out", Username=provider_username)

    def delete_user(self, provider_username):
        try:
            self._call("admin_delete_user", Username=provider_username)
        except UserMissing:
            return


@lru_cache(maxsize=2)
def _admin_client(region: str):
    import boto3

    return boto3.client("cognito-idp", region_name=region)


_FAKE = FakeChildIdentityProvider()


def get_child_identity_provider() -> ChildIdentityProvider:
    mode = settings.LAI_CHILD_IDENTITY_PROVIDER
    if mode == "cognito":
        return CognitoChildIdentityProvider()
    if mode == "fake":
        return _FAKE
    return DisabledChildIdentityProvider()


def get_child_identity_cleanup_provider() -> ChildIdentityProvider:
    """The provider that deletes child-pool users (removal, child and account deletion).

    Unlike sign-in, cleanup never stops at `disabled`: after a rollback (provider switched off)
    the pool users made while it was on still exist, and a family's right to delete must not
    depend on the sign-in switch (LAI-09 review of #506). So with `disabled` and a child pool still
    configured, cleanup talks to that pool; with no pool configured it refuses, and the caller
    queues the deletion (`ChildPoolDeletion`) instead of blocking.
    """
    mode = settings.LAI_CHILD_IDENTITY_PROVIDER
    if mode == "disabled" and child_pool_issuer():
        return CognitoChildIdentityProvider()
    return get_child_identity_provider()


def reset_fake_provider() -> FakeChildIdentityProvider:
    """Tests: a clean fake pool."""
    global _FAKE
    _FAKE = FakeChildIdentityProvider()
    return _FAKE
