"""Independent child sign-in end to end (ADR-075): provisioning, sign-in, sessions, isolation.

Everything runs against local keys and the in-memory child pool (mocked Cognito); nothing
contacts AWS. Children and parents come from the shared `families` fixture (two families, two
children each), so sibling and cross-family cases are always tested together.
"""

import logging
import time
from datetime import timedelta

import pytest
from django.utils import timezone

from apps.users import child_auth
from apps.users.models import (
    ChildAccountEvent,
    ChildCredential,
    ChildCredentialStatus,
    ChildDevice,
    ChildPlaySession,
    ChildPoolDeletion,
    ChildProfile,
    ParentConsent,
)
from apps.users.tests.conftest import CONSENT_VERSION, PASSWORD, post_sign_in

pytestmark = pytest.mark.django_db

CONSENT_BODY = {"acknowledged": True, "version": CONSENT_VERSION}
SESSION = "/api/v1/child-auth/session/"
RESTORE = "/api/v1/child-auth/session/restore/"
END = "/api/v1/child-auth/session/end/"


def sign_in_url(child):
    return f"/api/v1/children/{child.pk}/sign-in/"


def consent_url(child):
    return f"/api/v1/children/{child.pk}/consents/child-sign-in/"


def child_url(child, suffix=""):
    return f"/api/v1/children/{child.pk}/{suffix}"


def csrf_of(client):
    return client.get(SESSION).json()["csrfToken"]


# --- parent provisioning -------------------------------------------------------------------------


class TestProvisioning:
    def test_parent_enables_sign_in_for_an_existing_child_without_a_new_profile(
        self, families, api, child_pool
    ):
        profiles_before = set(ChildProfile.objects.values_list("pk", flat=True))
        parent = api(families.a)
        assert (
            parent.post(
                consent_url(families.a1), CONSENT_BODY, content_type="application/json"
            ).status_code
            == 201
        )
        response = parent.post(
            sign_in_url(families.a1),
            {"username": "Zinnia01", "password": PASSWORD},
            content_type="application/json",
        )
        assert response.status_code == 201, response.content
        body = response.json()
        assert body["signIn"]["status"] == "ACTIVE"
        assert body["signIn"]["username"] == "zinnia01"  # normalized
        assert PASSWORD not in response.content.decode()
        assert set(ChildProfile.objects.values_list("pk", flat=True)) == profiles_before
        credential = ChildCredential.objects.get(child=families.a1)
        assert credential.subject and credential.issuer == child_pool.issuer
        assert credential.provider_username.startswith("c-")
        assert credential.provider_username != credential.login_name
        assert child_pool.provider.users[credential.provider_username].login_name == "zinnia01"

    def test_consent_comes_first(self, families, api, child_pool):
        response = api(families.a).post(
            sign_in_url(families.a1),
            {"username": "zinnia01", "password": PASSWORD},
            content_type="application/json",
        )
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "consent_required"
        assert child_pool.provider.users == {}

    def test_no_approved_consent_text_means_nobody_can_consent(
        self, families, api, settings, child_pool
    ):
        settings.LAI_CHILD_SIGN_IN_CONSENT_VERSION = ""
        response = api(families.a).post(
            consent_url(families.a1), CONSENT_BODY, content_type="application/json"
        )
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "consent_unavailable"

    @pytest.mark.parametrize(
        "method,suffix,body",
        [
            ("post", "consents/child-sign-in/", None),
            ("post", "sign-in/", {"username": "zinnia01", "password": PASSWORD}),
            ("post", "sign-in/password/", {"password": PASSWORD}),
            ("patch", "sign-in/", {"username": "zinnia02"}),
            ("post", "sign-in/resume/", None),
            ("delete", "sign-in/", None),
            ("put", "sign-in/remember-me/", {"allowed": True}),
        ],
    )
    def test_granting_actions_need_a_recent_parent_sign_in(
        self, families, api, token_for, child_pool, method, suffix, body
    ):
        old = int(time.time()) - 3600
        client = api(token=token_for(families.a.cognito_sub, auth_time=old, iat=old + 10))
        response = getattr(client, method)(
            child_url(families.a1, suffix), body, content_type="application/json"
        )
        assert response.status_code == 403
        assert response.json()["error"]["code"] == "recent_auth_required"

    @pytest.mark.parametrize(
        "method,suffix",
        [
            ("get", "sign-in/"),
            ("post", "consents/child-sign-in/"),
            ("delete", "consents/child-sign-in/"),
            ("post", "sign-in/"),
            ("post", "sign-in/password/"),
            ("post", "sign-in/suspend/"),
            ("post", "sign-in/resume/"),
            ("post", "sign-in/sign-out-everywhere/"),
            ("get", "sign-in/devices/"),
            ("get", "sign-in/sessions/"),
            ("delete", "sign-in/"),
            ("put", "sign-in/remember-me/"),
        ],
    )
    def test_another_family_cannot_see_or_manage_the_sign_in(
        self, families, api, provision, method, suffix
    ):
        provision(families.a, families.a1)
        response = getattr(api(families.b), method)(
            child_url(families.a1, suffix),
            {"username": "intruder1", "password": PASSWORD},
            content_type="application/json",
        )
        assert response.status_code == 404
        credential = ChildCredential.objects.get(child=families.a1)
        assert credential.status == ChildCredentialStatus.ACTIVE

    def test_usernames_are_validated_and_unique_case_insensitively(self, families, api, provision):
        provision(families.a, families.a1, username="zinnia01")
        parent = api(families.a)
        parent.post(consent_url(families.a2), CONSENT_BODY, content_type="application/json")
        for bad in ["abc", "a" * 21, "-dash", "has space", "zephyr-a2", "über1"]:
            response = parent.post(
                sign_in_url(families.a2),
                {"username": bad, "password": PASSWORD},
                content_type="application/json",
            )
            assert response.status_code == 400, bad
            assert response.json()["error"]["code"] == "login_name_invalid"
        response = parent.post(
            sign_in_url(families.a2),
            {"username": "ZINNIA01", "password": PASSWORD},
            content_type="application/json",
        )
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "login_name_unavailable"

    def test_taken_name_answers_are_capped_per_parent(
        self, families, api, provision, child_pool, settings
    ):
        """Names are unique across families: one parent cannot use the answer as a directory."""
        settings.LAI_CHILD_LOGIN_NAME_CONFLICTS_PER_DAY = 5
        provision(families.b, families.b1, username="otter01")
        parent = api(families.a)
        parent.post(consent_url(families.a1), CONSENT_BODY, content_type="application/json")
        body = {"username": "otter01", "password": PASSWORD}
        for _ in range(5):
            response = parent.post(sign_in_url(families.a1), body, content_type="application/json")
            assert response.json()["error"]["code"] == "login_name_unavailable"
        response = parent.post(
            sign_in_url(families.a1),
            {"username": "zinnia01", "password": PASSWORD},
            content_type="application/json",
        )
        assert response.status_code == 429
        assert response.json()["error"]["code"] == "login_name_checks_paused"
        # Another parent is not affected.
        assert api(families.b).post(
            consent_url(families.b2), CONSENT_BODY, content_type="application/json"
        ).status_code in (200, 201)
        response = api(families.b).post(
            sign_in_url(families.b2),
            {"username": "otter01", "password": PASSWORD},
            content_type="application/json",
        )
        assert response.json()["error"]["code"] == "login_name_unavailable"

    def test_common_passwords_are_refused(self, families, api, child_pool):
        parent = api(families.a)
        parent.post(consent_url(families.a1), CONSENT_BODY, content_type="application/json")
        response = parent.post(
            sign_in_url(families.a1),
            {"username": "zinnia01", "password": "password123"},
            content_type="application/json",
        )
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "password_too_common"
        assert not ChildCredential.objects.exists()

    @pytest.mark.parametrize("password", ["short1", "zinnia01-is-me", " leading-space", "x" * 65])
    def test_passwords_are_validated_and_never_echoed(self, families, api, child_pool, password):
        parent = api(families.a)
        parent.post(consent_url(families.a1), CONSENT_BODY, content_type="application/json")
        response = parent.post(
            sign_in_url(families.a1),
            {"username": "zinnia01", "password": password},
            content_type="application/json",
        )
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "password_invalid"
        assert password not in response.content.decode()

    def test_the_request_body_is_closed(self, families, api, child_pool):
        parent = api(families.a)
        parent.post(consent_url(families.a1), CONSENT_BODY, content_type="application/json")
        response = parent.post(
            sign_in_url(families.a1),
            {"username": "zinnia01", "password": PASSWORD, "child": str(families.b1.pk)},
            content_type="application/json",
        )
        assert response.status_code == 400

    def test_a_second_enable_is_refused(self, families, api, provision):
        provision(families.a, families.a1)
        response = api(families.a).post(
            sign_in_url(families.a1),
            {"username": "zinnia09", "password": PASSWORD},
            content_type="application/json",
        )
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "child_sign_in_exists"

    def test_a_pool_outage_leaves_a_retryable_state(self, families, api, child_pool):
        parent = api(families.a)
        parent.post(consent_url(families.a1), CONSENT_BODY, content_type="application/json")
        child_pool.provider.fail_next = "network"
        body = {"username": "zinnia01", "password": PASSWORD}
        response = parent.post(sign_in_url(families.a1), body, content_type="application/json")
        assert response.status_code == 503
        assert ChildCredential.objects.get(child=families.a1).status == "PROVISIONING"
        response = parent.post(sign_in_url(families.a1), body, content_type="application/json")
        assert response.status_code == 201
        assert ChildCredential.objects.filter(child=families.a1).count() == 1

    def _half_provisioned(self, families, api, child_pool):
        """Setup failed after the pool created the user (the answer was lost)."""
        parent = api(families.a)
        parent.post(consent_url(families.a1), CONSENT_BODY, content_type="application/json")
        child_pool.provider.fail_next = "network"
        body = {"username": "zinnia01", "password": PASSWORD}
        assert (
            parent.post(sign_in_url(families.a1), body, content_type="application/json").status_code
            == 503
        )
        credential = ChildCredential.objects.get(child=families.a1)
        child_pool.provider.create_user(credential.provider_username, "zinnia01", PASSWORD)
        return parent, credential

    def test_a_retry_with_another_name_moves_the_pool_name_too(
        self, families, api, child_pool, child_client
    ):
        parent, credential = self._half_provisioned(families, api, child_pool)
        body = {"username": "zephyr02", "password": PASSWORD}
        assert (
            parent.post(sign_in_url(families.a1), body, content_type="application/json").status_code
            == 201
        )
        assert child_pool.provider.users[credential.provider_username].login_name == "zephyr02"
        assert post_sign_in(child_client(), "zephyr02").status_code == 201
        assert post_sign_in(child_client(), "zinnia01").status_code == 403

    def test_a_half_provisioned_sign_in_can_be_removed(self, families, api, child_pool):
        parent, credential = self._half_provisioned(families, api, child_pool)
        response = parent.delete(sign_in_url(families.a1))
        assert response.status_code == 200
        credential.refresh_from_db()
        assert credential.status == "REVOKED" and not credential.provider_cleanup_pending
        assert credential.provider_username not in child_pool.provider.users

    def test_a_half_provisioned_child_can_be_deleted(self, families, api, child_pool):
        parent, credential = self._half_provisioned(families, api, child_pool)
        assert parent.delete(child_url(families.a1)).status_code == 204
        assert credential.provider_username not in child_pool.provider.users
        assert not ChildCredential.objects.filter(child_id=families.a1.pk).exists()

    def test_a_name_clash_in_django_keeps_the_retryable_state(
        self, families, api, child_pool, provision
    ):
        provision(families.a, families.a2, username="zephyr02")
        parent, credential = self._half_provisioned(families, api, child_pool)
        body = {"username": "zephyr02", "password": PASSWORD}
        response = parent.post(sign_in_url(families.a1), body, content_type="application/json")
        assert response.status_code == 409
        credential.refresh_from_db()
        assert (credential.status, credential.login_name) == ("PROVISIONING", "zinnia01")
        body = {"username": "zinnia03", "password": PASSWORD}
        response = parent.post(sign_in_url(families.a1), body, content_type="application/json")
        assert response.status_code == 201
        assert child_pool.provider.users[credential.provider_username].login_name == "zinnia03"

    def test_a_name_clash_in_the_pool_leaves_no_pool_user_behind(self, families, api, child_pool):
        child_pool.provider.create_user("c-elsewhere", "zephyr02", PASSWORD)  # pool only
        parent, credential = self._half_provisioned(families, api, child_pool)
        body = {"username": "zephyr02", "password": PASSWORD}
        response = parent.post(sign_in_url(families.a1), body, content_type="application/json")
        assert response.status_code == 409
        credential.refresh_from_db()
        assert credential.status == "REVOKED" and not credential.provider_cleanup_pending
        assert credential.provider_username not in child_pool.provider.users
        body = {"username": "zinnia03", "password": PASSWORD}
        response = parent.post(sign_in_url(families.a1), body, content_type="application/json")
        assert response.status_code == 201

    def test_a_disabled_provider_refuses_provisioning(self, families, api, settings, child_pool):
        settings.LAI_CHILD_IDENTITY_PROVIDER = "disabled"
        parent = api(families.a)
        parent.post(consent_url(families.a1), CONSENT_BODY, content_type="application/json")
        response = parent.post(
            sign_in_url(families.a1),
            {"username": "zinnia01", "password": PASSWORD},
            content_type="application/json",
        )
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "child_identity_unavailable"

    def test_audit_records_hold_action_codes_only(self, families, provision):
        provision(families.a, families.a1)
        events = list(ChildAccountEvent.objects.filter(child=families.a1))
        assert {e.action for e in events} == {"CONSENT_GRANTED", "SIGN_IN_ENABLED"}
        fields = {f.name for f in ChildAccountEvent._meta.get_fields()}
        assert fields == {"id", "child", "parent", "action", "occurred_at"}


