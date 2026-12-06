"""POST /api/v1/children/{child_id}/adventure/director/ (LAI-AI-02).

The shared AI Adventure Engine: a validated signal in, a presentation-only decision out. The
model only picks an id from the set the server computed; the authored lines are what the child
sees. Fake model only: no AWS, no network, no spending. Children from `families` are Pathfinders.
"""

import json
import uuid

import pytest
from django.apps import apps as django_apps

from apps.ai.adventure import contracts
from apps.ai.models import AIInteractionAudit, AIServiceControl, SafetyEvent
from apps.ai.providers import override_model_client
from apps.ai.providers.base import InvalidModelResponse, ProviderError, ProviderTimeout
from apps.ai.providers.fake import GUARDRAIL_BLOCK, FakeModelClient
from apps.ai.services import usage

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

CREEK_DEFAULT = "tr-creek-arrival-splash"
CREEK_ELIGIBLE = ["tr-creek-arrival-splash", "tr-creek-arrival-pip", "tr-ambient-glow"]


@pytest.fixture
def fake_model():
    installed = []

    def install(*responses, **kwargs):
        client = FakeModelClient(responses, **kwargs)
        context = override_model_client(client)
        context.__enter__()
        installed.append(context)
        return client

    yield install
    for context in reversed(installed):
        context.__exit__(None, None, None)


@pytest.fixture(autouse=True)
def _fresh_cache():
    from django.core.cache import cache

    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def engine_on(settings):
    settings.LAI_AI_ADVENTURE_ENGINE_ENABLED = True
    settings.LAI_AI_ADVENTURE_ENGINE_REALMS = ["treasure-rush", "firepeak"]
    settings.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = True
    return settings


def url(child):
    return f"/api/v1/children/{child.pk}/adventure/director/"


def signal(kind="area.entered", payload=None, **envelope):
    return {
        "schema": "lai.adventure-signal",
        "version": 1,
        "signalId": "signal-0001",
        "realmId": "treasure-rush",
        "adventureId": None,
        "sessionRef": None,
        "type": kind,
        "payload": payload if payload is not None else {"areaId": "creek-landing"},
        **envelope,
    }


def post(client, child, payload=None):
    body = json.dumps(payload if payload is not None else signal())
    return client.post(url(child), body, content_type="application/json")


def choice(component_id, disposition="ALLOW"):
    return {"componentId": component_id, "safetyDisposition": disposition}


def component_of(response):
    payload = response.json()
    assert contracts.validate_decision(payload) == []
    return payload["component"]


# --- auth and tenancy --------------------------------------------------------------------------


def test_anonymous_is_401(families, api):
    assert post(api(), families.a1).status_code == 401


def test_another_familys_child_is_404(families, api, engine_on, fake_model):
    fake = fake_model()
    response = post(api(families.b), families.a1)
    assert response.status_code == 404
    assert fake.requests == []


def test_another_childs_session_ref_is_404(families, api, engine_on, fake_model, content_catalog):
    from apps.game_sessions import services

    session, _ = services.start_or_resume_session(families.a2, content_catalog.bridge)
    fake = fake_model()
    response = post(api(families.a), families.a1, signal(sessionRef=str(session.pk)))
    assert response.status_code == 404
    unknown = post(api(families.a), families.a1, signal(sessionRef=str(uuid.uuid4())))
    assert unknown.status_code == 404
    assert fake.requests == []


def test_the_childs_own_session_ref_is_accepted_and_correlates_the_audit(
    families, api, engine_on, fake_model, content_catalog
):
    from apps.game_sessions import services

    session, _ = services.start_or_resume_session(families.a1, content_catalog.bridge)
    fake_model()
    response = post(api(families.a), families.a1, signal(sessionRef=str(session.pk)))
    assert response.status_code == 200
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert row.session_id == str(session.pk)


# --- the contract at the boundary --------------------------------------------------------------


@pytest.mark.parametrize(
    ("payload", "field"),
    [
        (signal(points=10), "points"),
        (
            signal(payload={"areaId": "creek-landing", "childText": "my name is Sam"}),
            "payload.childText",
        ),
        (signal(realmId="my house"), "realmId"),
        (signal(kind="chat.message", payload={}), "type"),
        (signal(signalId="x"), "signalId"),
        (["not", "a", "signal"], "non_field_errors"),
    ],
)
def test_an_invalid_signal_is_400_without_echoing_values(
    families, api, engine_on, fake_model, payload, field
):
    fake = fake_model()
    response = post(api(families.a), families.a1, payload)
    assert response.status_code == 400
    text = json.dumps(response.json())
    assert field in text
    for leaked in ("my name is Sam", "my house"):
        assert leaked not in text
    assert fake.requests == []
    assert not AIInteractionAudit.objects.exists()


