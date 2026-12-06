"""Multiple AI provider support (LAI-AI-16): registry, routing, privacy review, structured output,
provider fallback and the offline mock adapter.

Nothing here reaches a network: Bedrock clients are only constructed (boto3 builds its runtime
lazily on the first call, which never happens here), and the second provider is the offline
`MockChatModelClient`.
"""

import json

import pytest
from django.test import override_settings

from apps.ai.contracts import COMPANION_OUTPUT_SCHEMA
from apps.ai.models import AIInteractionAudit
from apps.ai.prompts import PERSONAS
from apps.ai.providers import (
    get_model_client,
    get_routed_client,
    privacy,
    reset_model_client_cache,
)
from apps.ai.providers.base import (
    ContentPart,
    InvalidModelResponse,
    ModelRequest,
    ProviderConfigurationError,
    ProviderError,
    ProviderTimeout,
)
from apps.ai.providers.bedrock import BedrockModelClient
from apps.ai.providers.fake import GUARDRAIL_BLOCK, FakeModelClient
from apps.ai.providers.mock import (
    MOCK_MODEL_ID,
    MOCK_PROVIDER,
    UNTRUSTED_PREFIX,
    MockChatModelClient,
    wire_payload,
)
from apps.ai.providers.registry import (
    DEFAULT_PROVIDER,
    ProviderSpec,
    get_spec,
    register_provider,
    registered,
)
from apps.ai.providers.routing import RoutedModelClient, RouteTarget, resolve_targets
from apps.ai.providers.structured import (
    StructuredOutputMode,
    check_shape,
    parse_structured_reply,
)

HAIKU = "us.anthropic.claude-haiku-4-5-20251001-v1:0"
OTHER_BEDROCK_MODEL = "us.anthropic.claude-sonnet-4-5-20250929-v1:0"

BEDROCK_SETTINGS = {
    "LAI_AI_PROVIDER": "bedrock",
    "LAI_AI_BEDROCK_REGION": "us-west-1",
    "LAI_AI_MODEL_ID": HAIKU,
    "LAI_AI_GUARDRAIL_ID": "gr-test",
    "LAI_AI_GUARDRAIL_VERSION": "1",
}

TURN = {
    "spokenText": "Count each gap.",
    "emotion": "CALM",
    "intent": "HINT",
    "choices": None,
    "safetyDisposition": "ALLOW",
}


@pytest.fixture(autouse=True)
def _fresh_bedrock_cache():
    reset_model_client_cache()
    yield
    reset_model_client_cache()


def request(**overrides):
    values = {
        "route": "companion",
        "system_prompt": "SYSTEM",
        "content": (ContentPart("trusted"), ContentPart('{"stepSummary": "x"}', untrusted=True)),
        "output_schema": COMPANION_OUTPUT_SCHEMA,
        "schema_name": "companion_turn",
        "max_output_tokens": 300,
        "temperature": 0.4,
        "fake_hints": {"intent": "HINT", "secretHint": "never-on-the-wire"},
    }
    return ModelRequest(**{**values, **overrides})


def mock_spec(client=None, **overrides):
    client = client or MockChatModelClient()
    values = {
        "name": MOCK_PROVIDER,
        "external": True,
        "approved": True,
        "guarded": True,
        "structured_output": StructuredOutputMode.PROMPT,
        "privacy_review": "test-only review",
        "factory": lambda model_id: client,
    }
    return ProviderSpec(**{**values, **overrides})


def local_spec(name="fake"):
    return ProviderSpec(
        name=name,
        external=False,
        approved=True,
        guarded=False,
        structured_output=StructuredOutputMode.NATIVE,
        factory=lambda model_id: FakeModelClient(),
    )


# --- registry: Bedrock stays the default, nothing else is enabled ------------------------------