# --- sign-in (server side, OD-10) ---------------------------------------------------------------


class TestSignIn:
    def test_a_child_signs_in_with_username_and_password_only(
        self, families, provision, sign_in, child_pool
    ):
        credential = provision(families.a, families.a1)
        client, body = sign_in(credential)
        assert body["child"]["id"] == str(families.a1.pk)
        assert body["remembered"] is False
        cookie = client.cookies["lai_child_session"]
        assert cookie["httponly"] and cookie["samesite"] == "Strict"
        assert cookie["path"] == "/api/v1/"
        assert client.get(SESSION).json()["child"]["id"] == str(families.a1.pk)
        assert ChildPlaySession.objects.filter(child=families.a1).count() == 1
        assert child_pool.provider.users[credential.provider_username].sign_ins == 1

    def test_the_response_never_carries_a_pool_token(self, families, provision, sign_in):
        credential = provision(families.a, families.a1)
        client, body = sign_in(credential)
        assert set(body) == {"child", "csrfToken", "expiresAt", "remembered"}
        assert PASSWORD not in str(body) and credential.subject not in str(body)

    def test_the_session_is_stored_only_as_a_digest(self, families, provision, sign_in):
        client, _ = sign_in(provision(families.a, families.a1))
        value = client.cookies["lai_child_session"].value
        session = ChildPlaySession.objects.get(child=families.a1)
        assert value not in {session.token_hash, str(session.pk)}
        assert len(session.token_hash) == 64

    @pytest.mark.parametrize(
        "username,password",
        [
            ("zinnia01", "Wrong-Password-1"),  # wrong password
            ("nobody-here", PASSWORD),  # unknown name
            ("ZINNIA01 ", "Wrong-Password-1"),  # normalized, still wrong
            ("zinnia02", PASSWORD),  # the sibling's name with this child's password
            ("ab", PASSWORD),  # malformed name
        ],
    )
    def test_wrong_details_get_one_calm_answer(
        self, families, provision, child_client, username, password
    ):
        provision(families.a, families.a1, username="zinnia01")
        provision(families.a, families.a2, username="zinnia02", password="Other-Child-Pass7")
        response = post_sign_in(child_client(), username, password)
        assert response.status_code == 403
        error = response.json()["error"]
        assert error["code"] == "child_sign_in_unavailable"
        assert "grown-up" in error["message"]
        assert not ChildPlaySession.objects.exists()

    def test_the_sign_in_header_is_required(self, families, provision, child_client):
        credential = provision(families.a, families.a1)
        response = post_sign_in(child_client(), credential.login_name, header=False)
        assert response.status_code == 403
        assert not ChildPlaySession.objects.exists()

    def test_a_foreign_origin_is_refused(self, families, provision, child_client):
        credential = provision(families.a, families.a1)
        response = post_sign_in(
            child_client(), credential.login_name, HTTP_ORIGIN="https://evil.example"
        )
        assert response.status_code == 403

    def test_the_sites_own_origin_is_accepted_when_the_api_has_another_host(
        self, families, provision, child_client, settings
    ):
        """Behind CloudFront the API sees its own host, the browser sends the site's origin."""
        credential = provision(families.a, families.a1)
        site = {"HTTP_ORIGIN": "https://lai.example"}
        assert post_sign_in(child_client(), credential.login_name, **site).status_code == 403
        settings.LAI_CHILD_ALLOWED_ORIGINS = ["https://lai.example"]
        client = child_client()
        response = post_sign_in(client, credential.login_name, **site)
        assert response.status_code == 201
        csrf = response.json()["csrfToken"]
        assert client.post(END, HTTP_X_LAI_CHILD_CSRF=csrf, **site).status_code == 204
        other = {"HTTP_ORIGIN": "https://evil.example"}
        assert post_sign_in(child_client(), credential.login_name, **other).status_code == 403

    def test_the_request_body_is_closed(self, families, provision, child_client):
        credential = provision(families.a, families.a1)
        response = child_client().post(
            SESSION,
            {"username": credential.login_name, "password": PASSWORD, "child": "x"},
            content_type="application/json",
            HTTP_X_LAI_CHILD_SIGN_IN="1",
        )
        assert response.status_code == 400

    def test_a_bearer_token_signs_nobody_in(self, families, provision, child_pool, child_client):
        credential = provision(families.a, families.a1)
        response = child_client().post(
            SESSION,
            {},
            content_type="application/json",
            HTTP_X_LAI_CHILD_SIGN_IN="1",
            HTTP_AUTHORIZATION=f"Bearer {child_pool.token(credential)}",
        )
        assert response.status_code == 400
        assert not ChildPlaySession.objects.exists()

    def test_suspended_inactive_or_unconsented_children_cannot_sign_in(
        self, families, provision, child_client
    ):
        credential = provision(families.a, families.a1)

        def attempt():
            return post_sign_in(child_client(), credential.login_name).status_code

        child_auth.withdraw_sign_in_consent(families.a, families.a1.pk)
        assert attempt() == 403
        child_auth.grant_sign_in_consent(
            families.a, families.a1.pk, acknowledged=True, version=CONSENT_VERSION
        )
        ChildProfile.objects.filter(pk=families.a1.pk).update(active=False)
        assert attempt() == 403
        ChildProfile.objects.filter(pk=families.a1.pk).update(active=True)
        child_auth.suspend_sign_in(families.a, families.a1.pk)
        assert attempt() == 403

    def test_the_old_password_stops_working_after_a_reset(self, families, provision, child_client):
        credential = provision(families.a, families.a1)
        child_auth.set_password(families.a, families.a1.pk, password="Brand-New-Pass9")
        assert post_sign_in(child_client(), credential.login_name).status_code == 403

    def test_a_pool_outage_is_a_calm_503_and_not_a_failure(
        self, families, provision, child_pool, child_client, settings
    ):
        settings.LAI_CHILD_SIGN_IN_MAX_FAILURES = 3
        credential = provision(families.a, families.a1)
        for _ in range(4):
            child_pool.provider.fail_next = "network"
            response = post_sign_in(child_client(), credential.login_name)
            assert response.status_code == 503
            assert response.json()["error"]["code"] == "child_identity_unavailable"
        assert post_sign_in(child_client(), credential.login_name).status_code == 201

    def test_remember_me_works_only_when_the_parent_allows_it(
        self, families, provision, child_client
    ):
        credential = provision(families.a, families.a1)
        assert credential.remember_device_allowed is False  # off by default (OD-8)
        client = child_client()
        response = post_sign_in(client, credential.login_name, remember=True)
        assert response.status_code == 201
        assert response.json()["remembered"] is False
        assert not ChildDevice.objects.exists()
        assert not client.cookies.get("lai_child_device", None) or (
            client.cookies["lai_child_device"].value == ""
        )

    def test_nothing_sensitive_is_logged(self, families, provision, sign_in, caplog, child_client):
        caplog.set_level(logging.DEBUG)
        credential = provision(families.a, families.a1, username="zinnia01")
        client, _ = sign_in(credential, remember=True)
        session_value = client.cookies["lai_child_session"].value
        device_value = client.cookies["lai_child_device"].value
        post_sign_in(child_client(), "zinnia01", "Wrong-Password-1")
        client.post(END, HTTP_X_LAI_CHILD_CSRF="wrong")
        text = caplog.text
        for secret in [
            PASSWORD,
            "Wrong-Password-1",
            "zinnia01",
            str(families.a1.pk),
            families.a1.nickname,
            credential.subject,
            credential.provider_username,
            session_value,
            device_value,
        ]:
            assert secret not in text