# --- feature flags -----------------------------------------------------------------------------


def test_the_engine_is_disabled_by_default(families, api, fake_model):
    fake = fake_model()
    response = post(api(families.a), families.a1)
    assert response.status_code == 200
    assert response.json() == {
        "schema": "lai.adventure-decision",
        "version": 1,
        "signalId": "signal-0001",
        "source": "DISABLED",
        "component": None,
    }
    assert fake.requests == []
    assert not AIInteractionAudit.objects.exists()


def test_a_realm_not_allowlisted_is_disabled(families, api, engine_on, fake_model):
    engine_on.LAI_AI_ADVENTURE_ENGINE_REALMS = ["firepeak"]
    fake = fake_model()
    payload = post(api(families.a), families.a1).json()
    assert (payload["source"], payload["component"]) == ("DISABLED", None)
    assert fake.requests == []


def test_without_model_choice_the_engine_is_deterministic_and_free(
    families, api, engine_on, fake_model
):
    engine_on.LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE = False
    fake = fake_model()
    first = post(api(families.a), families.a1)
    second = post(api(families.a), families.a1)
    assert first.json() == second.json()
    assert first.json()["source"] == "FALLBACK"
    assert component_of(first)["componentId"] == CREEK_DEFAULT
    assert fake.requests == []
    assert not AIInteractionAudit.objects.exists()


def test_nothing_eligible_is_fallback_with_no_component(families, api, engine_on, fake_model):
    fake = fake_model()
    payload = post(
        api(families.a), families.a1, signal(realmId="firepeak", payload={"areaId": "x"})
    ).json()
    assert (payload["source"], payload["component"]) == ("FALLBACK", None)
    assert fake.requests == []


def test_a_single_candidate_needs_no_model_call(families, api, engine_on, fake_model):
    fake = fake_model()
    response = post(
        api(families.a),
        families.a1,
        signal("quest.step.started", {"questId": "q1", "stepId": "s1"}, realmId="firepeak"),
    )
    assert response.json()["source"] == "FALLBACK"
    assert component_of(response)["componentId"] == "fp-step-start-warm"
    assert fake.requests == []


# --- the AI path -------------------------------------------------------------------------------


def test_a_valid_pick_is_shown_with_its_authored_lines(families, api, engine_on, fake_model):
    fake_model(choice("tr-creek-arrival-pip"))
    response = post(api(families.a), families.a1)
    assert response.status_code == 200
    assert response.json() == {
        "schema": "lai.adventure-decision",
        "version": 1,
        "signalId": "signal-0001",
        "source": "AI",
        "component": {
            "componentId": "tr-creek-arrival-pip",
            "kind": "NARRATION",
            "npcId": "pirate-pip",
            "cue": "wave",
            "lines": ["Ahoy, explorer! Pip is glad to see you by the creek."],
        },
    }
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert (row.route_name, row.validation_status, row.fallback_used) == (
        "generateAdventureDirector",
        "VALID",
        False,
    )
    assert (row.input_category, row.context_source, row.step_id) == (
        "ADVENTURE_DIRECTOR",
        "DJANGO_CATALOG",
        "treasure-rush:area.entered",
    )


def test_the_default_fake_model_works_end_to_end(families, api, engine_on, fake_model):
    fake_model()
    response = post(api(families.a), families.a1)
    assert response.json()["source"] == "AI"
    assert component_of(response)["componentId"] == CREEK_DEFAULT


def test_the_model_sees_only_ids_kinds_and_tags_and_no_child_data(
    families, api, engine_on, fake_model
):
    fake = fake_model()
    post(api(families.a), families.a1, signal(adventureId="crocodile-creek"))
    (request,) = fake.requests
    sent = " ".join(part.text for part in request.content)
    context = json.loads(sent.split("(JSON):\n")[1].split("\n\n")[0])
    assert context == {
        "ageBand": "PATHFINDER",
        "realmId": "treasure-rush",
        "signal": "area.entered",
        "candidates": [
            {"id": "tr-creek-arrival-splash", "kind": "NARRATION", "tag": "curious"},
            {"id": "tr-creek-arrival-pip", "kind": "NARRATION", "tag": "playful"},
            {"id": "tr-ambient-glow", "kind": "AMBIENT_CUE", "tag": "calm"},
        ],
    }
    for text in ("Zinnia", str(families.a1.pk), "Secret-Interest", "Ahoy", "crocodile-creek"):
        assert text not in sent
    # No client text: the only assessed block is the guarded marker.
    assert [part.untrusted for part in request.content] == [False, False]


