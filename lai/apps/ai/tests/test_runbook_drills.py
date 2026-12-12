"""Runbook step 10 drills rehearsed against the Bedrock adapter with a stubbed runtime (AI-FU-1).

`docs/AI_BEDROCK_ACCEPTANCE.md` step 10 asks the owner to prove, on live Bedrock, that a
rate-limited turn and a kill-switched turn make no Bedrock call. These tests run the same two
drills through the companion endpoint with the real `BedrockModelClient` and a stub in place of
the boto3 runtime, so "no Bedrock call" is counted at the `converse` boundary rather than on the
fake provider. Nothing here reaches AWS; this is rehearsal evidence, not the live drill.
"""

import json
from datetime import UTC, datetime

import pytest

from apps.ai.models import AIInteractionAudit, AIServiceControl
from apps.ai.providers import override_model_client
from apps.ai.services import usage
from apps.ai.tests.test_providers import TURN, Runtime, bedrock, converse_response

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

BODY = {"intent": "HINT", "templateId": "bridge", "stepSummary": "counting planks"}


@pytest.fixture
def runtime():
    """Install a BedrockModelClient whose boto3 runtime is a call-counting stub."""
    stub = Runtime(response=converse_response(json.dumps(TURN)))
    with override_model_client(bedrock(stub)):
        yield stub


def turn(api, parent, child):
    response = api(parent).post(
        f"/api/v1/children/{child.pk}/ai/companion-turns/",
        json.dumps(BODY),
        content_type="application/json",
    )
    assert response.status_code == 200
    return response.json()


def audit_rows():
    return list(
        AIInteractionAudit.objects.order_by("created_at").values_list(
            "validation_status", "failure_category"
        )
    )


def test_rate_limit_drill_second_turn_makes_no_bedrock_call(
    families, api, runtime, settings, frozen_limiter_clock
):
    # Both turns must share one per-minute window; on the wall clock they can straddle a minute.
    settings.LAI_AI_CHILD_TURNS_PER_MINUTE = 1
    first = turn(api, families.a, families.a1)
    second = turn(api, families.a, families.a1)
    assert (first["source"], second["source"]) == ("AI", "FALLBACK")
    assert len(runtime.calls) == 1
    assert second["turn"]["spokenText"].strip()  # authored line, gameplay continues
    statuses = sorted(status for status, _ in audit_rows())
    assert statuses == ["RATE_LIMITED", "VALID"]
    assert "RATE_LIMITED" not in json.dumps(second)


def test_turns_straddling_a_minute_boundary_land_in_separate_windows(
    families, api, runtime, settings, monkeypatch
):
    """Reproduces CI run 47966254433: the windows are fixed, so with the wall clock the drill's
    second turn is admitted when it lands in the next minute. Hence `frozen_limiter_clock`."""
    clock = [datetime(2026, 11, 1, 10, 30, 59, 900000, tzinfo=UTC)]

    class SteppingDatetime(datetime):
        @classmethod
        def now(cls, tz=None):
            return clock[0]

    monkeypatch.setattr(usage, "datetime", SteppingDatetime)
    settings.LAI_AI_CHILD_TURNS_PER_MINUTE = 1
    first = turn(api, families.a, families.a1)
    clock[0] = datetime(2026, 11, 1, 10, 31, 0, 100000, tzinfo=UTC)  # 0.2 s later
    second = turn(api, families.a, families.a1)
    assert (first["source"], second["source"]) == ("AI", "AI")
    assert len(runtime.calls) == 2


def test_kill_switch_drill_serves_authored_text_without_a_bedrock_call(families, api, runtime):
    AIServiceControl.objects.create(pk=1, model_calls_enabled=False, reason="drill")
    usage.clear_control_cache()
    body = turn(api, families.a, families.a1)
    assert body["source"] == "FALLBACK" and body["turn"]["spokenText"].strip()
    assert runtime.calls == []
    assert audit_rows() == [("RATE_LIMITED", "KILL_SWITCH")]


def test_restoring_the_kill_switch_reaches_bedrock_again(families, api, runtime):
    control = AIServiceControl.objects.create(pk=1, model_calls_enabled=False)
    usage.clear_control_cache()
    assert turn(api, families.a, families.a1)["source"] == "FALLBACK"
    control.model_calls_enabled = True
    control.save()
    usage.clear_control_cache()  # live: wait out CONTROL_CACHE_SECONDS instead
    assert turn(api, families.a, families.a1)["source"] == "AI"
    assert len(runtime.calls) == 1


def test_the_kill_switch_takes_effect_only_after_the_control_cache_window(families, api, runtime):
    assert turn(api, families.a, families.a1)["source"] == "AI"  # caches "enabled"
    AIServiceControl.objects.update_or_create(pk=1, defaults={"model_calls_enabled": False})
    assert turn(api, families.a, families.a1)["source"] == "AI"  # still inside the window
    usage.clear_control_cache()  # the window expires
    assert turn(api, families.a, families.a1)["source"] == "FALLBACK"
    assert len(runtime.calls) == 2
    assert usage.CONTROL_CACHE_SECONDS == 15
