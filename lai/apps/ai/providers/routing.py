"""Per-route model routing and provider fallback (LAI-AI-16).

With no routing settings, every route uses `LAI_AI_PROVIDER` with `LAI_AI_MODEL_ID`, exactly as
before. Three settings change that; `config/settings/base.py` declares them from the environment,
empty by default (LAI-AI-20). Any non-empty value is an owner decision:

* `LAI_AI_MODEL_ROUTES`: `{route: ["provider:model-id", ...]}` (JSON in the environment; the two
  lists below are comma-separated); key `"*"` is the default for routes not listed. The first
  entry serves the turn; the second (at most one) is the fallback.
* `LAI_AI_ENABLED_PROVIDERS`: providers a route may name. Defaults to `[LAI_AI_PROVIDER]`, so
  routes can pick another model but never another provider unless the deploy enables it.
* `LAI_AI_APPROVED_MODEL_IDS`: model ids an external provider may be routed to. Defaults to
  `[LAI_AI_MODEL_ID]` (each approved model has its own cost and quality review).

Every rule fails closed: an unknown, unapproved or not-enabled provider, an unapproved model, or
more than two targets raise `ProviderConfigurationError` and the turn gets authored content.

Fallback happens only on a retryable failure (THROTTLED, UNAVAILABLE, TIMEOUT) of the first
target. It never happens after a Guardrail intervention, an invalid reply, a privacy refusal or a
configuration error: shopping a blocked turn to another model would defeat the Guardrail, and the
others would fail the same way. `LAI_AI_PROVIDER=disabled` always wins.

Fallback also needs time: when the request carries a turn deadline (`deadline.py`) and the
fallback target's shortest possible call no longer fits in what is left, the first target's
error stands and the second target is not called.
"""

import logging
from dataclasses import dataclass

from django.conf import settings

from . import deadline as turn_deadline
from . import privacy
from .base import (
    InvalidModelResponse,
    ModelClient,
    ModelRequest,
    ModelResponse,
    ProviderConfigurationError,
    ProviderError,
)
from .fake import FAKE_MODEL_ID
from .registry import ProviderSpec, get_spec
from .retry import LIVE_TURN
from .structured import StructuredOutputMode, check_shape

logger = logging.getLogger(__name__)

MAX_TARGETS = LIVE_TURN.max_targets


@dataclass(frozen=True, slots=True)
class RouteTarget:
    spec: ProviderSpec
    model_id: str
    client: ModelClient


def _parse_entry(entry) -> tuple[str, str]:
    if isinstance(entry, dict):
        return str(entry.get("provider", "")).strip(), str(entry.get("model_id", "")).strip()
    provider, _, model_id = str(entry).partition(":")
    return provider.strip(), model_id.strip()


def configured_entries(route: str) -> list[tuple[str, str]]:
    routes = getattr(settings, "LAI_AI_MODEL_ROUTES", None) or {}
    entries = routes.get(route) or routes.get("*")
    if not entries:
        return [(settings.LAI_AI_PROVIDER, settings.LAI_AI_MODEL_ID)]
    return [_parse_entry(entry) for entry in entries]


def resolve_targets(route: str) -> tuple[RouteTarget, ...]:
    if settings.LAI_AI_PROVIDER == "disabled":
        return ()
    entries = configured_entries(route)
    if len(entries) > MAX_TARGETS:
        raise ProviderConfigurationError
    enabled = set(getattr(settings, "LAI_AI_ENABLED_PROVIDERS", None) or [settings.LAI_AI_PROVIDER])
    approved_models = set(
        getattr(settings, "LAI_AI_APPROVED_MODEL_IDS", None) or [settings.LAI_AI_MODEL_ID]
    )
    targets = []
    for provider, model_id in entries:
        if provider not in enabled:
            raise ProviderConfigurationError
        spec = get_spec(provider)  # unknown or unapproved: ProviderConfigurationError
        if spec.external and model_id not in approved_models:
            raise ProviderConfigurationError
        model_id = model_id or (FAKE_MODEL_ID if not spec.external else "")
        targets.append(RouteTarget(spec, model_id, spec.factory(model_id)))
    return tuple(targets)


class CircuitOpen(ProviderError):
    """Every target's circuit breaker is open, so nothing was called (nothing is charged)."""

    category = "CIRCUIT_OPEN"