# --- shared rate limits (OD-10, R2 and R3) -------------------------------------------------------


class TestRateLimits:
    def test_repeated_failures_pause_the_name_even_for_the_right_password(
        self, families, provision, child_client, settings
    ):
        settings.LAI_CHILD_SIGN_IN_MAX_FAILURES = 3
        credential = provision(families.a, families.a1, username="zinnia01")
        provision(families.a, families.a2, username="zinnia02")
        for _ in range(3):
            assert post_sign_in(child_client(), "zinnia01", "Wrong-Password-1").status_code == 403
        paused = post_sign_in(child_client(), "zinnia01")
        assert paused.status_code == 429
        assert paused.json()["error"]["code"] == "child_sign_in_paused"
        assert "grown-up" in paused.json()["error"]["message"]
        assert int(paused["Retry-After"]) > 0
        # Another child is not affected, and the parent's new password lifts the pause.
        assert post_sign_in(child_client(), "zinnia02").status_code == 201
        child_auth.set_password(families.a, families.a1.pk, password="Brand-New-Pass9")
        assert (
            post_sign_in(child_client(), credential.login_name, "Brand-New-Pass9").status_code
            == 201
        )

    def test_the_pause_ends_with_its_window(self, families, provision, child_client, settings):
        from apps.users.models import AuthRateLimit

        settings.LAI_CHILD_SIGN_IN_MAX_FAILURES = 3
        provision(families.a, families.a1, username="zinnia01")
        for _ in range(3):
            post_sign_in(child_client(), "zinnia01", "Wrong-Password-1")
        assert post_sign_in(child_client(), "zinnia01").status_code == 429
        AuthRateLimit.objects.update(window_started_at=timezone.now() - timedelta(seconds=901))
        assert post_sign_in(child_client(), "zinnia01").status_code == 201

    def test_many_attempts_from_one_address_are_paused(
        self, families, provision, child_client, settings
    ):
        settings.LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS = 10
        credential = provision(families.a, families.a1)
        for n in range(10):
            post_sign_in(child_client(), f"guess{n:03d}", "Wrong-Password-1")
        response = post_sign_in(child_client(), credential.login_name)
        assert response.status_code == 429
        assert response.json()["error"]["code"] == "child_sign_in_paused"

    def test_a_forged_forwarded_header_does_not_dodge_the_address_limit(
        self, families, provision, child_client, settings
    ):
        settings.LAI_CHILD_SIGN_IN_ADDRESS_ATTEMPTS = 10
        credential = provision(families.a, families.a1)
        for n in range(10):
            post_sign_in(
                child_client(),
                f"guess{n:03d}",
                "Wrong-Password-1",
                HTTP_X_FORWARDED_FOR=f"203.0.113.{n}",
            )
        response = post_sign_in(
            child_client(), credential.login_name, HTTP_X_FORWARDED_FOR="203.0.113.99"
        )
        assert response.status_code == 429

    def test_limits_live_in_the_database_under_hmac_keys(self, families, provision, child_client):
        from apps.users.models import AuthRateLimit

        provision(families.a, families.a1, username="zinnia01")
        post_sign_in(child_client(), "zinnia01", "Wrong-Password-1")
        keys = list(AuthRateLimit.objects.values_list("key", flat=True))
        assert keys and all(len(key) == 64 for key in keys)
        assert not any("zinnia01" in key or "127.0.0.1" in key for key in keys)

    def test_each_attempt_is_counted_before_the_pool_is_asked(
        self, families, provision, child_client, child_pool, monkeypatch, settings
    ):
        """Parallel guesses cannot all pass a check made before any of them failed."""
        from apps.users import rate_limits

        provision(families.a, families.a1, username="zinnia01")
        key = child_auth._name_limit_key("zinnia01")
        window = settings.LAI_CHILD_SIGN_IN_FAILURE_WINDOW_SECONDS
        seen = []
        real = child_pool.provider.authenticate

        def watching(login_name, password):
            seen.append(rate_limits.current(key, window_seconds=window).count)
            return real(login_name, password)

        monkeypatch.setattr(child_pool.provider, "authenticate", watching)
        post_sign_in(child_client(), "zinnia01", "Wrong-Password-1")
        post_sign_in(child_client(), "zinnia01", "Wrong-Password-2")
        assert seen == [1, 2]
        assert post_sign_in(child_client(), "zinnia01").status_code == 201
        assert rate_limits.current(key, window_seconds=window).count == 0

    def test_the_route_throttle_is_shared(self, families, provision, child_client, monkeypatch):
        from apps.users.child_auth_views import ChildSignInThrottle
        from apps.users.models import AuthRateLimit

        monkeypatch.setattr(ChildSignInThrottle, "THROTTLE_RATES", {"child_sign_in": "3/min"})
        credential = provision(families.a, families.a1)
        statuses = [
            post_sign_in(child_client(), credential.login_name).status_code for _ in range(5)
        ]
        assert statuses == [201, 201, 201, 429, 429]
        assert AuthRateLimit.objects.count() >= 2  # the route throttle and the address limit


