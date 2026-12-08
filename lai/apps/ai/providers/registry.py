"""Which model providers exist, and which the owner has approved (LAI-AI-16).

Every provider the AI service could call is described by a `ProviderSpec`. Building a client for a
provider is refused (`ProviderConfigurationError`, so the turn fails closed to authored content)
unless the spec is in this registry and:

* it is a local mock (`external=False`: no network, no data leaves the process), or
* it is external, `approved=True`, carries a recorded `privacy_review`, and is `guarded` (an input
  and output Guardrail runs on every call; there is no unguarded mode for any provider).

Bedrock is the only approved external provider and stays the default. Adding another provider is
an owner decision (data processing terms, child-data review, cost): write its adapter behind
`ModelClient`, add a spec here with `approved=False`, and change it only with that approval. The
settings layer independently restricts `LAI_AI_PROVIDER` to `fake`, `bedrock` and `disabled`
(`config/settings/base.py`, `production.py`), so an entry here alone can never switch it on.
"""

from collections.abc import Callable
from contextlib import contextmanager
from dataclasses import dataclass

from .base import ModelClient, ProviderConfigurationError
from .structured import StructuredOutputMode

# The owner-approved default (docs/AI_SERVICE.md section 4).
DEFAULT_PROVIDER = "bedrock"


@dataclass(frozen=True, slots=True)
class ProviderSpec:
    name: str
    external: bool
    approved: bool
    guarded: bool
    structured_output: StructuredOutputMode
    # Where the privacy review that approved this provider is recorded. Required for external.
    privacy_review: str = ""
    # Builds a client for one model id; receives the model id and returns a ModelClient.
    # Raises ProviderConfigurationError when its own settings are incomplete.
    factory: Callable[[str], ModelClient] | None = None

    @property
    def enabled(self) -> bool:
        if not self.external:
            return True
        return self.approved and self.guarded and bool(self.privacy_review)


def _bedrock_factory(model_id: str) -> ModelClient:
    from . import bedrock_client_for

    return bedrock_client_for(model_id)


def _fake_factory(model_id: str) -> ModelClient:
    from .fake import FakeModelClient

    return FakeModelClient()


_BUILTIN = (
    ProviderSpec(
        name="bedrock",
        external=True,
        approved=True,
        guarded=True,
        structured_output=StructuredOutputMode.NATIVE,
        privacy_review="docs/AI_AND_CHILD_SAFETY.md; docs/AI_SERVICE.md sections 4 and 6",
        factory=_bedrock_factory,
    ),
    ProviderSpec(
        name="fake",
        external=False,
        approved=True,
        guarded=False,
        structured_output=StructuredOutputMode.NATIVE,
        factory=_fake_factory,
    ),
)

_registry: dict[str, ProviderSpec] = {spec.name: spec for spec in _BUILTIN}


def get_spec(name: str) -> ProviderSpec:
    """The spec for an enabled provider; ProviderConfigurationError for unknown or unapproved."""
    spec = _registry.get(name)
    if spec is None or not spec.enabled or spec.factory is None:
        raise ProviderConfigurationError
    return spec


def build_client(name: str, model_id: str) -> ModelClient:
    return get_spec(name).factory(model_id)


def registered() -> tuple[ProviderSpec, ...]:
    return tuple(_registry.values())


@contextmanager
def register_provider(spec: ProviderSpec):
    """Add (or shadow) a provider for the duration of a block. For tests and mock adapters only:
    production providers are listed in `_BUILTIN`, under review."""
    previous = _registry.get(spec.name)
    _registry[spec.name] = spec
    try:
        yield spec
    finally:
        if previous is None:
            _registry.pop(spec.name, None)
        else:
            _registry[spec.name] = previous
