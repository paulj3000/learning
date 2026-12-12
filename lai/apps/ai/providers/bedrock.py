"""Amazon Bedrock through the Converse API (LAI-0702, LAI-0704).

Design choices, each forced by how Bedrock behaves (docs/AI_SERVICE.md section 4):

* **Structured output as text, never tool use.** Bedrock Guardrails do not evaluate tool-call
  arguments on Converse (`toolUse.input` is not assessed), so a turn returned through a tool
  would skip the output Guardrail. Structured outputs (`outputConfig.textFormat` with a JSON
  schema) return a text block, which the Guardrail does evaluate. With structured output off,
  the prompt asks for JSON and the parser accepts it the same way.
* **Untrusted text in `guardContent`.** Client-supplied fields are wrapped so the Guardrail's
  input checks, prompt-attack detection included, assess exactly them. Once any `guardContent`
  block is present, other message text is not assessed by most policies; that text is
  server-authored. The system prompt is not wrapped: it is ours, and the prompt-attack filter
  would flag its own instructions.
* **Trace off.** A Guardrail trace carries the matched values (PII included) and the
  pre-masking model text. Nothing here needs it: any `guardrail_intervened` stop is treated as
  a block, so the PII policy must be configured to BLOCK, not ANONYMIZE
  (infra/lib/aiGuardrailStack.ts).
* **Fail closed.** No region, model id, or Guardrail id and version: `ProviderConfigurationError`
  before any call. There is no unguarded mode.
* **Outbound privacy review** (`privacy.py`): the Django factories pass `review=privacy.review`
  (`providers.bedrock_client_for`, Question Studio's `studio_client`, the live check), so every
  request to Bedrock from Django is reviewed. That includes the paths with no router in front:
  `get_model_client()`, Question Studio, and a client installed with `override_model_client`. The
  router reviews too; the check is a few regular-expression scans. A refused request raises
  `PrivacyReviewError` (REQUEST_REJECTED) before any network call. The hook is an argument, not an
  import, because this module is vendored into the Lambda worker, which has no Django
  (`lambda/build.py`).
* **First-call latency.** Bedrock compiles a structured-output grammar the first time it sees a
  schema, which can exceed the normal timeout once. `first_call_timeout_seconds` (off by
  default) gives only the first request per schema per client a longer read timeout and a single
  attempt, so the wait is bounded and happens once; the normal timeout never grows. The factory
  keeps one client per configuration, so "first" really is once per process, not once per turn.
* **Turn time budget.** When the request carries a turn deadline (`deadline.py`), the SDK
  attempts are lowered until the worst case of every attempt (connect plus read timeout, plus the
  SDK's largest retry back-off) fits in what is left, and no call is made when one attempt does not
  fit (`TurnBudgetExceeded`). A first call whose longer timeout does not fit is made as a normal
  call instead. One SDK client per attempt count is kept, so this builds at most two more.
* **Credentials** come from the default boto3 chain (the EC2 instance role in AWS). None are
  read from settings.

Error messages from AWS are never propagated, logged or shown: they are mapped to a closed
`FailureCategory` and the original exception is dropped (`from None`).
"""

import json
import threading
import time
from collections.abc import Callable

from .base import (
    InvalidModelResponse,
    ModelRequest,
    ModelResponse,
    ProviderConfigurationError,
    ProviderError,
    ProviderTimeout,
    TurnBudgetExceeded,
    remaining,
)

# Moved to the provider-neutral module (LAI-AI-16); re-exported for existing callers.
from .structured import parse_json_text

# botocore's `standard` retry mode, as configured in `_build_runtime`: the connect timeout is the
# read timeout capped at 5 s, and the back-off before retry n (1-based) is at most
# min(2 ** (n - 1), 20) seconds, plus up to 5 s more when the service sends `x-amz-retry-after`
# (botocore.retries.standard.ExponentialBackoff, botocore 1.43).
_CONNECT_TIMEOUT_CAP = 5
_MAX_BACKOFF = 20
_RETRY_AFTER_EXTRA = 5


def connect_timeout(read_timeout: float) -> float:
    return min(read_timeout, _CONNECT_TIMEOUT_CAP)


