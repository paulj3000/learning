"""The outbound privacy review on paths without a router (LAI-09 audit item: child isolation).

`get_model_client()`, Question Studio's own Bedrock client and a client installed with
`override_model_client` (the live check) have no router in front of them, so before this change
nothing reviewed their requests. Every Bedrock client Django builds now runs the review itself
(`review=privacy.review`). A stubbed runtime stands in for boto3; nothing reaches AWS.
"""

import json

import pytest

from apps.ai.management.commands.ai_live_check import Command as LiveCheck
from apps.ai.providers import get_model_client, privacy, reset_model_client_cache
from apps.ai.providers.base import ContentPart
from apps.ai.providers.privacy import PrivacyReviewError
from apps.ai.tests.test_provider_routing import BEDROCK_SETTINGS, TURN
from apps.ai.tests.test_providers import Runtime, bedrock, converse_response, request
from apps.jobs.core.tasks import call_chunk
from apps.question_studio import generation, prompts
from apps.question_studio.tests.conftest import params

LEAKS = [
    ContentPart('{"nickname": "Zinnia-A1"}', untrusted=True),
    ContentPart('{"parentEmail": "x"}', untrusted=True),
    ContentPart("Write to grown-up@example.com for help.", untrusted=True),
]


@pytest.fixture(autouse=True)
def _fresh_bedrock_cache():
    reset_model_client_cache()
    yield
    reset_model_client_cache()


def ok():
    return converse_response(json.dumps(TURN))


def leaking(part):
    return request(content=(ContentPart("trusted"), part))


@pytest.mark.parametrize("part", LEAKS)
def test_the_bedrock_adapter_refuses_a_leaking_request_before_any_call(part):
    runtime = Runtime(ok())
    with pytest.raises(PrivacyReviewError) as raised:
        bedrock(runtime, review=privacy.review).invoke(leaking(part))
    assert raised.value.category == "REQUEST_REJECTED"
    assert runtime.calls == []


def test_a_clean_request_still_reaches_bedrock():
    runtime = Runtime(ok())
    assert bedrock(runtime, review=privacy.review).invoke(request()).output == TURN
    assert len(runtime.calls) == 1


def test_without_a_review_hook_the_adapter_is_unchanged():
    """The Lambda worker builds its own client from the vendored module, without Django."""
    runtime = Runtime(ok())
    assert bedrock(runtime).invoke(leaking(LEAKS[0])).output == TURN
    assert len(runtime.calls) == 1


def test_every_bedrock_client_django_builds_carries_the_review(settings):
    for name, value in BEDROCK_SETTINGS.items():
        setattr(settings, name, value)
    assert get_model_client().review is privacy.review
    assert LiveCheck._client(10).review is privacy.review
    settings.LAI_AI_GUARDRAIL_ID = "gr-1"
    assert generation.studio_client().review is privacy.review


@pytest.mark.parametrize("part", LEAKS)
def test_the_unrouted_default_client_is_reviewed(settings, part):
    for name, value in BEDROCK_SETTINGS.items():
        setattr(settings, name, value)
    client = get_model_client()
    client._client = runtime = Runtime(ok())  # the shared client's boto3 runtime, stubbed
    with pytest.raises(PrivacyReviewError):
        client.invoke(leaking(part))
    assert runtime.calls == []
    assert client.invoke(request()).output == TURN


@pytest.fixture
def studio_bedrock(settings):
    settings.LAI_AI_PROVIDER = "bedrock"
    settings.LAI_AI_BEDROCK_REGION = "us-west-1"
    settings.LAI_AI_GUARDRAIL_ID = "gr-1"
    settings.LAI_AI_GUARDRAIL_VERSION = "1"
    client = generation.studio_client()
    client._client = Runtime(converse_response(json.dumps({"questions": []})))
    return client


@pytest.mark.parametrize("part", LEAKS)
def test_a_studio_chunk_that_would_leak_fails_once_and_is_not_retried(
    studio_bedrock, settings, part
):
    settings.LAI_STUDIO_MAX_ATTEMPTS = 3
    chunk = call_chunk(lambda: studio_bedrock.invoke(leaking(part)), 3)
    assert chunk["failure"] == "REQUEST_REJECTED"
    assert chunk["attempts"] == 1 and chunk["items"] == []
    assert studio_bedrock._client.calls == []


@pytest.mark.parametrize(
    "overrides",
    [
        {},
        {"subject": "READING", "topic": "phonics", "skill_code": ""},
        {"notes": "Use pirate ships and treasure maps.", "difficulty": "HARD"},
    ],
)
def test_studio_requests_pass_the_review_and_reach_bedrock(studio_bedrock, overrides):
    p = params(**overrides)
    if p.problems():
        pytest.skip("not a valid parameter set for this taxonomy")
    chunk_request = generation.chunk_request(p, 5, "", "")
    response = studio_bedrock.invoke(chunk_request)
    assert response.output == {"questions": []}
    assert len(studio_bedrock._client.calls) == 1
    assert chunk_request.system_prompt == prompts.SYSTEM_PROMPT
