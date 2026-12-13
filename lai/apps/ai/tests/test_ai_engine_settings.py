"""AI engine settings declared in config/settings/base.py (LAI-AI-20).

AI-02 adventure-engine flags, AI-16 routing and AI-17 cost controls are parsed from the
environment with exactly the defaults their modules use, so an empty environment changes nothing,
and a malformed or out-of-range value fails closed.
"""

import json

import pytest
from django.core.exceptions import ImproperlyConfigured
from django.test import override_settings

from apps.ai import cost_settings
from apps.ai.adventure import flags
from apps.ai.providers import deadline, routing
from apps.core.tests.test_settings import _load

ROUTING = ("LAI_AI_MODEL_ROUTES", "LAI_AI_ENABLED_PROVIDERS", "LAI_AI_APPROVED_MODEL_IDS")
ENGINE = (
    "LAI_AI_ADVENTURE_ENGINE_ENABLED",
    "LAI_AI_ADVENTURE_ENGINE_REALMS",
    "LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE",
    "LAI_AI_ADVENTURE_PACING_ENABLED",  # LAI-AI-27, OD-11
    "LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED",  # LAI-AI-06 D4, OD-30
)
ALL = ROUTING + ENGINE + tuple(cost_settings.DEFAULTS) + (deadline.SETTING,)
HAIKU = "us.anthropic.claude-haiku-4-5-20251001-v1:0"


@pytest.fixture
def clean_env(monkeypatch):
    for name in ALL:
        monkeypatch.delenv(name, raising=False)
    return monkeypatch


def _base():
    return _load("config.settings.base")


# --- defaults ----------------------------------------------------------------------------------


def test_every_engine_setting_is_declared(clean_env):
    base = _base()
    assert all(hasattr(base, name) for name in ALL)


def test_cost_defaults_match_cost_settings(clean_env):
    base = _base()
    assert {name: getattr(base, name) for name in cost_settings.DEFAULTS} == cost_settings.DEFAULTS
    assert base.LAI_AI_RESPONSE_CACHE_ENABLED is False


def test_engine_and_routing_defaults_are_empty_and_off(clean_env):
    base = _base()
    assert base.LAI_AI_ADVENTURE_ENGINE_ENABLED is False
    assert base.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE is False
    assert base.LAI_AI_ADVENTURE_ENGINE_REALMS == []
    assert base.LAI_AI_ADVENTURE_PACING_ENABLED is False  # OD-11: off until the owner approves
    assert base.LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED is False  # OD-30: off by default
    assert base.LAI_AI_MODEL_ROUTES == {}
    assert base.LAI_AI_ENABLED_PROVIDERS == []
    assert base.LAI_AI_APPROVED_MODEL_IDS == []


def _observed():
    return (
        flags.engine_enabled(),
        flags.enabled_realms(),
        flags.model_choice_enabled(),
        flags.pacing_enabled(),
        flags.route_variants_enabled(),
        routing.configured_entries("castle"),
        [(t.spec.name, t.model_id) for t in routing.resolve_targets("castle")],
        {name: cost_settings.get(name) for name in cost_settings.DEFAULTS},
    )


def test_declared_defaults_behave_exactly_like_absent_settings(clean_env, settings):
    declared = {name: getattr(_base(), name) for name in ALL}
    for name in ALL:
        if hasattr(settings, name):
            delattr(settings, name)
    absent = _observed()
    with override_settings(**declared):
        assert _observed() == absent
    with override_settings(**declared, LAI_AI_PROVIDER="bedrock", LAI_AI_MODEL_ID=HAIKU):
        assert routing.configured_entries("castle") == [("bedrock", HAIKU)]


# --- parsing -----------------------------------------------------------------------------------


def test_cost_settings_parse_from_the_environment(clean_env):
    clean_env.setenv("LAI_AI_SESSION_TOKENS_PER_DAY", " 50000 ")
    clean_env.setenv("LAI_AI_BREAKER_FAILURES", "0")
    clean_env.setenv("LAI_AI_RESPONSE_CACHE_ENABLED", "true")
    clean_env.setenv("LAI_AI_RESPONSE_CACHE_TTL_SECONDS", "")
    base = _base()
    assert base.LAI_AI_SESSION_TOKENS_PER_DAY == 50_000
    assert base.LAI_AI_BREAKER_FAILURES == 0
    assert base.LAI_AI_RESPONSE_CACHE_ENABLED is True
    assert base.LAI_AI_RESPONSE_CACHE_TTL_SECONDS == 3600  # blank is the default


@pytest.mark.parametrize("value", ["false", "0", "no", "maybe", ""])
def test_the_cache_stays_off_unless_clearly_turned_on(clean_env, value):
    clean_env.setenv("LAI_AI_RESPONSE_CACHE_ENABLED", value)
    assert _base().LAI_AI_RESPONSE_CACHE_ENABLED is False


@pytest.mark.parametrize("name", sorted(cost_settings.BOUNDS))
def test_cost_bounds_match_cost_settings(clean_env, name):
    low, high = cost_settings.BOUNDS[name]
    for value in (low, high):
        clean_env.setenv(name, str(value))
        assert getattr(_base(), name) == value
    for value in (low - 1, high + 1):
        clean_env.setenv(name, str(value))
        with pytest.raises(ImproperlyConfigured, match=name):
            _base()