# --- the child session as a credential -----------------------------------------------------------


class TestChildSession:
    def test_the_child_reaches_their_own_gameplay_and_progress(self, families, provision, sign_in):
        from apps.progression.models import WorldChange

        before = WorldChange.objects.filter(child=families.a1).count()
        client, _ = sign_in(provision(families.a, families.a1))
        assert client.get(child_url(families.a1)).status_code == 200
        response = client.get(child_url(families.a1, "world-changes/"))
        assert response.status_code == 200
        assert WorldChange.objects.filter(child=families.a1).count() == before

    def test_learning_journey_is_read_only_and_scoped_to_the_child(
        self, families, provision, sign_in, api
    ):
        client, body = sign_in(provision(families.a, families.a1))
        url = child_url(families.a1, "learning-journey/")
        response = client.get(url)
        assert response.status_code == 200, response.content
        parent_response = api(families.a).get(url)
        assert parent_response.status_code == 200
        assert response.json() == parent_response.json()

        for other in (families.a2, families.b1):
            assert client.get(child_url(other, "learning-journey/")).status_code == 404
        unknown = "/api/v1/children/00000000-0000-4000-8000-0000000000ff/learning-journey/"
        assert client.get(unknown).status_code == 404

        for method in ("post", "put", "patch", "delete"):
            denied = getattr(client, method)(
                url, {}, content_type="application/json", HTTP_X_LAI_CHILD_CSRF=body["csrfToken"]
            )
            assert denied.status_code == 401, method

    @pytest.mark.parametrize("who", ["a2", "b1"])
    def test_a_sibling_or_another_family_is_404(self, families, provision, sign_in, who):
        client, _ = sign_in(provision(families.a, families.a1))
        other = getattr(families, who)
        for suffix in ["", "world-changes/", "home/", "inventory/", "rewards/", "skill-progress/"]:
            assert client.get(child_url(other, suffix)).status_code == 404, suffix

    @pytest.mark.parametrize(
        "method,path",
        [
            ("get", "/api/v1/me/"),
            ("get", "/api/v1/children/"),
            ("post", "/api/v1/children/"),
            ("patch", "{child}"),
            ("delete", "{child}"),
            ("get", "{child}sign-in/"),
            ("post", "{child}sign-in/"),
            ("patch", "{child}sign-in/"),
            ("delete", "{child}sign-in/"),
            ("post", "{child}sign-in/password/"),
            ("post", "{child}sign-in/resume/"),
            ("post", "{child}sign-in/suspend/"),
            ("post", "{child}sign-in/sign-out-everywhere/"),
            ("put", "{child}sign-in/remember-me/"),
            ("get", "{child}sign-in/devices/"),
            ("get", "{child}sign-in/sessions/"),
            ("patch", "{child}gameplay-settings/"),
            ("post", "{child}consents/child-sign-in/"),
            ("delete", "{child}consents/child-sign-in/"),
            ("post", "{child}photo/"),
            ("post", "{child}game-launches/"),
            ("get", "{child}ai/safety-events/"),
            ("delete", "{child}ai/history/"),
            ("delete", "{child}world-state/"),
            ("delete", "{child}quests/"),
            ("patch", "{child}audio/settings/"),
            ("post", "{child}coop-sessions/"),
            # Parent-only until the owner decides otherwise (deny by default, LAI-08 v2).
            ("get", "{child}learning-profile/"),
            ("patch", "{child}learning-profile/preferences/"),
            ("delete", "{child}learning-profile/preferences/"),
            ("get", "{child}learning-insights/"),
        ],
    )
    def test_parent_only_routes_never_accept_a_child_session(
        self, families, provision, sign_in, method, path
    ):
        client, body = sign_in(provision(families.a, families.a1))
        url = path.format(child=child_url(families.a1))
        response = getattr(client, method)(
            url, {}, content_type="application/json", HTTP_X_LAI_CHILD_CSRF=body["csrfToken"]
        )
        assert response.status_code == 401, (method, url)

    def test_a_child_token_is_never_a_bearer_token(self, families, provision, child_pool, api):
        credential = provision(families.a, families.a1)
        client = api(token=child_pool.token(credential))
        for url in ["/api/v1/me/", child_url(families.a1), child_url(families.a1, "home/")]:
            assert client.get(url).status_code == 401, url

    def test_writes_need_the_csrf_header_and_a_same_origin(self, families, provision, sign_in):
        client, body = sign_in(provision(families.a, families.a1))
        url = child_url(families.a1, "world-changes/")
        missing = client.post(url, {}, content_type="application/json")
        assert missing.status_code == 403
        assert missing.json()["error"]["code"] == "child_csrf_failed"
        foreign = client.post(
            url,
            {},
            content_type="application/json",
            HTTP_X_LAI_CHILD_CSRF=body["csrfToken"],
            HTTP_ORIGIN="https://evil.example",
        )
        assert foreign.status_code == 403
        ok = client.post(
            url, {}, content_type="application/json", HTTP_X_LAI_CHILD_CSRF=body["csrfToken"]
        )
        assert ok.status_code not in {401, 403}

    def test_a_planted_cookie_is_never_adopted(self, families, provision, child_client):
        credential = provision(families.a, families.a1)
        client = child_client()
        planted = "attacker-chosen-value-0123456789abcdef"
        client.cookies["lai_child_session"] = planted
        assert client.get(SESSION).status_code == 401
        post_sign_in(client, credential.login_name)
        assert client.cookies["lai_child_session"].value != planted
        assert child_auth.session_for_value(planted) is None

    def test_idle_and_absolute_expiry(self, families, provision, sign_in, settings):
        client, _ = sign_in(provision(families.a, families.a1))
        value = client.cookies["lai_child_session"].value
        now = timezone.now()
        assert child_auth.session_for_value(value, now=now) is not None
        idle = now + timedelta(seconds=settings.LAI_CHILD_SESSION_IDLE_SECONDS + 1)
        assert child_auth.session_for_value(value, now=idle) is None
        ChildPlaySession.objects.update(last_seen_at=now + timedelta(hours=13))
        late = now + timedelta(seconds=settings.LAI_CHILD_SESSION_MAX_SECONDS + 1)
        assert child_auth.session_for_value(value, now=late) is None

    def test_sign_out_ends_the_session(self, families, provision, sign_in):
        client, body = sign_in(provision(families.a, families.a1))
        response = client.post(END, HTTP_X_LAI_CHILD_CSRF=body["csrfToken"])
        assert response.status_code == 204
        assert client.get(child_url(families.a1)).status_code == 401
        assert ChildPlaySession.objects.get(child=families.a1).revoked_at is not None


# --- shared devices and remembered sign-in -------------------------------------------------------