class RoutedModelClient:
    """A `ModelClient` over one route's targets, following the live-turn retry policy
    (`retry.py`). Built per turn; `served_by` is the target whose client produced the last
    response (or raised the last error), for the audit row.

    `breaker`, when set (the pipeline sets it to `services.circuit`), is asked whether each
    target's breaker is open before that target is called, and told every called target's
    outcome. Without it nothing is skipped or recorded here, as before."""

    def __init__(self, targets: tuple[RouteTarget, ...], *, breaker=None):
        if not targets:
            raise ProviderConfigurationError
        self.targets = targets
        self.served_by = targets[0]
        self.breaker = breaker

    @property
    def provider(self) -> str:
        return self.served_by.client.provider

    @property
    def model_id(self) -> str:
        return self.served_by.client.model_id

    @property
    def guardrail_id(self) -> str:
        return self.served_by.client.guardrail_id

    @property
    def guardrail_version(self) -> str:
        return self.served_by.client.guardrail_version

    @property
    def fell_back(self) -> bool:
        return self.served_by is not self.targets[0]

    def _open(self, target: RouteTarget) -> bool:
        return self.breaker is not None and self.breaker.is_open(target.client)

    def _refused(self, target: RouteTarget) -> bool:
        """Whether the breaker refuses this call: open, or another turn is probing it."""
        return self.breaker is not None and not self.breaker.acquire(target.client)

    def _release(self, target: RouteTarget) -> None:
        if self.breaker is not None:
            self.breaker.release(target.client)

    def _record(self, target: RouteTarget, category: str | None) -> None:
        if self.breaker is not None:
            self.breaker.record(target.client, category)

    def all_open(self) -> bool:
        """Whether no target may be called now (always False without a breaker)."""
        return all(self._open(target) for target in self.targets)

    def invoke(self, request: ModelRequest) -> ModelResponse:
        first_failure: tuple[RouteTarget, ProviderError] | None = None
        for index, target in enumerate(self.targets):
            if index and (first_failure is None or not _fits(target, request)):
                break  # the first target answered or failed for good, or no time is left
            if self._refused(target):
                logger.warning(
                    "ai.provider.target_skipped route=%s provider=%s reason=circuit_open",
                    request.route,
                    target.spec.name,
                )
                if first_failure is None:
                    # Known to be failing: treated as a retryable failure without a call.
                    first_failure = (target, CircuitOpen())
                continue
            self.served_by = target
            if target.spec.external:
                try:
                    privacy.review(request)  # same request for every target: never retried
                except privacy.PrivacyReviewError:
                    self._release(target)  # nothing was sent
                    if first_failure is None or isinstance(first_failure[1], CircuitOpen):
                        raise
                    # The fallback may not be sent this request; the first target's real
                    # failure (a call, charged and seen by its breaker) is what the audit shows.
                    logger.warning(
                        "ai.provider.fallback_skipped route=%s to=%s reason=privacy_review",
                        request.route,
                        target.spec.name,
                    )
                    self.served_by, error = first_failure
                    raise error from None
            try:
                response = target.client.invoke(request)
            except turn_deadline.TurnBudgetExceeded:
                self._release(target)  # refused before any call
                if index == 0:
                    raise
                # The deadline passed between the check and the fallback call: the first
                # target's outcome stands (a real call, charged and seen by its breaker).
                self.served_by, error = first_failure
                raise error from None
            except InvalidModelResponse:
                self._record(target, None)  # the provider answered
                raise
            except ProviderError as error:
                self._record(target, error.category)
                if not LIVE_TURN.moves_on(error.category) or index + 1 == len(self.targets):
                    raise
                if not _fits(self.targets[index + 1], request):
                    raise
                logger.warning(
                    "ai.provider.fallback route=%s from=%s to=%s category=%s",
                    request.route,
                    target.spec.name,
                    self.targets[index + 1].spec.name,
                    error.category,
                )
                first_failure = (target, error)
                continue
            except Exception:
                self._record(target, "UNKNOWN")
                raise
            self._record(target, None)
            if (
                target.spec.structured_output is StructuredOutputMode.PROMPT
                and response.output is not None
            ):
                check_shape(response.output, request.output_schema)
            return response
        if first_failure is None:
            raise ProviderConfigurationError  # unreachable: a call returns or raises
        self.served_by, error = first_failure
        raise error


def _fits(target: RouteTarget, request: ModelRequest) -> bool:
    """Whether the turn still has time for one call to `target`. A client that does not say how
    long its shortest call can take (`minimum_call_seconds`) needs only some time left."""
    left = turn_deadline.remaining(request.deadline)
    if left is None:
        return True
    needed = getattr(target.client, "minimum_call_seconds", 0.0)
    if left > 0 and left >= needed:
        return True
    logger.warning(
        "ai.provider.fallback_skipped route=%s to=%s reason=turn_budget",
        request.route,
        target.spec.name,
    )
    return False
