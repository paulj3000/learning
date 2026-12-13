# AI Providers: provider-neutral contract, routing and fallback (LAI-AI-16)

Status: implemented on branch `feature/lai-09-ai-engine-core`, not merged, not deployed. No live
provider calls were made. **Amazon Bedrock remains the default and the only enabled external
provider.** Nothing in this change enables another provider; doing so needs separate owner
approval (section 6).

Dependency: LAI-AI-02 (shared AI Adventure Engine), already on this branch. Reuses the existing
`ModelClient` contract (LAI-0701), the Bedrock client (LAI-0702), the turn pipeline and its
authored fallbacks (LAI-0704), and the input screen's contact-detail pattern.

## 1. Layers (`lai/apps/ai/providers/`)

- `base.py`: the provider-neutral contract (`ModelRequest` in, `ModelResponse` or
  `ProviderError` out). Unchanged.
- `registry.py`: one `ProviderSpec` per provider (external or local, approved, guarded, privacy
  review, structured-output mode, adapter factory).
- `routing.py`: per-route target resolution (`resolve_targets`) and `RoutedModelClient` (privacy
  review, fallback, shape check).
- `privacy.py`: outbound privacy review of every request to an external provider.
- `structured.py`: `StructuredOutputMode` (NATIVE, PROMPT), JSON parsing (moved from
  `bedrock.py`, re-exported there) and `check_shape`.
- `mock.py`: `MockChatModelClient`, an offline adapter for a second, chat-style provider shape.
  Never registered by default.
- `bedrock.py`: behaviour unchanged (Converse with Guardrail, fail closed).
- `fake.py`: unchanged; the local and test default.

The turn pipeline (`services/pipeline.py`, shared by companion, tutor, NPC hint, castle and
adventure director routes) now calls `get_routed_client(route)`. Question Studio and
`ai_live_check` keep calling `get_model_client()` (default provider and model, no routing).
`override_model_client` still wins over both, so every existing test is unchanged.

## 2. Approval gates (fail closed)

A provider can serve a turn only when **all** of these hold; otherwise
`ProviderConfigurationError` and the child gets authored content (audit `CONFIGURATION`):

1. `LAI_AI_PROVIDER` is not `disabled` (always wins).
2. The provider is in the registry and `enabled`: a local mock, or external with `approved=True`,
   `guarded=True` (input and output Guardrail on every call) and a recorded `privacy_review`.
3. The provider is in `LAI_AI_ENABLED_PROVIDERS` (default: just `LAI_AI_PROVIDER`).
4. For an external provider, the model id is in `LAI_AI_APPROVED_MODEL_IDS` (default: just
   `LAI_AI_MODEL_ID`).
5. A route names at most two targets.

`config/settings/base.py` and `production.py` still restrict `LAI_AI_PROVIDER` to
`fake`/`bedrock`/`disabled` (production: `bedrock`/`disabled`). That is an independent gate this
ticket did not touch.

## 3. Model routing

Optional settings, declared in `config/settings/base.py` from the environment and empty by
default (LAI-AI-20; table in `docs/AI_SERVICE.md` section 5). In the environment
`LAI_AI_MODEL_ROUTES` is JSON and the two lists are comma-separated. Any value other than the
defaults needs owner approval.

```python
LAI_AI_MODEL_ROUTES = {
    "castle": ["bedrock:us.anthropic.claude-haiku-4-5-20251001-v1:0"],
    "*": ["bedrock:<model>", "<second-provider>:<model>"],  # first serves, second is fallback
}
LAI_AI_ENABLED_PROVIDERS = ["bedrock"]
LAI_AI_APPROVED_MODEL_IDS = ["us.anthropic.claude-haiku-4-5-20251001-v1:0"]
```

With none set, every route uses `LAI_AI_PROVIDER` + `LAI_AI_MODEL_ID`, the same shared Bedrock
client as before (one per configuration, so warm-up and connection reuse are unchanged).

## 4. Privacy review (`privacy.py`)