def test_bedrock_is_the_default_and_the_only_enabled_external_provider():
    assert DEFAULT_PROVIDER == "bedrock"
    external = [spec.name for spec in registered() if spec.external and spec.enabled]
    assert external == ["bedrock"]
    bedrock = get_spec("bedrock")
    assert bedrock.guarded and bedrock.privacy_review
    assert bedrock.structured_output is StructuredOutputMode.NATIVE


@pytest.mark.parametrize(
    "overrides",
    [
        {"approved": False},
        {"privacy_review": ""},
        {"guarded": False},
        {"factory": None},
    ],
    ids=["not-approved", "no-privacy-review", "unguarded", "no-adapter"],
)
def test_an_external_provider_is_refused_without_every_approval(overrides):
    with register_provider(mock_spec(**overrides)):
        with pytest.raises(ProviderConfigurationError):
            get_spec(MOCK_PROVIDER)
    with pytest.raises(ProviderConfigurationError):
        get_spec(MOCK_PROVIDER)  # unregistered again afterwards


def test_an_unknown_provider_is_refused():
    with pytest.raises(ProviderConfigurationError):
        get_spec("openai")


def test_registering_does_not_outlive_the_block_and_restores_a_shadowed_spec():
    original = get_spec("fake")
    with register_provider(local_spec()):
        assert get_spec("fake") is not original
    assert get_spec("fake") is original


# --- selection: unchanged defaults -------------------------------------------------------------


def test_default_selection_is_unchanged():
    assert isinstance(get_model_client(), FakeModelClient)  # test settings: fake
    with override_settings(LAI_AI_PROVIDER="disabled"):
        assert get_model_client() is None
        assert get_routed_client("companion") is None
    with override_settings(**BEDROCK_SETTINGS):
        client = get_model_client()
        assert isinstance(client, BedrockModelClient)
        assert client.model_id == HAIKU
        assert get_model_client() is client  # still one shared client per configuration


def test_a_routed_bedrock_client_uses_the_same_shared_client_and_default_model():
    with override_settings(**BEDROCK_SETTINGS):
        routed = get_routed_client("tutor")
        assert isinstance(routed, RoutedModelClient)
        assert routed.targets[0].client is get_model_client()
        assert (routed.provider, routed.model_id) == ("bedrock", HAIKU)
        assert routed.guardrail_id == "gr-test"


def test_bedrock_without_a_guardrail_still_fails_closed_when_routed():
    with override_settings(**{**BEDROCK_SETTINGS, "LAI_AI_GUARDRAIL_ID": ""}):
        with pytest.raises(ProviderConfigurationError):
            get_routed_client("companion")


# --- model routing -----------------------------------------------------------------------------


def test_a_route_can_use_another_approved_model_on_the_same_provider():
    routes = {"castle": [f"bedrock:{OTHER_BEDROCK_MODEL}"]}
    approved = [HAIKU, OTHER_BEDROCK_MODEL]
    with override_settings(
        **BEDROCK_SETTINGS, LAI_AI_MODEL_ROUTES=routes, LAI_AI_APPROVED_MODEL_IDS=approved
    ):
        assert resolve_targets("castle")[0].client.model_id == OTHER_BEDROCK_MODEL
        assert resolve_targets("companion")[0].client.model_id == HAIKU


def test_a_wildcard_route_is_the_default_for_unlisted_routes():
    routes = {"*": [{"provider": "bedrock", "model_id": OTHER_BEDROCK_MODEL}]}
    with override_settings(
        **BEDROCK_SETTINGS,
        LAI_AI_MODEL_ROUTES=routes,
        LAI_AI_APPROVED_MODEL_IDS=[OTHER_BEDROCK_MODEL],
    ):
        assert resolve_targets("npc")[0].model_id == OTHER_BEDROCK_MODEL