def worst_case_seconds(read_timeout: float, attempts: int) -> float:
    """The longest one Converse call can take with these SDK settings."""
    per_attempt = connect_timeout(read_timeout) + read_timeout
    backoff = sum(min(2 ** (n - 1), _MAX_BACKOFF) + _RETRY_AFTER_EXTRA for n in range(1, attempts))
    return attempts * per_attempt + backoff


_CLIENT_ERROR_CATEGORIES = {
    "ThrottlingException": "THROTTLED",
    "ServiceQuotaExceededException": "THROTTLED",
    "TooManyRequestsException": "THROTTLED",
    "AccessDeniedException": "ACCESS_DENIED",
    "UnrecognizedClientException": "ACCESS_DENIED",
    "ExpiredTokenException": "ACCESS_DENIED",
    "ResourceNotFoundException": "CONFIGURATION",
    "ValidationException": "REQUEST_REJECTED",
    "ModelErrorException": "UNAVAILABLE",
    "ModelNotReadyException": "UNAVAILABLE",
    "ServiceUnavailableException": "UNAVAILABLE",
    "InternalServerException": "UNAVAILABLE",
    "ModelTimeoutException": "TIMEOUT",
}


class BedrockModelClient:
    provider = "bedrock"

    def __init__(
        self,
        *,
        region: str,
        model_id: str,
        guardrail_id: str,
        guardrail_version: str,
        timeout_seconds: float,
        structured_output: bool = True,
        max_attempts: int = 2,
        first_call_timeout_seconds: float | None = None,
        client=None,
        cold_client=None,
        review: Callable[[ModelRequest], None] | None = None,
    ):
        missing = [
            name
            for name, value in (
                ("region", region),
                ("model_id", model_id),
                ("guardrail_id", guardrail_id),
                ("guardrail_version", guardrail_version),
            )
            if not value
        ]
        if missing:
            raise ProviderConfigurationError
        self.region = region
        self.model_id = model_id
        self.guardrail_id = guardrail_id
        self.guardrail_version = guardrail_version
        self.timeout_seconds = timeout_seconds
        self.structured_output = structured_output
        self.max_attempts = max_attempts
        self.review = review
        longer = first_call_timeout_seconds and first_call_timeout_seconds > timeout_seconds
        self.first_call_timeout_seconds = first_call_timeout_seconds if longer else None
        self._client = client
        self._cold_client = cold_client
        # A client passed in (tests) serves every attempt count; otherwise fewer attempts than
        # configured get their own SDK client, built on first use.
        self._injected = client is not None
        self._fewer_attempts: dict[int, object] = {}
        self._warmed: set[str] = set()
        self._lock = threading.Lock()

    def _build_runtime(self, read_timeout: float, attempts: int):
        import boto3
        from botocore.config import Config

        return boto3.client(
            "bedrock-runtime",
            region_name=self.region,
            config=Config(
                connect_timeout=connect_timeout(read_timeout),
                read_timeout=read_timeout,
                # Bounded retries (LAI_AI_MAX_ATTEMPTS, at most 3): a child is waiting, and
                # a retry storm against a throttled model would only cost more.
                retries={"max_attempts": attempts, "mode": "standard"},
            ),
        )

    def _runtime(self, cold: bool = False, attempts: int | None = None):
        with self._lock:
            if not cold and attempts is not None and attempts < self.max_attempts:
                if self._injected:
                    return self._client
                runtime = self._fewer_attempts.get(attempts)
                if runtime is None:
                    runtime = self._fewer_attempts[attempts] = self._build_runtime(
                        self.timeout_seconds, attempts
                    )
                return runtime
            if cold:
                if self._cold_client is None and self._client is None:
                    # One attempt: the long wait is for compilation, not for retrying.
                    self._cold_client = self._build_runtime(self.first_call_timeout_seconds, 1)
                return self._cold_client or self._client
            if self._client is None:
                self._client = self._build_runtime(self.timeout_seconds, self.max_attempts)
            return self._client

    @property
    def minimum_call_seconds(self) -> float:
        """The worst case of a single normal attempt: the least time a call needs to be tried."""
        return worst_case_seconds(self.timeout_seconds, 1)

    def plan(self, request: ModelRequest, cold: bool) -> tuple[bool, int]:
        """(cold, attempts) for this request within its turn deadline. Raises
        TurnBudgetExceeded, before any call, when not even one attempt fits."""
        left = remaining(request.deadline)
        if left is None:
            return cold, (1 if cold else self.max_attempts)
        if cold and worst_case_seconds(self.first_call_timeout_seconds, 1) <= left:
            return True, 1
        attempts = self.max_attempts
        while attempts and worst_case_seconds(self.timeout_seconds, attempts) > left:
            attempts -= 1
        if not attempts:
            raise TurnBudgetExceeded
        return False, attempts

    def is_warm(self, schema_name: str) -> bool:
        return schema_name in self._warmed

    def converse_arguments(self, request: ModelRequest) -> dict:
        """The exact Converse keyword arguments. Public so tests can inspect them offline."""
        content = []
        for part in request.content:
            if part.assessed:
                content.append({"guardContent": {"text": {"text": part.text}}})
            else:
                content.append({"text": part.text})
        arguments = {
            "modelId": self.model_id,
            "system": [{"text": request.system_prompt}],
            "messages": [{"role": "user", "content": content}],
            "inferenceConfig": {
                "maxTokens": request.max_output_tokens,
                "temperature": request.temperature,
            },
            "guardrailConfig": {
                "guardrailIdentifier": self.guardrail_id,
                "guardrailVersion": self.guardrail_version,
                "trace": "disabled",
            },
        }
        if self.structured_output:
            arguments["outputConfig"] = {
                "textFormat": {
                    "type": "json_schema",
                    "structure": {
                        "jsonSchema": {
                            "schema": json.dumps(request.output_schema, separators=(",", ":")),
                            "name": request.schema_name,
                            "description": "One structured turn for the island companion.",
                        }
                    },
                }
            }
        return arguments

    def invoke(self, request: ModelRequest) -> ModelResponse:
        from botocore.exceptions import (
            BotoCoreError,
            ClientError,
            ConnectTimeoutError,
            NoCredentialsError,
            ReadTimeoutError,
        )

        if self.review is not None:
            self.review(request)  # before anything else: a refusal makes no call
        started = time.monotonic()
        cold = (
            self.structured_output
            and self.first_call_timeout_seconds is not None
            and request.schema_name not in self._warmed
        )
        cold, attempts = self.plan(request, cold)
        try:
            response = self._runtime(cold, attempts).converse(**self.converse_arguments(request))
        except (ReadTimeoutError, ConnectTimeoutError):
            raise ProviderTimeout from None
        except NoCredentialsError:
            raise ProviderConfigurationError from None
        except ClientError as error:
            code = error.response.get("Error", {}).get("Code", "")
            raise ProviderError(_CLIENT_ERROR_CATEGORIES.get(code, "UNKNOWN")) from None
        except BotoCoreError:
            raise ProviderError("UNAVAILABLE") from None

        # Any answer from the service means this schema's grammar is compiled.
        self._warmed.add(request.schema_name)
        elapsed = int((time.monotonic() - started) * 1000)
        usage = response.get("usage") or {}
        stop_reason = response.get("stopReason", "")
        base = {
            "model_id": self.model_id,
            "provider": self.provider,
            "stop_reason": stop_reason,
            "guardrail_applied": True,
            "input_tokens": usage.get("inputTokens"),
            "output_tokens": usage.get("outputTokens"),
            "latency_ms": (response.get("metrics") or {}).get("latencyMs", elapsed),
        }
        if stop_reason in ("guardrail_intervened", "content_filtered"):
            # The output field holds the Guardrail's (or the model provider's) blocked message;
            # discard it. A filtered reply is treated exactly like an intervention.
            return ModelResponse(output=None, guardrail_intervened=True, **base)
        if stop_reason == "max_tokens":
            raise ProviderError("TRUNCATED")
        if stop_reason == "tool_use":
            # No tools are offered; a tool call is a malformed reply, and its arguments would
            # not have been assessed by the Guardrail.
            raise InvalidModelResponse
        blocks = (((response.get("output") or {}).get("message") or {}).get("content")) or []
        text = "".join(block.get("text", "") for block in blocks if isinstance(block, dict))
        if not text.strip():
            raise InvalidModelResponse
        output = parse_json_text(text)
        if not isinstance(output, dict):
            raise InvalidModelResponse  # every contract is one JSON object
        return ModelResponse(output=output, **base)