@pytest.mark.parametrize("value", ["lots", "1.5", "1e5", "true"])
def test_malformed_cost_integers_fail_closed(clean_env, value):
    clean_env.setenv("LAI_AI_CHILD_TOKENS_PER_DAY", value)
    with pytest.raises(ImproperlyConfigured, match="LAI_AI_CHILD_TOKENS_PER_DAY"):
        _base()


def test_engine_flags_parse_from_the_environment(clean_env):
    clean_env.setenv("LAI_AI_ADVENTURE_ENGINE_ENABLED", "on")
    clean_env.setenv("LAI_AI_ADVENTURE_ENGINE_REALMS", " treasure-rush, firepeak ,,")
    clean_env.setenv("LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE", "nonsense")
    clean_env.setenv("LAI_AI_ADVENTURE_PACING_ENABLED", "nonsense")
    clean_env.setenv("LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED", "nonsense")
    base = _base()
    assert base.LAI_AI_ADVENTURE_ENGINE_ENABLED is True
    assert base.LAI_AI_ADVENTURE_ENGINE_REALMS == ["treasure-rush", "firepeak"]
    assert base.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE is False  # unrecognised stays off
    assert base.LAI_AI_ADVENTURE_PACING_ENABLED is False
    assert base.LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED is False


def test_the_pacing_flag_turns_on_only_when_clearly_set(clean_env):
    clean_env.setenv("LAI_AI_ADVENTURE_PACING_ENABLED", "true")
    assert _base().LAI_AI_ADVENTURE_PACING_ENABLED is True


def test_the_route_variants_flag_turns_on_only_when_clearly_set(clean_env):
    clean_env.setenv("LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED", "true")
    assert _base().LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED is True


def test_routing_settings_parse_from_the_environment(clean_env):
    routes = {
        "castle": [f"bedrock:{HAIKU}"],
        "*": [f"bedrock:{HAIKU}", {"provider": "fake", "model_id": ""}],
    }
    clean_env.setenv("LAI_AI_MODEL_ROUTES", json.dumps(routes))
    clean_env.setenv("LAI_AI_ENABLED_PROVIDERS", "bedrock, fake")
    clean_env.setenv("LAI_AI_APPROVED_MODEL_IDS", f"{HAIKU},")
    base = _base()
    assert base.LAI_AI_MODEL_ROUTES == routes
    assert base.LAI_AI_ENABLED_PROVIDERS == ["bedrock", "fake"]
    assert base.LAI_AI_APPROVED_MODEL_IDS == [HAIKU]
    with override_settings(LAI_AI_MODEL_ROUTES=base.LAI_AI_MODEL_ROUTES):
        assert routing.configured_entries("castle") == [("bedrock", HAIKU)]
        assert routing.configured_entries("tutor") == [("bedrock", HAIKU), ("fake", "")]


@pytest.mark.parametrize(
    "value",
    [
        "castle=bedrock:x",  # not JSON
        "[]",
        '"bedrock:x"',
        '{"castle": "bedrock:x"}',  # entries must be a list
        '{"castle": [1]}',
        '{"castle": [""]}',
        '{"": ["bedrock:x"]}',
        '{"castle": [{"provider": "bedrock", "region": "x"}]}',
        '{"castle": [{"provider": 1}]}',
    ],
)
def test_malformed_model_routes_fail_closed(clean_env, value):
    clean_env.setenv("LAI_AI_MODEL_ROUTES", value)
    with pytest.raises(ImproperlyConfigured, match="LAI_AI_MODEL_ROUTES"):
        _base()


def test_unsafe_routes_from_the_environment_still_fail_closed_per_turn(clean_env):
    clean_env.setenv("LAI_AI_MODEL_ROUTES", json.dumps({"*": ["openai:gpt", "fake:", "fake:"]}))
    routes = _base().LAI_AI_MODEL_ROUTES
    with override_settings(LAI_AI_MODEL_ROUTES=routes):
        with pytest.raises(routing.ProviderConfigurationError):
            routing.resolve_targets("castle")
    with override_settings(LAI_AI_MODEL_ROUTES={"*": ["openai:gpt"]}):
        with pytest.raises(routing.ProviderConfigurationError):
            routing.resolve_targets("castle")


# --- the turn time budget (LAI-09, providers/deadline.py) --------------------------------------


def test_the_turn_budget_default_and_bounds_match_deadline(clean_env):
    assert _base().LAI_AI_TURN_BUDGET_SECONDS == deadline.DEFAULT_SECONDS == 40
    low, high = deadline.BOUNDS
    for value in (low, high):
        clean_env.setenv(deadline.SETTING, str(value))
        assert _base().LAI_AI_TURN_BUDGET_SECONDS == value
    for value in (low - 1, high + 1, "soon"):
        clean_env.setenv(deadline.SETTING, str(value))
        with pytest.raises(ImproperlyConfigured, match=deadline.SETTING):
            _base()
