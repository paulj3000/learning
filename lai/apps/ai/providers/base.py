"""The provider-independent model client contract (LAI-0701).

Services build a `ModelRequest` and get back a `ModelResponse` or a `ProviderError`. Nothing above
this layer knows about boto3, and nothing below it knows about companions, tutors or children:
a request carries no child id, no nickname and no history, only the fixed system prompt, the
typed context, and the output schema.

`ModelResponse.output` is the parsed JSON object, still untrusted; the contract validators decide
whether it may reach a child. When the provider's Guardrail intervened, `output` is always None:
the blocked text is never handed upward, so it cannot be shown or logged by accident.
"""

import time
from dataclasses import dataclass, field
from typing import Protocol


@dataclass(frozen=True, slots=True)
class ContentPart:
    """One block of the user message. `untrusted` text came from a client and is wrapped for
    the Guardrail's input checks (Bedrock `guardContent`); server-authored text is not.

    `guarded` marks server-authored text that is wrapped anyway. Bedrock assesses the whole
    message when no block is wrapped, and the Guardrail's prompt-attack filter then flags our
    own instructions ("Reply with exactly one JSON object...") and blocks the turn. A turn
    with nothing from a client therefore carries one short guarded marker. Never put
    instructions in a wrapped block."""

    text: str
    untrusted: bool = False
    guarded: bool = False

    @property
    def assessed(self) -> bool:
        """Sent as Bedrock `guardContent`, so the Guardrail's input checks assess it."""
        return self.untrusted or self.guarded


@dataclass(frozen=True, slots=True)
class ModelRequest:
    route: str
    system_prompt: str
    content: tuple[ContentPart, ...]
    output_schema: dict
    schema_name: str
    max_output_tokens: int
    temperature: float
    # Server-side context the fake provider may use to produce a deterministic reply. Never
    # sent to a real model.
    fake_hints: dict = field(default_factory=dict, compare=False)
    # The turn's deadline on the `time.monotonic()` clock (`deadline.py`), or None for callers
    # with no turn budget. Never sent to a model and never part of a cache key.
    deadline: float | None = field(default=None, compare=False)


@dataclass(frozen=True, slots=True)
class ModelResponse:
    output: object | None
    model_id: str
    provider: str
    stop_reason: str
    guardrail_applied: bool
    guardrail_intervened: bool = False
    input_tokens: int | None = None
    output_tokens: int | None = None
    latency_ms: int | None = None


# Failure categories where trying the same request again can succeed. Everything else (access,
# configuration, a rejected or truncated request, a reply that is not our schema) will fail the
# same way, so a retry would only add latency and cost. Used by the Studio's chunk retry; the
# live turn path never retries beyond the SDK's bounded attempts (a child is waiting).
RETRYABLE_CATEGORIES = frozenset({"THROTTLED", "UNAVAILABLE", "TIMEOUT"})


class ProviderError(Exception):
    """A model call failed. `category` is a `FailureCategory` value; the message is never shown
    to a child and never logged (ADR-025 logs exception types only)."""

    category = "UNKNOWN"

    def __init__(self, category: str | None = None):
        super().__init__(category or self.category)
        if category:
            self.category = category

    @property
    def retryable(self) -> bool:
        return self.category in RETRYABLE_CATEGORIES


class ProviderTimeout(ProviderError):
    category = "TIMEOUT"


class TurnBudgetExceeded(ProviderTimeout):
    """The turn's time budget (`deadline.py`) is spent, so no call was made: nothing reached the
    provider, nothing is charged and the provider's circuit breaker is not told (the provider did
    not fail). The audit row says TIMEOUT. Defined here, not in `deadline.py`, because this module
    and `bedrock.py` are vendored into the Lambda worker, which has no Django."""


def remaining(deadline: float | None, now: float | None = None) -> float | None:
    """Seconds left before a `time.monotonic()` deadline (never negative), or None without one."""
    if deadline is None:
        return None
    return max(0.0, deadline - (time.monotonic() if now is None else now))


class ProviderConfigurationError(ProviderError):
    """The provider cannot run safely as configured (missing region, model or Guardrail).
    Raised instead of calling the model, so a misconfiguration fails closed."""

    category = "CONFIGURATION"


class InvalidModelResponse(ProviderError):
    category = "INVALID_RESPONSE"


class ModelClient(Protocol):
    provider: str
    model_id: str
    guardrail_id: str
    guardrail_version: str

    def invoke(self, request: ModelRequest) -> ModelResponse: ...