@pytest.mark.parametrize(
    "routes, extra",
    [
        ({"castle": [f"bedrock:{OTHER_BEDROCK_MODEL}"]}, {}),  # model not approved
        ({"castle": ["bedrock:"]}, {}),  # no model id
        ({"castle": [f"{MOCK_PROVIDER}:{MOCK_MODEL_ID}"]}, {}),  # provider not enabled
        ({"castle": [f"bedrock:{HAIKU}"] * 3}, {}),  # more than two targets
        ({"castle": [f"openai:{HAIKU}"]}, {"LAI_AI_ENABLED_PROVIDERS": ["bedrock", "openai"]}),
    ],
    ids=["unapproved-model", "no-model", "provider-not-enabled", "too-many", "unknown-provider"],
)
def test_unsafe_routing_fails_closed(routes, extra):
    with register_provider(mock_spec()):
        with override_settings(**BEDROCK_SETTINGS, LAI_AI_MODEL_ROUTES=routes, **extra):
            with pytest.raises(ProviderConfigurationError):
                resolve_targets("castle")


def test_an_approved_but_not_enabled_provider_cannot_be_routed_to():
    """Registry approval and the deploy's enabled-provider list are independent gates."""
    routes = {"companion": [f"{MOCK_PROVIDER}:{MOCK_MODEL_ID}"]}
    approved = [MOCK_MODEL_ID]
    with register_provider(mock_spec()):
        with override_settings(LAI_AI_MODEL_ROUTES=routes, LAI_AI_APPROVED_MODEL_IDS=approved):
            with pytest.raises(ProviderConfigurationError):
                resolve_targets("companion")


def test_disabled_wins_over_any_routing():
    routes = {"*": [f"bedrock:{HAIKU}"]}
    with override_settings(LAI_AI_PROVIDER="disabled", LAI_AI_MODEL_ROUTES=routes):
        assert resolve_targets("companion") == ()


# --- provider fallback -------------------------------------------------------------------------


def routed(primary, secondary, primary_spec=None, secondary_spec=None):
    return RoutedModelClient(
        (
            RouteTarget(primary_spec or local_spec("primary"), "m1", primary),
            RouteTarget(secondary_spec or local_spec("secondary"), "m2", secondary),
        )
    )


@pytest.mark.parametrize(
    "error", [ProviderError("THROTTLED"), ProviderError("UNAVAILABLE"), ProviderTimeout()]
)
def test_a_retryable_failure_falls_back_once_to_the_second_target(error):
    primary, secondary = FakeModelClient([error]), FakeModelClient([TURN])
    client = routed(primary, secondary)
    response = client.invoke(request())
    assert response.output == TURN
    assert client.fell_back and client.served_by.model_id == "m2"
    assert len(primary.requests) == len(secondary.requests) == 1


def test_when_both_targets_fail_the_last_error_reaches_the_pipeline():
    client = routed(
        FakeModelClient([ProviderTimeout()]), FakeModelClient([ProviderError("THROTTLED")])
    )
    with pytest.raises(ProviderError) as raised:
        client.invoke(request())
    assert raised.value.category == "THROTTLED"


@pytest.mark.parametrize(
    "outcome",
    [
        ProviderError("ACCESS_DENIED"),
        ProviderError("TRUNCATED"),
        InvalidModelResponse(),
        ProviderConfigurationError(),
    ],
)
def test_a_non_retryable_failure_never_falls_back(outcome):
    secondary = FakeModelClient([TURN])
    client = routed(FakeModelClient([outcome]), secondary)
    with pytest.raises(ProviderError):
        client.invoke(request())
    assert secondary.requests == []


def test_a_guardrail_block_is_final_and_never_shopped_to_another_model():
    secondary = FakeModelClient([TURN])
    client = routed(FakeModelClient([GUARDRAIL_BLOCK], guardrail_id="gr"), secondary)
    response = client.invoke(request())
    assert response.guardrail_intervened and response.output is None
    assert secondary.requests == []


# --- privacy review ----------------------------------------------------------------------------


