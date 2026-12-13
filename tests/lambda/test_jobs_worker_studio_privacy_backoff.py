"""The jobs worker's Question Studio gaps (LAI-09): the outbound privacy review and the back-off.

Before this change the worker built its Bedrock client without `review=privacy.review`, so a
Studio chunk sent from Lambda skipped the review every Django client runs, and a throttled chunk
was retried at once. No network and no AWS: a refused request never reaches the SDK, and the
other tests use the fake model and a recorded `sleep`.
"""

import json
import uuid
import zipfile
from pathlib import Path
from types import SimpleNamespace

import pytest
from jobs_worker_fakes import MODEL, environ

ROOT = Path(__file__).resolve().parents[2]
ROOT_SOURCE = "lai/apps/ai/providers/privacy.py"


def studio_payload(text="Write 2 questions.", max_attempts=2):
    return {
        "batch_id": str(uuid.uuid4()),
        "chunk_index": 0,
        "want": 2,
        "offset": 0,
        "requested_before": 0,
        "max_attempts": max_attempts,
        "model_id": MODEL,
        "request": {
            "route": "studio",
            "system_prompt": "You write practice questions.",
            "content": [
                {"text": text, "untrusted": False, "guarded": False},
                {"text": "No staff notes were supplied.", "untrusted": False, "guarded": True},
            ],
            "output_schema": {"type": "object"},
            "schema_name": "question_batch",
            "max_output_tokens": 2500,
            "temperature": 0.7,
        },
    }


def work(worker, payload):
    return json.dumps(
        worker.envelope.build_work(str(uuid.uuid4()), "studio.generate_chunk", payload)
    )


def response(worker, items):
    return SimpleNamespace(
        output={"questions": items},
        input_tokens=11,
        output_tokens=22,
        guardrail_intervened=False,
        model_id=MODEL,
    )


# --- privacy review ----------------------------------------------------------------------------


def test_the_privacy_review_is_packaged_unchanged(build_module, tmp_path):
    zip_path = build_module.build(tmp_path)
    with zipfile.ZipFile(zip_path) as archive:
        vendored = archive.read("jobs_worker/vendor/ai_providers/privacy.py")
    assert vendored == (ROOT / ROOT_SOURCE).read_bytes()


def test_the_default_bedrock_client_runs_the_privacy_review(worker, fakes):
    import importlib

    privacy = importlib.import_module("jobs_worker.vendor.ai_providers.privacy")
    rt = worker.aws.Runtime(worker.aws.Settings(environ("ai")), clients={"ssm": fakes.ssm})
    assert rt.bedrock_client(rt.ai_config()).review is privacy.review


@pytest.fixture
def real_client_runtime(worker, fakes):
    """The worker's own Bedrock client (no factory). A request it would send fails the test:
    the SDK client is a stub that records the call."""
    sdk_calls = []

    class NoSdk:
        def converse(self, **arguments):
            sdk_calls.append(arguments)
            raise AssertionError("the request reached the SDK")

    rt = worker.aws.Runtime(
        worker.aws.Settings(environ("ai")),
        clients={"s3": fakes.s3, "sqs": fakes.sqs, "ssm": fakes.ssm},
        sleep=fakes.slept.append,
    )
    client = rt.bedrock_client(rt.ai_config())
    client._client = NoSdk()  # noqa: SLF001
    client._injected = True  # noqa: SLF001
    return rt, sdk_calls


@pytest.mark.parametrize(
    "text",
    [
        "Questions for the family of parent@example.com.",
        "Call 555-123-4567 for the answers.",
        "Deliver the treasure to 42 Harbor Road.",
        '{"childId": "c-1", "topic": "counting"}',
        '{"parentEmail": "x", "topic": "shapes"}',
    ],
)
def test_a_request_with_identifiers_or_contact_details_is_refused_before_any_call(
    worker, fakes, context, real_client_runtime, text
):
    rt, sdk_calls = real_client_runtime
    assert worker.handler.process(work(worker, studio_payload(text, 3)), context, rt) == (
        "succeeded"
    )
    result = fakes.sqs.sent[-1]["Body"]["result"]
    assert (result["failure"], result["attempts"], result["items"]) == (
        "REQUEST_REJECTED",
        1,
        [],
    )
    assert sdk_calls == [] and fakes.slept == []
    # The refused text is never echoed back to Django.
    assert text not in json.dumps(fakes.sqs.sent)


def test_a_clean_request_still_reaches_the_sdk(worker, context, real_client_runtime):
    rt, sdk_calls = real_client_runtime
    with pytest.raises(AssertionError, match="reached the SDK"):
        rt.bedrock_client(rt.ai_config()).invoke(
            worker.base.ModelRequest(
                route="studio",
                system_prompt="s",
                content=(worker.base.ContentPart("Count the shells.", guarded=True),),
                output_schema={},
                schema_name="question_batch",
                max_output_tokens=10,
                temperature=0.1,
            )
        )
    assert len(sdk_calls) == 1


# --- back-off ----------------------------------------------------------------------------------


@pytest.mark.parametrize("failure", ["THROTTLED", "UNAVAILABLE"])
def test_a_transient_failure_waits_before_the_next_attempt(
    worker, fakes, make_runtime, context, failure
):
    fakes.model.responses = [
        worker.base.ProviderError(failure),
        response(worker, [{"stem": "a"}, {"stem": "b"}]),
    ]
    worker.handler.process(work(worker, studio_payload()), context, make_runtime("ai"))
    result = fakes.sqs.sent[-1]["Body"]["result"]
    assert (result["attempts"], result["failure"]) == (2, "")
    assert len(fakes.slept) == 1 and 0.5 <= fakes.slept[0] <= 1.0


def test_a_timeout_waits_too(worker, fakes, make_runtime, context):
    fakes.model.responses = [worker.base.ProviderTimeout(), response(worker, [{"stem": "a"}])]
    worker.handler.process(work(worker, studio_payload()), context, make_runtime("ai"))
    assert fakes.sqs.sent[-1]["Body"]["result"]["attempts"] == 2
    assert len(fakes.slept) == 1


def test_waits_grow_between_attempts(worker, fakes, make_runtime, context):
    fakes.model.responses = [
        worker.base.ProviderError("THROTTLED"),
        worker.base.ProviderError("THROTTLED"),
        response(worker, [{"stem": "a"}]),
    ]
    worker.handler.process(
        work(worker, studio_payload(max_attempts=3)), context, make_runtime("ai")
    )
    assert fakes.sqs.sent[-1]["Body"]["result"]["attempts"] == 3
    first, second = fakes.slept
    assert 0.5 <= first <= 1.0 and 1.0 <= second <= 2.0


def test_an_invalid_reply_is_retried_without_a_wait(worker, fakes, make_runtime, context):
    bad = SimpleNamespace(
        output={"no": "questions"},
        input_tokens=1,
        output_tokens=1,
        guardrail_intervened=False,
        model_id=MODEL,
    )
    fakes.model.responses = [bad, response(worker, [{"stem": "a"}])]
    worker.handler.process(work(worker, studio_payload()), context, make_runtime("ai"))
    assert fakes.sqs.sent[-1]["Body"]["result"]["attempts"] == 2
    assert fakes.slept == []
