"""The AI engine's eight `logger.exception` calls write no child data (LAI-09, release check).

`auditing.py` "ai.audit write failed", `pipeline.py` "ai.cost settings out of range", "ai.usage
store unavailable" and "ai.provider unexpected failure", and `usage.py` "ai.usage store
unavailable", "ai.usage budget misconfigured", "ai.usage release failed" and "ai.usage charge
failed" attach the exception to the record. ADR-025's `PrivacyFormatter` (`apps/core/privacy.py`)
renders it as the exception types and `file:line in function` only: no message, no source line, no
local variable, for the whole cause chain. A database error's message, which can quote row
values (PostgreSQL's DETAIL), therefore never reaches the log.

Each test makes one of those calls fail with an exception whose message, and whose cause's
message, carries the child's id and nickname, a parent id and a line of child free text, then
reads what the project's real console handler wrote (the same technique as
`apps/core/tests/test_privacy_logging.py`).
"""

import io
import json
import logging
import sys
from datetime import UTC, datetime
from unittest import mock

import pytest
from django.core.exceptions import ImproperlyConfigured
from django.db import DatabaseError

from apps.ai.services import usage
from apps.core.privacy import PrivacyFormatter

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

FREE_TEXT = "my secret story about Grandma at 12 Elm Street"

HINT = {
    "intent": "HINT",
    "templateId": "repair-the-moonlight-bridge",
    "stepSummary": "counting missing bridge planks",
    "authoredBaseText": "Count the gaps in the bridge.",
    "learningObjectiveCode": "counting-sets",
    "hintLevel": 2,
    "sessionId": "amplify-session-1",
    "stepId": "count-planks",
}
GOOD = {
    "spokenText": "Let's count the gaps together!",
    "emotion": "encouraging",
    "intent": "HINT",
    "choices": None,
    "safetyDisposition": "ALLOW",
}


@pytest.fixture
def console_output():
    handlers = [
        h for h in logging.getLogger().handlers if isinstance(h.formatter, PrivacyFormatter)
    ]
    assert handlers, "the project's console handler is not configured"
    originals = [(h, h.stream) for h in handlers]
    buffers = []
    for handler in handlers:
        handler.stream = io.StringIO()
        buffers.append(handler.stream)
    yield lambda: "".join(b.getvalue() for b in buffers)
    for handler, stream in originals:
        handler.stream = stream


def private_values(families):
    child = families.a1
    return [str(child.pk), child.nickname, str(families.a.pk), FREE_TEXT, "Secret-Interest"]


def leaking(kind, families):
    """`kind` raised from a cause; both messages quote private values, as a database error's
    DETAIL would."""
    values = private_values(families)
    detail = (
        f"DETAIL: Key (child_id, note)=({values[0]}, {values[1]} {values[3]}) parent {values[2]}"
    )
    try:
        raise ValueError(detail)
    except ValueError as cause:
        error = kind(detail)
        error.__cause__ = cause
        return error


def assert_clean(text, families, *expected):
    leaked = [value for value in private_values(families) if value in text]
    assert leaked == [], f"private values leaked: {leaked}"
    for piece in expected:
        assert piece in text, piece


def companion_turn(api, families):
    child = families.a1
    return api(families.a).post(
        f"/api/v1/children/{child.pk}/ai/companion-turns/",
        json.dumps(HINT),
        content_type="application/json",
    )


# --- pipeline.py and auditing.py, through the companion endpoint --------------------------------


def test_audit_write_failure(families, api, fake_model, console_output):
    fake_model(GOOD)
    with mock.patch(
        "apps.ai.models.AIInteractionAudit.save", side_effect=leaking(DatabaseError, families)
    ):
        assert companion_turn(api, families).status_code == 200
    assert_clean(console_output(), families, "ai.audit write failed", "DatabaseError")


def test_cost_settings_out_of_range(families, api, fake_model, console_output):
    fake_model(GOOD)
    with mock.patch(
        "apps.ai.cost_settings.check_all", side_effect=leaking(ImproperlyConfigured, families)
    ):
        assert companion_turn(api, families).json()["source"] == "FALLBACK"
    assert_clean(
        console_output(), families, "ai.cost settings out of range", "ImproperlyConfigured"
    )


def test_usage_store_unavailable_in_the_pipeline(families, api, fake_model, console_output):
    fake_model(GOOD)
    with mock.patch.object(usage, "switch_denial", side_effect=leaking(DatabaseError, families)):
        companion_turn(api, families)
    assert_clean(console_output(), families, "ai.usage store unavailable", "DatabaseError")


def test_unexpected_provider_failure(families, api, fake_model, console_output):
    fake_model(leaking(RuntimeError, families))
    assert companion_turn(api, families).json()["source"] == "FALLBACK"
    assert_clean(console_output(), families, "ai.provider unexpected failure", "RuntimeError")


# --- usage.py, called directly ------------------------------------------------------------------


def test_admission_store_unavailable(families, console_output):
    with mock.patch.object(usage, "_count", side_effect=leaking(DatabaseError, families)):
        admission = usage.admit(families.a1, session_id=FREE_TEXT, route_name="")
    assert admission.denial == "RATE_LIMIT_UNAVAILABLE"
    assert_clean(console_output(), families, "ai.usage store unavailable", "DatabaseError")


def test_budget_misconfigured(families, console_output):
    with mock.patch.object(usage, "_count", side_effect=leaking(ImproperlyConfigured, families)):
        admission = usage.admit(families.a1, session_id=FREE_TEXT, route_name="")
    assert admission.denial == "CONFIGURATION"
    assert_clean(
        console_output(), families, "ai.usage budget misconfigured", "ImproperlyConfigured"
    )


def test_release_failure(families, console_output):
    admission = usage.Admission(
        True, inflight_subject=str(families.a1.pk), inflight_window=datetime.now(UTC)
    )
    with mock.patch.object(usage, "_bump", side_effect=leaking(DatabaseError, families)):
        usage.release(families.a1, admission)
    assert_clean(console_output(), families, "ai.usage release failed", "DatabaseError")


def test_charge_failure(families, console_output):
    with mock.patch.object(usage, "_bump", side_effect=leaking(DatabaseError, families)):
        usage.charge(families.a1, session_id=FREE_TEXT, tokens=42)
    assert_clean(console_output(), families, "ai.usage charge failed", "DatabaseError")


# --- what keeps it that way ---------------------------------------------------------------------


def test_the_formatter_keeps_type_and_location_but_never_the_message(families):
    try:
        raise leaking(DatabaseError, families)
    except DatabaseError:
        record = logging.LogRecord(
            "lai.ai", logging.ERROR, __file__, 1, "ai.audit write failed", None, sys.exc_info()
        )
    text = PrivacyFormatter("%(message)s").format(record)
    assert_clean(text, families, "ai.audit write failed", "DatabaseError", "ValueError")
    assert "test_failure_logs_privacy.py" in text  # the location survives for diagnosis


def test_these_tests_would_catch_a_leak(families, api, fake_model, console_output, settings):
    """Control: with the local-only raw-traceback opt-in, the same failure does leak, so the
    checks above can fail. Test and production settings force the opt-in off."""
    settings.LOG_RAW_EXCEPTIONS = True
    fake_model(leaking(RuntimeError, families))
    companion_turn(api, families)
    out = console_output()
    assert "ai.provider unexpected failure" in out
    assert any(value in out for value in private_values(families))
