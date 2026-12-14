"""AI settings fail closed (LAI-0704): production never runs the fake or an unguarded model."""

import pytest
from django.core.exceptions import ImproperlyConfigured

from apps.core.tests.test_settings import _load, _prod_env

GUARDED = {
    "LAI_AI_PROVIDER": "bedrock",
    "LAI_AI_BEDROCK_REGION": "us-west-1",
    "LAI_AI_MODEL_ID": "us.anthropic.claude-haiku-4-5-20251001-v1:0",
    "LAI_AI_GUARDRAIL_ID": "gr-abc123",
    "LAI_AI_GUARDRAIL_VERSION": "1",
}


def test_production_defaults_to_authored_content_only(monkeypatch):
    _prod_env(monkeypatch, LAI_AI_PROVIDER=None)
    assert _load("config.settings.production").LAI_AI_PROVIDER == "disabled"


def test_production_never_runs_the_fake_model(monkeypatch):
    _prod_env(monkeypatch, LAI_AI_PROVIDER="fake")
    with pytest.raises(ImproperlyConfigured):
        _load("config.settings.production")


@pytest.mark.parametrize("missing", sorted(set(GUARDED) - {"LAI_AI_PROVIDER"}))
def test_production_bedrock_requires_region_model_and_guardrail(monkeypatch, missing):
    _prod_env(monkeypatch, **{**GUARDED, missing: None})
    with pytest.raises(ImproperlyConfigured):
        _load("config.settings.production")


def test_production_rejects_the_draft_guardrail(monkeypatch):
    _prod_env(monkeypatch, **{**GUARDED, "LAI_AI_GUARDRAIL_VERSION": "DRAFT"})
    with pytest.raises(ImproperlyConfigured):
        _load("config.settings.production")


def test_production_accepts_a_fully_guarded_bedrock(monkeypatch):
    _prod_env(monkeypatch, **GUARDED)
    prod = _load("config.settings.production")
    assert (prod.LAI_AI_PROVIDER, prod.LAI_AI_GUARDRAIL_ID) == ("bedrock", "gr-abc123")


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("LAI_AI_PROVIDER", "openai"),
        ("LAI_AI_TIMEOUT_SECONDS", "0"),
        ("LAI_AI_MAX_OUTPUT_TOKENS", "5000"),
        ("LAI_AI_TEMPERATURE", "1.5"),
        ("LAI_AI_CHILD_TURNS_PER_MINUTE", "0"),
        ("LAI_AI_MAX_ATTEMPTS", "9"),
        ("LAI_AI_PRICE_INPUT_PER_MTOK_USD", "-1"),
    ],
)
def test_base_settings_reject_unsafe_ai_values(monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    with pytest.raises(ImproperlyConfigured):
        _load("config.settings.base")


# --- production never routes to the fake, as an enabled provider or a route target ------------
# (manager ruling, 2026-12-13, after #460 made a malformed request to the fake a BaseException)
#
# These two values are parsed in base.py, which `_load` does not re-import: `_fresh_production`
# re-imports base first, as a deploy does, so each test sees its own environment.


def _fresh_production():
    _load("config.settings.base")
    return _load("config.settings.production")


@pytest.mark.parametrize("providers", ["bedrock,fake", "fake", " FAKE ", "bedrock, Fake"])
def test_production_refuses_fake_as_an_enabled_provider(monkeypatch, providers):
    _prod_env(monkeypatch, **GUARDED, LAI_AI_ENABLED_PROVIDERS=providers)
    with pytest.raises(
        ImproperlyConfigured, match="LAI_AI_ENABLED_PROVIDERS must not include fake"
    ):
        _fresh_production()


@pytest.mark.parametrize(
    "routes",
    [
        '{"companion": ["bedrock:m", "fake:"]}',
        '{"*": ["fake:fake-model"]}',
        '{"castle": [{"provider": "fake", "model_id": ""}]}',
        '{"adventure": [" Fake :x"]}',
        '{"npc": ["bedrock:m"], "quest-assembly": ["fake"]}',
    ],
)
def test_production_refuses_fake_as_a_route_target(monkeypatch, routes):
    _prod_env(monkeypatch, **GUARDED, LAI_AI_MODEL_ROUTES=routes)
    with pytest.raises(ImproperlyConfigured, match="must not route to fake in production") as error:
        _fresh_production()
    assert "routes: " in str(error.value)


def test_the_error_names_every_fake_route_and_no_model_id(monkeypatch):
    routes = '{"npc": ["fake:secret-ish-id"], "castle": ["bedrock:m"], "*": ["fake:"]}'
    _prod_env(monkeypatch, **GUARDED, LAI_AI_MODEL_ROUTES=routes)
    with pytest.raises(ImproperlyConfigured) as error:
        _fresh_production()
    message = str(error.value)
    assert "(routes: *, npc)." in message
    assert "castle" not in message and "secret-ish-id" not in message


@pytest.mark.parametrize(
    ("providers", "routes"),
    [
        (None, None),
        ("bedrock", '{"companion": ["bedrock:m"]}'),
        ("bedrock", '{"*": [{"provider": "bedrock", "model_id": "m"}]}'),
        ("bedrock,fakeish", '{"npc": ["fakeish:m"]}'),  # only the exact name is refused
    ],
)
def test_production_starts_without_a_fake_target(monkeypatch, providers, routes):
    _prod_env(
        monkeypatch, **GUARDED, LAI_AI_ENABLED_PROVIDERS=providers, LAI_AI_MODEL_ROUTES=routes
    )
    prod = _fresh_production()
    assert prod.LAI_AI_PROVIDER == "bedrock"


@pytest.mark.parametrize("module", ["config.settings.local", "config.settings.test"])
def test_development_and_test_may_still_route_to_the_fake(monkeypatch, module):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("LAI_AI_ENABLED_PROVIDERS", "fake")
    monkeypatch.setenv("LAI_AI_MODEL_ROUTES", '{"*": ["fake:"]}')
    _load("config.settings.base")
    loaded = _load(module)
    assert loaded.LAI_AI_ENABLED_PROVIDERS == ["fake"]
    assert loaded.LAI_AI_MODEL_ROUTES == {"*": ["fake:"]}