@pytest.mark.parametrize(
    "text, finding",
    [
        ('{"childId": "8f1c"}', "identifier-key"),
        ('{"child_id": "8f1c"}', "identifier-key"),
        ('{"Nickname": "Sam"}', "identifier-key"),
        ('{"parentEmail": "x"}', "identifier-key"),
        ("write to sam@example.com", "contact-details"),
        ("call 555-123-4567", "contact-details"),
    ],
)
def test_privacy_review_finds_identifiers_and_contact_details(text, finding):
    leaking = request(content=(ContentPart("trusted"), ContentPart(text, untrusted=True)))
    assert privacy.findings(leaking) == [finding]
    with pytest.raises(privacy.PrivacyReviewError) as raised:
        privacy.review(leaking)
    assert raised.value.category == "REQUEST_REJECTED"
    assert text not in str(raised.value)  # the refusal never carries the text


def test_privacy_review_passes_ordinary_game_context():
    context = json.dumps({"characterName": "Captain Pip", "questTitle": "Moonlight Bridge"})
    assert privacy.findings(request(content=(ContentPart(context),))) == []


@pytest.mark.parametrize("persona", list(PERSONAS.values()), ids=lambda persona: persona.key)
def test_every_shipped_system_prompt_passes_privacy_review(persona):
    """The review now runs before every Bedrock call: a shipped prompt must never trip it, or
    every turn on that route would silently become authored fallback content."""
    assert privacy.findings(request(system_prompt=persona.system_prompt)) == []


def test_a_privacy_refusal_makes_no_call_and_no_fallback():
    primary = MockChatModelClient([json.dumps(TURN)])
    secondary = MockChatModelClient([json.dumps(TURN)])
    client = routed(primary, secondary, mock_spec(primary), mock_spec(secondary))
    leaking = request(content=(ContentPart('{"email": "sam@example.com"}'),))
    with pytest.raises(privacy.PrivacyReviewError):
        client.invoke(leaking)
    assert primary.payloads == [] and secondary.payloads == []


def test_local_mocks_are_not_privacy_reviewed():
    """Nothing leaves the process, so tests may still script any content for the fake."""
    client = RoutedModelClient((RouteTarget(local_spec(), "fake-model", FakeModelClient([TURN])),))
    leaking = request(content=(ContentPart('{"childId": "x"}'),))
    assert client.invoke(leaking).output == TURN


# --- structured output and the mock adapter ----------------------------------------------------


def test_the_mock_wire_payload_marks_untrusted_text_and_never_carries_fake_hints():
    payload = wire_payload(request(), MOCK_MODEL_ID)
    body = json.dumps(payload)
    assert "secretHint" not in body and "never-on-the-wire" not in body
    assert payload["messages"][0] == {"role": "system", "content": "SYSTEM"}
    assert payload["messages"][1] == {"role": "user", "content": "trusted"}
    guarded = payload["messages"][2]
    assert guarded["guard"] is True and guarded["content"].startswith(UNTRUSTED_PREFIX)
    assert payload["response_format"] == {"type": "json_object"}


def test_the_mock_adapter_parses_a_fenced_prompt_mode_reply():
    client = MockChatModelClient(["```json\n" + json.dumps(TURN) + "\n```"])
    response = client.invoke(request())
    assert response.output == TURN
    assert (response.provider, response.model_id) == (MOCK_PROVIDER, MOCK_MODEL_ID)
    assert response.guardrail_applied


@pytest.mark.parametrize(
    "reply",
    [
        "not json",
        "",
        "[1, 2]",
        json.dumps({k: v for k, v in TURN.items() if k != "spokenText"}),
        json.dumps({**TURN, "awardCoins": 10}),
    ],
    ids=["text", "empty", "array", "missing-field", "extra-field"],
)
def test_prompt_mode_replies_that_are_not_the_schema_are_invalid(reply):
    with pytest.raises(InvalidModelResponse):
        MockChatModelClient([reply]).invoke(request())


def test_check_shape_is_applied_to_prompt_mode_providers_by_the_router():
    """Even an adapter that forgot to shape-check cannot pass a wrong object upward."""
    sloppy = FakeModelClient([{"spokenText": "hi"}])
    spec = mock_spec(sloppy)
    client = RoutedModelClient((RouteTarget(spec, MOCK_MODEL_ID, sloppy),))
    with pytest.raises(InvalidModelResponse):
        client.invoke(request())