def test_a_sprout_gets_the_sprout_lines(families, api, engine_on, fake_model):
    families.a1.age_band = "SPROUT"
    families.a1.save()
    fake_model(choice("tr-creek-arrival-pip"))
    assert component_of(post(api(families.a), families.a1))["lines"] == ["Ahoy! Pip waves hello."]


# --- every failure is the deterministic default ------------------------------------------------


@pytest.mark.parametrize(
    "scripted",
    [
        choice("not-a-component"),
        choice("fp-step-start-warm"),  # exists, but not eligible here
        {"componentId": CREEK_ELIGIBLE[1], "safetyDisposition": "ALLOW", "spokenText": "Hi"},
        {"componentId": CREEK_ELIGIBLE[1], "safetyDisposition": "ALLOW", "unlock": "all"},
        ProviderTimeout(),
        ProviderError("THROTTLED"),
        InvalidModelResponse(),
        RuntimeError("provider bug"),
    ],
    ids=lambda s: type(s).__name__ if isinstance(s, Exception) else json.dumps(s)[:40],
)
def test_a_failed_or_ineligible_pick_is_the_default(families, api, engine_on, fake_model, scripted):
    fake_model(scripted)
    response = post(api(families.a), families.a1)
    assert response.status_code == 200
    assert response.json()["source"] == "FALLBACK"
    assert component_of(response)["componentId"] == CREEK_DEFAULT


def test_a_guardrail_block_is_the_default_with_a_safety_event(families, api, engine_on, fake_model):
    fake_model(GUARDRAIL_BLOCK)
    response = post(api(families.a), families.a1)
    assert response.json()["source"] == "FALLBACK"
    assert component_of(response)["componentId"] == CREEK_DEFAULT
    event = SafetyEvent.objects.for_child(families.a1).get()
    assert event.route_name == "generateAdventureDirector"


@pytest.mark.parametrize("disposition", ["REDIRECT", "STOP"])
def test_redirect_or_stop_is_the_default_with_a_safety_event(
    families, api, engine_on, fake_model, disposition
):
    fake_model(choice("", disposition))
    response = post(api(families.a), families.a1)
    assert response.json()["source"] == "FALLBACK"
    assert component_of(response)["componentId"] == CREEK_DEFAULT
    assert SafetyEvent.objects.for_child(families.a1).count() == 1


def test_parent_ai_off_gets_the_authored_default_without_a_model_call(
    families, api, engine_on, fake_model
):
    families.a1.ai_enabled = False
    families.a1.save()
    fake = fake_model()
    response = post(api(families.a), families.a1)
    assert response.json()["source"] == "FALLBACK"
    assert component_of(response)["componentId"] == CREEK_DEFAULT
    assert fake.requests == []
    assert not AIInteractionAudit.objects.exists()


def test_provider_disabled_gets_the_default(families, api, engine_on, fake_model):
    engine_on.LAI_AI_PROVIDER = "disabled"
    fake = fake_model()
    response = post(api(families.a), families.a1)
    assert response.json()["source"] == "FALLBACK"
    assert fake.requests == []


def test_the_kill_switch_gets_the_default(families, api, engine_on, fake_model):
    AIServiceControl.objects.update_or_create(pk=1, defaults={"model_calls_enabled": False})
    usage.clear_control_cache()
    fake = fake_model()
    response = post(api(families.a), families.a1)
    assert response.json()["source"] == "FALLBACK"
    assert fake.requests == []
    row = AIInteractionAudit.objects.for_child(families.a1).get()
    assert row.failure_category == "KILL_SWITCH"


# --- server authority --------------------------------------------------------------------------

# Every model in an app that owns gameplay state; a decision must never write any of them.
_STATE_APPS = ("game_sessions", "progression", "scoring", "quests", "inventory", "regions")


def _state_counts():
    counts = {}
    for label in _STATE_APPS:
        try:
            config = django_apps.get_app_config(label)
        except LookupError:
            continue
        for model in config.get_models():
            counts[model._meta.label] = model.objects.count()
    return counts


@pytest.mark.parametrize(
    "payload",
    [
        signal(),
        signal("quest.step.completed", {"questId": "creek-crossing", "stepId": "stone-one"}),
        signal("help.requested", {"challengeId": "chest:counting-1"}),
        signal("challenge.retried", {"challengeId": "chest:counting-1"}),
    ],
    ids=lambda p: p["type"],
)
def test_a_decision_writes_no_gameplay_state(families, api, engine_on, fake_model, payload):
    fake_model()
    before = _state_counts()
    response = post(api(families.a), families.a1, payload)
    assert response.status_code == 200
    assert _state_counts() == before
    text = json.dumps(response.json()).lower()
    for word in ("points", "score", "reward", "unlock", "xp", "mastery", "gravity", "speed"):
        assert word not in text