class TestDevices:
    def test_a_second_child_on_the_same_browser_replaces_the_first(
        self, families, provision, sign_in
    ):
        a1 = provision(families.a, families.a1, username="zinnia01")
        a2 = provision(families.a, families.a2, username="zephyr02")
        client, _ = sign_in(a1, remember=True)
        first_session = client.cookies["lai_child_session"].value
        first_device = client.cookies["lai_child_device"].value
        sign_in(a2, client=client)
        assert child_auth.session_for_value(first_session) is None
        assert ChildDevice.objects.get(child=families.a1).revoked_at is not None
        assert client.get(child_url(families.a1)).status_code == 404
        assert client.get(child_url(families.a2)).status_code == 200
        with pytest.raises(child_auth.SignInRefused):
            child_auth.sign_in_with_device(first_device)

    def test_remember_me_reopens_the_session_and_rotates_the_device(
        self, families, provision, sign_in
    ):
        client, body = sign_in(provision(families.a, families.a1), remember=True)
        assert body["remembered"] is True
        device_cookie = client.cookies["lai_child_device"]
        assert device_cookie["path"] == "/api/v1/child-auth/" and device_cookie["httponly"]
        old_device = device_cookie.value
        old_session = client.cookies["lai_child_session"].value
        response = client.post(RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1")
        assert response.status_code == 201
        assert response.json()["child"]["id"] == str(families.a1.pk)
        assert client.cookies["lai_child_device"].value != old_device
        assert child_auth.session_for_value(old_session) is None
        with pytest.raises(child_auth.SignInRefused):
            child_auth.sign_in_with_device(old_device)  # a copied cookie stops working

    def test_restore_needs_the_sign_in_header(self, families, provision, sign_in):
        client, _ = sign_in(provision(families.a, families.a1), remember=True)
        assert client.post(RESTORE).status_code == 403
        assert (
            client.post(
                RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1", HTTP_ORIGIN="https://x.example"
            ).status_code
            == 403
        )

    def test_sign_out_forgets_the_remembered_device(self, families, provision, sign_in):
        client, body = sign_in(provision(families.a, families.a1), remember=True)
        client.post(END, HTTP_X_LAI_CHILD_CSRF=body["csrfToken"])
        assert ChildDevice.objects.get(child=families.a1).revoked_at is not None
        assert client.post(RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1").status_code == 403

    def test_sign_out_after_the_session_expired_still_forgets_the_device(
        self, families, provision, sign_in
    ):
        """Shared device: the next person must not be restored as this child."""
        client, body = sign_in(provision(families.a, families.a1), remember=True)
        ChildPlaySession.objects.update(last_seen_at=timezone.now() - timedelta(days=1))
        response = client.post(
            END, HTTP_X_LAI_CHILD_CSRF=body["csrfToken"], HTTP_X_LAI_CHILD_SIGN_IN="1"
        )
        assert response.status_code == 204
        assert ChildDevice.objects.get(child=families.a1).revoked_at is not None
        assert client.post(RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1").status_code == 403

    def test_the_parent_sees_and_revokes_remembered_devices(
        self, families, provision, sign_in, api
    ):
        client, _ = sign_in(provision(families.a, families.a1), remember=True)
        parent = api(families.a)
        devices = parent.get(child_url(families.a1, "sign-in/devices/")).json()["devices"]
        assert len(devices) == 1
        assert set(devices[0]) == {"id", "rememberedAt", "lastUsedAt", "expiresAt"}
        assert (
            api(families.b)
            .delete(child_url(families.a1, f"sign-in/devices/{devices[0]['id']}/"))
            .status_code
            == 404
        )
        response = parent.delete(child_url(families.a1, f"sign-in/devices/{devices[0]['id']}/"))
        assert response.status_code == 204
        assert client.get(child_url(families.a1)).status_code == 401
        assert client.post(RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1").status_code == 403

    def test_a_device_cannot_be_used_after_a_reset(self, families, provision, sign_in):
        client, _ = sign_in(provision(families.a, families.a1), remember=True)
        child_auth.set_password(families.a, families.a1.pk, password="Brand-New-Pass9")
        response = client.post(RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1")
        assert response.status_code == 403
        assert client.cookies["lai_child_device"].value == ""  # forgotten


# --- "Signed-in devices": the parent's list of sessions, and ending one -------------------------

CHROME_WINDOWS = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
)
SAFARI_IPHONE = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)


class TestSessionList:
    @pytest.mark.parametrize(
        "agent,label",
        [
            (CHROME_WINDOWS, "Chrome on Windows"),
            (SAFARI_IPHONE, "Safari on iOS"),
            ("curl/8.0", ""),
            ("", ""),
        ],
    )
    def test_the_label_is_coarse(self, agent, label):
        assert child_auth.describe_client(agent) == label

    def test_a_non_string_agent_has_no_label(self):
        assert child_auth.describe_client(None) == ""

    def test_the_list_shows_status_label_and_times_only(self, families, provision, api):
        provision(families.a, families.a1)
        credential = ChildCredential.objects.get(child=families.a1)
        _, session = child_auth._new_session(credential, timezone.now(), None, "Chrome on Windows")
        body = api(families.a).get(child_url(families.a1, "sign-in/sessions/")).json()
        assert [set(row) for row in body["sessions"]] == [
            {"id", "status", "clientLabel", "signedInAt", "lastActiveAt", "remembered"}
        ]
        row = body["sessions"][0]
        assert row["id"] == str(session.pk)
        assert row["status"] == "ACTIVE" and row["clientLabel"] == "Chrome on Windows"
        text = str(body)
        assert "token" not in text.lower() and "address" not in text.lower()

    def test_a_real_sign_in_records_the_browser_label(
        self, families, provision, sign_in, api, child_client
    ):
        credential = provision(families.a, families.a1)
        browser = child_client()
        browser.defaults["HTTP_USER_AGENT"] = CHROME_WINDOWS
        client, _ = sign_in(credential, client=browser)
        row = api(families.a).get(child_url(families.a1, "sign-in/sessions/")).json()["sessions"][0]
        assert row["clientLabel"] == "Chrome on Windows"
        assert "Mozilla" not in str(row)
        assert client.get(child_url(families.a1)).status_code == 200

    def test_idle_expired_and_ended_sessions_are_labelled(self, families, provision, api):
        provision(families.a, families.a1)
        credential = ChildCredential.objects.get(child=families.a1)
        at = timezone.now()
        _, active = child_auth._new_session(credential, at)
        _, idle = child_auth._new_session(credential, at - timedelta(minutes=5))
        ChildPlaySession.objects.filter(pk=idle.pk).update(last_seen_at=at - timedelta(days=1))
        _, ended = child_auth._new_session(credential, at - timedelta(minutes=10))
        ChildPlaySession.objects.filter(pk=ended.pk).update(revoked_at=at)
        rows = api(families.a).get(child_url(families.a1, "sign-in/sessions/")).json()["sessions"]
        assert {r["id"]: r["status"] for r in rows} == {
            str(active.pk): "ACTIVE",
            str(idle.pk): "EXPIRED",
            str(ended.pk): "REVOKED",
        }

    def test_ending_one_session_refuses_it_at_once_and_leaves_the_others(
        self, families, provision, sign_in, api
    ):
        credential = provision(families.a, families.a1)
        first, _ = sign_in(credential)
        second, _ = sign_in(credential)
        rows = api(families.a).get(child_url(families.a1, "sign-in/sessions/")).json()["sessions"]
        assert len(rows) == 2
        first_id = ChildPlaySession.objects.get(
            token_hash=child_auth._digest(first.cookies["lai_child_session"].value)
        ).pk
        response = api(families.a).delete(child_url(families.a1, f"sign-in/sessions/{first_id}/"))
        assert response.status_code == 204
        assert first.get(child_url(families.a1)).status_code == 401
        assert second.get(child_url(families.a1)).status_code == 200
        assert (
            ChildAccountEvent.objects.filter(child=families.a1, action="SESSION_REVOKED").count()
            == 1
        )

    def test_another_family_cannot_end_a_session(self, families, provision, sign_in, api):
        credential = provision(families.a, families.a1)
        client, _ = sign_in(credential)
        session = ChildPlaySession.objects.get(child=families.a1)
        response = api(families.b).delete(child_url(families.a1, f"sign-in/sessions/{session.pk}/"))
        assert response.status_code == 404
        assert client.get(child_url(families.a1)).status_code == 200

    def test_a_sibling_session_id_is_not_found_under_this_child(
        self, families, provision, sign_in, api
    ):
        a1 = provision(families.a, families.a1, username="zinnia01")
        a2 = provision(families.a, families.a2, username="zephyr02")
        sign_in(a1)
        sign_in(a2)
        other = ChildPlaySession.objects.get(child=families.a2)
        response = api(families.a).delete(child_url(families.a1, f"sign-in/sessions/{other.pk}/"))
        assert response.status_code == 404
        assert ChildPlaySession.objects.get(pk=other.pk).revoked_at is None

    def test_ending_an_ended_session_is_not_found(self, families, provision, sign_in, api):
        sign_in(provision(families.a, families.a1))
        session = ChildPlaySession.objects.get(child=families.a1)
        url = child_url(families.a1, f"sign-in/sessions/{session.pk}/")
        assert api(families.a).delete(url).status_code == 204
        assert api(families.a).delete(url).status_code == 404

    def test_a_password_reset_ends_the_listed_sessions(self, families, provision, sign_in, api):
        credential = provision(families.a, families.a1)
        client, _ = sign_in(credential)
        child_auth.set_password(families.a, families.a1.pk, password="Brand-New-Pass9")
        assert client.get(child_url(families.a1)).status_code == 401


# --- parent controls take effect at once ---------------------------------------------------------


class TestParentControls:
    def test_suspend_is_immediate_and_resume_keeps_old_sessions_out(
        self, families, provision, sign_in, child_pool, api, child_client
    ):
        credential = provision(families.a, families.a1)
        client, _ = sign_in(credential)
        parent = api(families.a)
        response = parent.post(child_url(families.a1, "sign-in/suspend/"))
        assert response.status_code == 200
        assert response.json()["signIn"]["status"] == "SUSPENDED"
        assert response.json()["providerSynced"] is True
        assert client.get(child_url(families.a1)).status_code == 401
        assert child_pool.provider.users[credential.provider_username].enabled is False
        assert parent.post(child_url(families.a1, "sign-in/resume/")).status_code == 200
        assert child_pool.provider.users[credential.provider_username].enabled is True
        assert client.get(child_url(families.a1)).status_code == 401  # the old session stays out
        assert post_sign_in(child_client(), credential.login_name).status_code == 201

    def test_turning_the_profile_off_ends_sessions_for_good(
        self, families, provision, sign_in, api
    ):
        client, _ = sign_in(provision(families.a, families.a1), remember=True)
        parent = api(families.a)
        off = parent.patch(
            child_url(families.a1), {"active": False}, content_type="application/json"
        )
        assert off.status_code == 200
        assert (
            parent.patch(
                child_url(families.a1), {"active": True}, content_type="application/json"
            ).status_code
            == 200
        )
        assert client.get(child_url(families.a1)).status_code == 401  # not revived
        assert ChildDevice.objects.get(child=families.a1).revoked_at is not None

    @pytest.mark.parametrize("action", ["sign_out_everywhere", "suspend_sign_in"])
    def test_a_protective_change_during_sign_in_wins(
        self, families, provision, child_client, child_pool, monkeypatch, action
    ):
        """The parent acts while the pool is checking the password: no session survives."""
        credential = provision(families.a, families.a1)
        real = child_pool.provider.authenticate

        def racing(login_name, password):
            result = real(login_name, password)
            getattr(child_auth, action)(families.a, families.a1.pk)
            return result

        monkeypatch.setattr(child_pool.provider, "authenticate", racing)
        assert post_sign_in(child_client(), credential.login_name).status_code == 403
        assert not ChildPlaySession.objects.filter(
            child=families.a1, revoked_at__isnull=True
        ).exists()

    def test_switching_the_provider_off_is_an_immediate_rollback(
        self, families, provision, sign_in, settings
    ):
        credential = provision(families.a, families.a1)
        client, _ = sign_in(credential, remember=True)
        settings.LAI_CHILD_IDENTITY_PROVIDER = "disabled"
        assert client.get(child_url(families.a1)).status_code == 401
        assert client.post(RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1").status_code == 403
        settings.LAI_CHILD_IDENTITY_PROVIDER = "fake"  # switched back on: nothing was deleted
        assert post_sign_in(client, credential.login_name).status_code == 201

    def test_suspension_holds_even_when_the_pool_is_unreachable(
        self, families, provision, sign_in, child_pool, api
    ):
        client, _ = sign_in(provision(families.a, families.a1))
        child_pool.provider.fail_next = "network"
        response = api(families.a).post(child_url(families.a1, "sign-in/suspend/"))
        assert response.status_code == 200
        assert response.json()["providerSynced"] is False
        assert client.get(child_url(families.a1)).status_code == 401

    def test_sign_out_everywhere(self, families, provision, sign_in, api):
        credential = provision(families.a, families.a1)
        first, _ = sign_in(credential)
        second, _ = sign_in(credential, remember=True)
        response = api(families.a).post(child_url(families.a1, "sign-in/sign-out-everywhere/"))
        assert response.status_code == 200
        assert response.json()["signIn"]["activeSessions"] == 0
        assert response.json()["signIn"]["rememberedDevices"] == 0
        assert first.get(child_url(families.a1)).status_code == 401
        assert second.get(child_url(families.a1)).status_code == 401

    def test_parent_password_reset_ends_sessions(
        self, families, provision, sign_in, api, child_pool
    ):
        credential = provision(families.a, families.a1)
        client, _ = sign_in(credential)
        response = api(families.a).post(
            child_url(families.a1, "sign-in/password/"),
            {"password": "Brand-New-Pass9"},
            content_type="application/json",
        )
        assert response.status_code == 200
        assert "Brand-New-Pass9" not in response.content.decode()
        assert client.get(child_url(families.a1)).status_code == 401
        assert child_pool.provider.users[credential.provider_username].sign_outs >= 1

    def test_a_reset_the_pool_failed_still_ends_sessions(
        self, families, provision, sign_in, api, child_pool
    ):
        """The pool may have applied the new password before failing: protect either way."""
        client, _ = sign_in(provision(families.a, families.a1), remember=True)
        child_pool.provider.fail_next = "network"
        response = api(families.a).post(
            child_url(families.a1, "sign-in/password/"),
            {"password": "Brand-New-Pass9"},
            content_type="application/json",
        )
        assert response.status_code == 503
        assert client.get(child_url(families.a1)).status_code == 401
        assert ChildDevice.objects.get(child=families.a1).revoked_at is not None

    def test_username_change_keeps_identity(self, families, provision, sign_in, api, child_pool):
        credential = provision(families.a, families.a1)
        response = api(families.a).patch(
            sign_in_url(families.a1), {"username": "zinnia77"}, content_type="application/json"
        )
        assert response.status_code == 200
        updated = ChildCredential.objects.get(pk=credential.pk)
        assert (updated.subject, updated.login_name) == (credential.subject, "zinnia77")
        assert child_pool.provider.users[credential.provider_username].login_name == "zinnia77"
        sign_in(updated)

    def test_withdrawing_consent_ends_sessions_at_once(self, families, provision, sign_in, api):
        client, _ = sign_in(provision(families.a, families.a1), remember=True)
        assert api(families.a).delete(consent_url(families.a1)).status_code == 200
        assert client.get(child_url(families.a1)).status_code == 401
        assert client.post(RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1").status_code == 403
        consent = ParentConsent.objects.get(child=families.a1)
        assert consent.withdrawn_at is not None and consent.policy_version == CONSENT_VERSION

    def test_a_new_consent_text_needs_new_consent(
        self, families, provision, settings, child_client
    ):
        credential = provision(families.a, families.a1)
        settings.LAI_CHILD_SIGN_IN_CONSENT_VERSION = "test-consent-v2"
        assert post_sign_in(child_client(), credential.login_name).status_code == 403

    def test_removing_sign_in_keeps_the_profile_and_frees_the_username(
        self, families, provision, sign_in, api, child_pool, child_client
    ):
        credential = provision(families.a, families.a1, username="zinnia01")
        response = api(families.a).delete(sign_in_url(families.a1))
        assert response.status_code == 200
        assert response.json()["signIn"] is None
        assert ChildProfile.objects.filter(pk=families.a1.pk).exists()
        tombstone = ChildCredential.objects.get(pk=credential.pk)
        assert tombstone.status == "REVOKED" and tombstone.login_name == ""
        assert credential.provider_username not in child_pool.provider.users
        assert post_sign_in(child_client(), "zinnia01").status_code == 403
        provision(families.a, families.a2, username="zinnia01")  # the name is free again

    def test_removal_finishes_later_when_the_pool_is_unreachable(
        self, families, provision, api, child_pool
    ):
        credential = provision(families.a, families.a1)
        child_pool.provider.fail_next = "network"
        response = api(families.a).delete(sign_in_url(families.a1))
        assert response.json()["providerSynced"] is False
        assert ChildCredential.objects.get(pk=credential.pk).provider_cleanup_pending
        response = api(families.a).delete(sign_in_url(families.a1))
        assert response.status_code == 200
        assert not ChildCredential.objects.get(pk=credential.pk).provider_cleanup_pending

    def test_deleting_the_child_deletes_the_pool_user_first(
        self, families, provision, api, child_pool
    ):
        credential = provision(families.a, families.a1)
        assert api(families.a).delete(child_url(families.a1)).status_code == 204
        assert credential.provider_username not in child_pool.provider.users
        assert not ChildCredential.objects.filter(pk=credential.pk).exists()
        assert not ChildPoolDeletion.objects.exists()

    def test_an_unreachable_pool_never_blocks_deleting_the_child(
        self, families, provision, api, child_pool, child_client
    ):
        """Right to delete (G9; LAI-09 review of #506): the child is deleted now, the pool user is
        queued with no link to the child, Django already refuses it, and a retry deletes it."""
        credential = provision(families.a, families.a1)
        child_pool.provider.fail_next = "network"
        assert api(families.a).delete(child_url(families.a1)).status_code == 204
        assert not ChildProfile.objects.filter(pk=families.a1.pk).exists()
        assert not ChildCredential.objects.filter(pk=credential.pk).exists()
        queued = ChildPoolDeletion.objects.get()
        assert queued.provider_username == credential.provider_username
        assert credential.provider_username in child_pool.provider.users
        assert post_sign_in(child_client(), credential.login_name).status_code == 403

        assert child_auth.retry_provider_cleanup() == (1, 0)
        assert credential.provider_username not in child_pool.provider.users
        assert not ChildPoolDeletion.objects.exists()

    def test_deleting_the_parent_account_removes_every_child_sign_in(
        self, families, provision, sign_in, api, child_pool, child_client
    ):
        first = provision(families.a, families.a1)
        second = provision(families.a, families.a2, username="zinnia02")
        other = provision(families.b, families.b1, username="otter01")
        client, _ = sign_in(first, remember=True)
        assert api(families.a).delete("/api/v1/me/").status_code == 204
        for gone in (first, second):
            assert gone.provider_username not in child_pool.provider.users
            assert not ChildCredential.objects.filter(pk=gone.pk).exists()
        assert client.get(child_url(families.a1)).status_code == 401
        assert post_sign_in(child_client(), first.login_name).status_code == 403
        # The other family's child still signs in.
        assert other.provider_username in child_pool.provider.users
        assert post_sign_in(child_client(), other.login_name).status_code == 201

    def test_overview_never_contains_secrets(self, families, provision, sign_in, api):
        credential = provision(families.a, families.a1)
        sign_in(credential, remember=True)
        body = api(families.a).get(sign_in_url(families.a1)).json()
        assert set(body["signIn"]) == {
            "status",
            "username",
            "createdAt",
            "passwordSetAt",
            "rememberDeviceAllowed",
            "activeSessions",
            "rememberedDevices",
        }
        text = str(body)
        assert credential.subject not in text and credential.provider_username not in text


# --- "remember me" is the parent's choice (OD-8) -------------------------------------------------


class TestRememberMeControl:
    def url(self, child):
        return child_url(child, "sign-in/remember-me/")

    @staticmethod
    def stale(api, token_for, parent):
        old = int(time.time()) - 3600
        return api(token=token_for(parent.cognito_sub, auth_time=old, iat=old + 10))

    def test_allowing_needs_a_recent_sign_in(self, families, provision, api, token_for):
        provision(families.a, families.a1)
        response = self.stale(api, token_for, families.a).put(
            self.url(families.a1), {"allowed": True}, content_type="application/json"
        )
        assert response.status_code == 403
        assert not ChildCredential.objects.get(child=families.a1).remember_device_allowed
        fresh = api(families.a).put(
            self.url(families.a1), {"allowed": True}, content_type="application/json"
        )
        assert fresh.status_code == 200
        assert fresh.json()["signIn"]["rememberDeviceAllowed"] is True

    def test_turning_it_off_is_immediate_and_forgets_devices(
        self, families, provision, sign_in, api, token_for
    ):
        credential = provision(families.a, families.a1)
        client, body = sign_in(credential, remember=True)
        assert body["remembered"] is True
        response = self.stale(api, token_for, families.a).put(
            self.url(families.a1), {"allowed": False}, content_type="application/json"
        )
        assert response.status_code == 200  # protective: no recent sign-in needed
        assert response.json()["signIn"]["rememberedDevices"] == 0
        assert client.get(child_url(families.a1)).status_code == 401
        assert client.post(RESTORE, HTTP_X_LAI_CHILD_SIGN_IN="1").status_code == 403
        actions = list(
            ChildAccountEvent.objects.filter(child=families.a1).values_list("action", flat=True)
        )
        assert "REMEMBER_DISALLOWED" in actions

    def test_another_family_cannot_change_it(self, families, provision, api):
        provision(families.a, families.a1)
        response = api(families.b).put(
            self.url(families.a1), {"allowed": True}, content_type="application/json"
        )
        assert response.status_code == 404
        assert not ChildCredential.objects.get(child=families.a1).remember_device_allowed


# --- housekeeping: pool cleanup retries and purging (R5) -----------------------------------------


class TestMaintenance:
    def test_pending_pool_deletions_are_retried(self, families, provision, api, child_pool):
        from io import StringIO

        from django.core.management import call_command

        credential = provision(families.a, families.a1)
        child_pool.provider.fail_next = "network"
        api(families.a).delete(sign_in_url(families.a1))
        assert ChildCredential.objects.get(pk=credential.pk).provider_cleanup_pending
        child_pool.provider.fail_next = "network"
        with pytest.raises(SystemExit):  # still pending: a non-zero exit so the scheduler alerts
            call_command("child_sign_in_maintenance", stdout=StringIO())
        out = StringIO()
        call_command("child_sign_in_maintenance", stdout=out)
        assert "1 finished, 0 still pending" in out.getvalue()
        assert not ChildCredential.objects.get(pk=credential.pk).provider_cleanup_pending
        assert credential.provider_username not in child_pool.provider.users
        assert str(families.a1.pk) not in out.getvalue()

    def test_ended_sessions_and_old_limits_are_purged(self, families, provision, sign_in):
        from apps.users.models import AuthRateLimit

        client, _ = sign_in(provision(families.a, families.a1))
        later = timezone.now() + timedelta(days=3)
        result = child_auth.purge_expired(now=later)
        assert result["sessions"] == 1
        assert not ChildPlaySession.objects.exists()
        assert not AuthRateLimit.objects.exists()


class TestRollbackNeverBlocksDeletion:
    """LAI-09 review of #506, item 1: switching child sign-in off (a rollback) must never stop a
    family deleting a child or the account (right to delete, G9)."""

    def test_deleting_a_child_after_the_provider_is_switched_off(
        self, families, provision, api, child_pool, settings
    ):
        credential = provision(families.a, families.a1)
        settings.LAI_CHILD_IDENTITY_PROVIDER = "disabled"  # rollback; no child pool configured
        settings.COGNITO_CHILD_USER_POOL_ID = ""
        assert api(families.a).delete(child_url(families.a1)).status_code == 204
        assert not ChildProfile.objects.filter(pk=families.a1.pk).exists()
        assert ChildPoolDeletion.objects.get().provider_username == credential.provider_username

        # Turned back on later: the retry deletes the pool user and the queue row.
        settings.LAI_CHILD_IDENTITY_PROVIDER = "fake"
        assert child_auth.retry_provider_cleanup() == (1, 0)
        assert credential.provider_username not in child_pool.provider.users
        assert not ChildPoolDeletion.objects.exists()

    def test_while_off_the_retry_keeps_the_queue(
        self, families, provision, api, child_pool, settings
    ):
        provision(families.a, families.a1)
        settings.LAI_CHILD_IDENTITY_PROVIDER = "disabled"
        settings.COGNITO_CHILD_USER_POOL_ID = ""
        api(families.a).delete(child_url(families.a1))
        assert child_auth.retry_provider_cleanup() == (0, 1)
        assert ChildPoolDeletion.objects.count() == 1

    def test_cleanup_still_reaches_a_configured_pool_when_sign_in_is_off(self, settings):
        from apps.users import child_identity

        settings.LAI_CHILD_IDENTITY_PROVIDER = "disabled"
        settings.COGNITO_REGION = "us-test-1"
        settings.COGNITO_CHILD_USER_POOL_ID = "us-test-1_CHILDPOOL1"
        provider = child_identity.get_child_identity_cleanup_provider()
        assert isinstance(provider, child_identity.CognitoChildIdentityProvider)
        # Sign-in itself stays off.
        assert isinstance(
            child_identity.get_child_identity_provider(),
            child_identity.DisabledChildIdentityProvider,
        )
        settings.COGNITO_CHILD_USER_POOL_ID = ""
        assert isinstance(
            child_identity.get_child_identity_cleanup_provider(),
            child_identity.DisabledChildIdentityProvider,
        )


class TestSessionReadHasItsOwnBudget:
    """LAI-09 review of #506, item 2: GET session/ runs on every page load, so it must not spend
    (or be stopped by) the sign-in budget."""

    def test_reading_the_session_works_while_sign_in_is_throttled(
        self, families, provision, sign_in, monkeypatch
    ):
        from apps.users import child_auth_views

        client, _body = sign_in(provision(families.a, families.a1))
        monkeypatch.setattr(child_auth_views.ChildSignInThrottle, "allow_request", lambda *a: False)
        assert client.get(SESSION).status_code == 200
        assert post_sign_in(client, "zinnia01").status_code == 429

    def test_reading_the_session_has_its_own_limit(self, families, provision, sign_in, monkeypatch):
        from apps.users import child_auth_views

        client, _body = sign_in(provision(families.a, families.a1))
        monkeypatch.setattr(
            child_auth_views.ChildSessionReadThrottle, "allow_request", lambda *a: False
        )
        assert client.get(SESSION).status_code == 429


class TestReviewMutantGaps:
    """LAI-09 review of #506: two mutants survived (lockout key normalization; CSRF on
    session/end/). These tests kill them."""

    def test_the_lockout_counts_every_spelling_of_a_name_together(
        self, families, provision, child_client, settings
    ):
        settings.LAI_CHILD_SIGN_IN_MAX_FAILURES = 3
        provision(families.a, families.a1, username="zinnia01")
        client = child_client()
        for spelling in ("Zinnia01", " zinnia01 ", "ZINNIA01"):
            assert post_sign_in(client, spelling, "wrong-password-1").status_code == 403
        assert post_sign_in(client, "zinnia01", "wrong-password-1").status_code == 429
        # Paused for every spelling, the right password included.
        assert post_sign_in(child_client(), "ZiNnIa01").status_code == 429

    def test_signing_out_needs_the_csrf_header(self, families, provision, sign_in):
        client, body = sign_in(provision(families.a, families.a1))
        assert client.post(END).status_code == 403
        assert client.get(SESSION).status_code == 200  # still signed in
        assert client.post(END, HTTP_X_LAI_CHILD_CSRF=body["csrfToken"]).status_code == 204
        assert client.get(SESSION).status_code == 401


class TestApprovedConsentText:
    """Owner decision 2026-12-20 (gate G9): the wording is approved verbatim."""

    TITLE = "Enable Independent Child Sign-In"
    PARAGRAPHS = [
        "By enabling independent sign-in, I confirm that I am the parent or legal guardian of "
        "this child and authorize them to access Learning Adventure Island using their own "
        "username and password.",
        "I understand that Learning Adventure Island collects and uses information as described "
        "in its Privacy Policy to provide educational activities, maintain learning progress, "
        "manage account security, and personalize the learning experience.",
        "I retain control over my child's account and can manage their credentials, review "
        "active sessions, remotely sign out devices, disable independent sign-in, and withdraw "
        "my consent.",
    ]
    CHECKBOX = "I have reviewed the Privacy Policy and authorize independent sign-in for my child."

    def test_the_server_shows_the_approved_words_verbatim(self, families, api, child_pool):
        consent = api(families.a).get(consent_url(families.a1)).json()["consent"]
        assert consent["text"] == {
            "title": self.TITLE,
            "paragraphs": self.PARAGRAPHS,
            "checkboxLabel": self.CHECKBOX,
        }
        assert consent["given"] is False and consent["version"] == CONSENT_VERSION
        assert consent["privacyPolicyUrl"] == settings_privacy_url()

    def test_the_approved_version_is_the_only_one_production_may_use(self):
        from apps.users.child_consent_text import APPROVED_VERSION, CONSENT_TEXTS
        from config.settings import base

        assert APPROVED_VERSION == "2026-12-20" and list(CONSENT_TEXTS) == [APPROVED_VERSION]
        assert base.LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS == (APPROVED_VERSION,)
        assert "local-development" not in base.LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS

    @pytest.mark.parametrize("body", [None, {}, {"version": CONSENT_VERSION}])
    def test_an_unticked_box_gives_no_consent(self, families, api, child_pool, body):
        response = api(families.a).post(
            consent_url(families.a1), body, content_type="application/json"
        )
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "consent_acknowledgement_required"
        assert not ParentConsent.objects.filter(child=families.a1).exists()

    @pytest.mark.parametrize("ticked", [False, "true", 1, "yes", None])
    def test_only_a_real_true_counts(self, families, api, child_pool, ticked):
        response = api(families.a).post(
            consent_url(families.a1),
            {"acknowledged": ticked, "version": CONSENT_VERSION},
            content_type="application/json",
        )
        assert response.status_code == 400
        assert not ParentConsent.objects.filter(child=families.a1).exists()

    def test_the_record_names_parent_child_version_and_time(self, families, api, child_pool):
        before = timezone.now()
        response = api(families.a).post(
            consent_url(families.a1), CONSENT_BODY, content_type="application/json"
        )
        assert response.status_code == 201
        consent = ParentConsent.objects.get(child=families.a1)
        assert consent.parent_id == families.a.pk and consent.child_id == families.a1.pk
        assert consent.policy_version == CONSENT_VERSION
        assert consent.purpose == "CHILD_INDEPENDENT_SIGN_IN"
        assert before <= consent.granted_at <= timezone.now() and consent.withdrawn_at is None

    def test_a_text_that_changed_while_the_page_was_open_is_refused(
        self, families, api, child_pool
    ):
        response = api(families.a).post(
            consent_url(families.a1),
            {"acknowledged": True, "version": "an-older-text"},
            content_type="application/json",
        )
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "consent_version_changed"
        assert not ParentConsent.objects.filter(child=families.a1).exists()

    def test_a_new_version_asks_again_and_keeps_the_old_record(
        self, families, provision, api, settings, sign_in
    ):
        provision(families.a, families.a1)
        settings.LAI_CHILD_SIGN_IN_CONSENT_VERSION = "test-consent-v2"
        consent = api(families.a).get(consent_url(families.a1)).json()["consent"]
        assert consent["given"] is False and consent["renewalRequired"] is True
        response = api(families.a).post(
            consent_url(families.a1),
            {"acknowledged": True, "version": "test-consent-v2"},
            content_type="application/json",
        )
        assert response.status_code == 201
        versions = ParentConsent.objects.filter(child=families.a1).order_by("granted_at")
        assert [(c.policy_version, c.withdrawn_at is None) for c in versions] == [
            (CONSENT_VERSION, False),
            ("test-consent-v2", True),
        ]

    def test_withdrawal_ends_every_session_and_device(self, families, provision, sign_in, api):
        credential = provision(families.a, families.a1)
        clients = [sign_in(credential, remember=True)[0] for _ in range(3)]
        assert api(families.a).delete(consent_url(families.a1)).status_code == 200
        assert all(c.get(child_url(families.a1)).status_code == 401 for c in clients)
        assert not ChildPlaySession.objects.filter(
            child=families.a1, revoked_at__isnull=True
        ).exists()
        assert not ChildDevice.objects.filter(child=families.a1, revoked_at__isnull=True).exists()
        assert api(families.a).get(consent_url(families.a1)).json()["consent"]["given"] is False

    def test_every_active_session_is_listed_and_revocable_beyond_twenty(
        self, families, provision, api
    ):
        provision(families.a, families.a1)
        credential = ChildCredential.objects.get(child=families.a1)
        now = timezone.now()
        ended = [child_auth._new_session(credential, now, None, "Old")[1] for _ in range(25)]
        ChildPlaySession.objects.filter(pk__in=[s.pk for s in ended]).update(
            revoked_at=now, created_at=now - timedelta(days=1)
        )
        active = [
            child_auth._new_session(credential, now, None, f"Device {n}")[1] for n in range(24)
        ]
        ChildPlaySession.objects.filter(pk__in=[s.pk for s in active[:12]]).update(
            created_at=now - timedelta(hours=5)
        )
        body = api(families.a).get(child_url(families.a1, "sign-in/sessions/")).json()
        listed_active = {r["id"] for r in body["sessions"] if r["status"] == "ACTIVE"}
        assert listed_active == {str(s.pk) for s in active}
        assert len([r for r in body["sessions"] if r["status"] != "ACTIVE"]) == 20
        oldest = min(active, key=lambda s: s.created_at)
        response = api(families.a).delete(child_url(families.a1, f"sign-in/sessions/{oldest.pk}/"))
        assert response.status_code == 204
        oldest.refresh_from_db()
        assert oldest.revoked_at is not None

    def test_disabling_and_withdrawing_keep_the_childs_progress(
        self, families, provision, sign_in, api
    ):
        from apps.progression.models import WorldState

        credential = provision(families.a, families.a1)
        sign_in(credential)
        WorldState.objects.create(
            child=families.a1,
            discovered_objects=["shell"],
            last_checkpoint_id="cove-1",
            updated_at=timezone.now(),
        )
        assert api(families.a).delete(consent_url(families.a1)).status_code == 200
        assert api(families.a).delete(sign_in_url(families.a1)).status_code == 200
        state = WorldState.objects.get(child=families.a1)
        assert state.discovered_objects == ["shell"] and state.last_checkpoint_id == "cove-1"
        assert ChildProfile.objects.filter(pk=families.a1.pk).exists()

    def test_another_family_cannot_consent_or_withdraw(self, families, api, child_pool):
        outsider = api(families.b)
        post = outsider.post(
            consent_url(families.a1), CONSENT_BODY, content_type="application/json"
        )
        assert post.status_code == 404
        assert outsider.delete(consent_url(families.a1)).status_code == 404
        assert not ParentConsent.objects.filter(child=families.a1).exists()


def settings_privacy_url():
    from django.conf import settings

    return settings.LAI_PRIVACY_POLICY_URL