Runs in `RoutedModelClient.invoke` before each external call. Every Bedrock client Django builds
also runs it on each request (`review=privacy.review`: `providers.bedrock_client_for`, Question
Studio's `studio_client`, the live check). That covers the paths with no router in front:
`get_model_client()`, Question Studio, and a client installed with `override_model_client` (LAI-09
audit item; before, those requests went to Bedrock unreviewed). The Lambda Studio worker builds
its own client from the vendored adapter, without Django, and does not run the review yet; that
needs a coordinated worker release. Refuses (category
`REQUEST_REJECTED`, no call, no fallback, nothing logged but the category) a request whose system
prompt or content carries:

- an identifier key (`childId`, `nickname`, `email`, `firstName`, `familyId`, ... compared
  case- and separator-insensitively), or
- contact details (the input screen's e-mail, phone and street-address pattern).

`fake_hints` are never part of a wire request (tests assert this for the mock adapter; the Bedrock
adapter already builds Converse arguments without them). Local mocks are not reviewed: nothing
leaves the process. A test runs a real companion turn through the routed mock adapter and asserts
the payload carries neither the child's id nor nickname.

## 5. Structured output and fallback

- **Structured output.** Each spec declares `NATIVE` (provider enforces the schema: Bedrock
  `outputConfig.textFormat`) or `PROMPT` (prompt-instructed JSON parsed by
  `parse_structured_reply`). For PROMPT providers the router also runs `check_shape` (required
  fields present; closed schemas reject extra keys) before the reply reaches the route's contract
  validator and Django's output policy, which still run for every provider.
- **Provider fallback.** Only after a retryable failure (THROTTLED, UNAVAILABLE, TIMEOUT) of the
  first target, once. Never after a Guardrail intervention (a blocked turn is not shopped to a
  more permissive model), an invalid reply, a privacy refusal or a configuration error.
  Also never when the turn's time budget (`LAI_AI_TURN_BUDGET_SECONDS`, `providers/deadline.py`)
  no longer holds the fallback target's shortest call (`ai.provider.fallback_skipped
  reason=turn_budget`); the first target's error then stands.
- **Retry policy.** The live-turn and Question Studio retry rules are stated once, in
  `lai/apps/ai/providers/retry.py`. A live turn makes no application-level retry of the same
  target. The SDK's attempts are bounded by the turn budget, and the one fallback is subject to
  the rules above. The router skips a target whose circuit breaker is open and records each
  target it calls with that target's breaker, logging `ai.provider.target_skipped
  reason=circuit_open`.
- **Deterministic fallback.** When every target fails, the existing authored fallback content is
  served, exactly as before. The audit row names the provider, model and Guardrail that actually
  answered (or failed last).
- A fallback logs `ai.provider.fallback route=... from=... to=... category=...` (no content).

## 6. Adding a real second provider (owner decision, not done)

1. Owner approval: data processing terms (no training on inputs, retention, region), child-data
   privacy review, cost ceiling, and an input and output Guardrail equivalent to Bedrock's.
2. Write an adapter shaped like `mock.py`: map errors to closed categories with `from None`,
   discard blocked text, report interventions as `guardrail_intervened=True`, never send
   `fake_hints`.
3. Add its `ProviderSpec` to `registry._BUILTIN` with `approved=False`; flip it only with the
   approval reference in `privacy_review`.
4. Extend the settings allow-list and `Provider` audit choices (a migration) and the IAM or
   secret handling; add a live acceptance check like `ai_live_check`.

## 7. Tests (no network)

`lai/apps/ai/tests/test_provider_routing.py`: registry gates, unchanged defaults, routing rules,
fallback rules, privacy review, mock adapter wire payload, structured output, and four
end-to-end companion turns through the real pipeline (served by the routed mock; fallback audit;
all targets failing gives authored content; unsafe routing gives a `CONFIGURATION` audit).

## 8. Remaining work

- ~~Define the three routing settings in `config/settings/base.py`.~~ Done in LAI-AI-20
  (2026-12-07); defaults keep today's behaviour.
- Owner decision on any non-default model route or a second provider (section 6).
- Browser QA: not applicable to this change (no client or UI change; the turn contract and
  authored fallbacks are unchanged).