def test_structured_helpers():
    assert parse_structured_reply(json.dumps(TURN), COMPANION_OUTPUT_SCHEMA) == TURN
    assert check_shape({"a": 1, "b": 2}, {"required": ["a"]}) == {"a": 1, "b": 2}
    closed = {"required": ["a"], "properties": {"a": {}}, "additionalProperties": False}
    with pytest.raises(InvalidModelResponse):
        check_shape({"a": 1, "b": 2}, closed)


# --- through the real pipeline ------------------------------------------------------------------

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


def post(api_client, child):
    return api_client.post(
        f"/api/v1/children/{child.pk}/ai/companion-turns/",
        json.dumps(HINT),
        content_type="application/json",
    )


def mock_routing(*targets):
    return override_settings(
        LAI_AI_MODEL_ROUTES={"companion": list(targets)},
        LAI_AI_ENABLED_PROVIDERS=["fake", MOCK_PROVIDER],
        LAI_AI_APPROVED_MODEL_IDS=[MOCK_MODEL_ID],
    )


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_routed_external_mock_serves_a_real_turn_after_privacy_review(families, api):
    mock = MockChatModelClient([json.dumps(TURN)])
    with register_provider(mock_spec(mock)), mock_routing(f"{MOCK_PROVIDER}:{MOCK_MODEL_ID}"):
        response = post(api(families.a), families.a1)
    assert response.status_code == 200
    assert response.json()["source"] == "AI"
    # The real companion persona and context passed the privacy review and reached the wire
    # without the child's id or nickname.
    wire = json.dumps(mock.payloads[0])
    assert str(families.a1.pk) not in wire
    assert families.a1.nickname not in wire
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    served = (row.provider, row.model_id, row.guardrail_id)
    assert served == (MOCK_PROVIDER, MOCK_MODEL_ID, "mock-guardrail")
    assert row.validation_status == "VALID" and not row.fallback_used


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_audit_names_the_fallback_provider_that_answered(families, api):
    mock = MockChatModelClient([json.dumps(TURN)])
    primary = FakeModelClient([ProviderError("THROTTLED")])
    pinned_fake = ProviderSpec(
        name="fake",
        external=False,
        approved=True,
        guarded=False,
        structured_output=StructuredOutputMode.NATIVE,
        factory=lambda model_id: primary,  # the scripted, throttled primary
    )
    with (
        register_provider(pinned_fake),
        register_provider(mock_spec(mock)),
        mock_routing("fake:fake-model", f"{MOCK_PROVIDER}:{MOCK_MODEL_ID}"),
    ):
        response = post(api(families.a), families.a1)
    assert response.json()["source"] == "AI"
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert row.provider == MOCK_PROVIDER and row.model_id == MOCK_MODEL_ID
    assert len(primary.requests) == 1


@pytest.mark.postgres
@pytest.mark.django_db
def test_when_every_target_fails_the_child_gets_authored_content(families, api):
    mock = MockChatModelClient([ProviderTimeout()])
    with register_provider(mock_spec(mock)), mock_routing(f"{MOCK_PROVIDER}:{MOCK_MODEL_ID}"):
        response = post(api(families.a), families.a1)
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert row.failure_category == "TIMEOUT" and row.fallback_used
    assert row.provider == MOCK_PROVIDER


@pytest.mark.postgres
@pytest.mark.django_db
def test_unsafe_routing_gives_authored_content_and_a_configuration_audit(families, api):
    with mock_routing(f"{MOCK_PROVIDER}:{MOCK_MODEL_ID}"):  # mock never registered
        response = post(api(families.a), families.a1)
    assert response.json()["source"] == "FALLBACK"
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert row.failure_category == "CONFIGURATION" and row.provider == "none"
