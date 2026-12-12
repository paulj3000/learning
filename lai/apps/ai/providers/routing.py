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
    ModelClient,
    ModelRequest,
    ModelResponse,
    ProviderConfigurationError,
    ProviderError,
)
from .fake import FAKE_MODEL_ID
from .registry import ProviderSpec, get_spec
from .structured import StructuredOutputMode, check_shape

logger = logging.getLogger(__name__)

MAX_TARGETS = 2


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


class RoutedModelClient:
    """A `ModelClient` over one route's targets. Built per turn; `served_by` is the target whose
    client produced the last response (or raised the last error), for the audit row."""

    def __init__(self, targets: tuple[RouteTarget, ...]):
        if not targets:
            raise ProviderConfigurationError
        self.targets = targets
        self.served_by = targets[0]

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

    def invoke(self, request: ModelRequest) -> ModelResponse:
        first_failure: tuple[RouteTarget, ProviderError] | None = None
        for index, target in enumerate(self.targets):
            self.served_by = target
            if target.spec.external:
                privacy.review(request)  # same request for every target: never retried
            try:
                response = target.client.invoke(request)
            except turn_deadline.TurnBudgetExceeded:
                if first_failure is None:
                    raise
                # The deadline passed between the check and the fallback call: the first
                # target's failure (a real call, charged and seen by its breaker) stands.
                self.served_by, error = first_failure
                raise error from None
            except ProviderError as error:
                first_failure = (target, error)
                if (
                    error.retryable
                    and index + 1 < len(self.targets)
                    and _fits(self.targets[index + 1], request)
                ):
                    logger.warning(
                        "ai.provider.fallback route=%s from=%s to=%s category=%s",
                        request.route,
                        target.spec.name,
                        self.targets[index + 1].spec.name,
                        error.category,
                    )
                    continue
                raise
            if (
                target.spec.structured_output is StructuredOutputMode.PROMPT
                and response.output is not None
            ):
                check_shape(response.output, request.output_schema)
            return response
        raise ProviderConfigurationError  # unreachable: the loop returns or raises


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
