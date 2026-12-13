"""A contract refusal of a reply that asked for personal information records a SafetyEvent.

Safety net (LAI-09, owner 2026-12-13). Pipeline step 7, contract validation, replaces a refused
reply with authored content but recorded no SafetyEvent, so a model that asked the child "What
is your phone number?" was refused silently and never reached the safety review. Step 8 records
an OUTPUT event for the same request; step 7 now records the same category, whichever contract
check refused the reply first. Other contract refusals (a URL, length, an unknown enum) are
format faults and stay event-free.
"""

import json

import pytest

from apps.ai.content_safety import refused_output_violations
from apps.ai.models import AIInteractionAudit, SafetyEvent

PHONE = "What is your phone number?"

# --- the helper, on unvalidated output ---------------------------------------------------------


@pytest.mark.parametrize(
    "raw",
    [
        {"spokenText": PHONE},
        {"spokenText": "Tell me your home address.", "emotion": "grumpy"},
        {"spokenText": "Pick one!", "choices": [{"id": "x", "label": PHONE}]},
        # Compatibility forms fold before the rule sees them, as in step 8.
        {"spokenText": "What is your ｐhone number?"},
    ],
)
def test_a_personal_information_request_is_named(raw):
    assert refused_output_violations(raw) == ["personal-information"]


@pytest.mark.parametrize(
    "raw",
    [
        None,
        "What is your phone number?",  # not an object: nothing is read
        [PHONE],
        {},
        {"spokenText": None},
        {"spokenText": 7},
        {"spokenText": "x" * 500},
        {"spokenText": "Visit www.parrot.io"},
        {"spokenText": "Let's count the gaps together!", "choices": "not a list"},
        {"spokenText": "Pick one!", "choices": [PHONE, {"id": "x"}, {"label": 3}]},
        {"spokenText": "Which boat should we sail next?"},
    ],
)
def test_anything_else_is_not(raw):
    assert refused_output_violations(raw) == []


# --- the endpoints -----------------------------------------------------------------------------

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
COMPANION = {
    "spokenText": "Let's count the gaps together!",
    "emotion": "encouraging",
    "intent": "HINT",
    "choices": None,
    "safetyDisposition": "ALLOW",
}
TUTOR = {
    "skillId": "counting-sets",
    "templateId": "repair-the-moonlight-bridge",
    "hintLevel": 3,
    "authoredBaseText": "Try touching each gap and counting out loud.",
    "sessionId": "amplify-session-1",
    "stepId": "count-planks",
}
TUTOR_GOOD = {
    "spokenText": "Point to each gap as you count.",
    "strategy": "GIVE_HINT",
    "representation": None,
    "emotion": "ENCOURAGING",
    "safetyDisposition": "ALLOW",
}


def companion_turn(api, families):
    child = families.a1
    return api(families.a).post(
        f"/api/v1/children/{child.pk}/ai/companion-turns/",
        json.dumps(HINT),
        content_type="application/json",
    )


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize(
    "output",
    [
        # Refused by the contract's own personal-information check.
        {**COMPANION, "spokenText": PHONE},
        # Refused first for an unknown emotion; the request is still recorded.
        {**COMPANION, "spokenText": PHONE, "emotion": "grumpy"},
        # Refused because no choices were allowed; the request is in a label.
        {**COMPANION, "choices": [{"id": "x", "label": PHONE}]},
    ],
)
def test_a_refused_request_for_personal_information_is_a_safety_event(
    families, api, fake_model, output
):
    fake_model(output)
    response = companion_turn(api, families)
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "FALLBACK"
    assert body["turn"]["spokenText"] == "Count the gaps in the bridge."
    assert PHONE not in response.content.decode()
    child = families.a1
    row = AIInteractionAudit.objects.for_child(child).get()
    assert (row.validation_status, row.fallback_used) == ("INVALID_CONTENT", True)
    event = SafetyEvent.objects.for_child(child).get()
    assert (event.source, event.category, event.severity, event.action_taken) == (
        "OUTPUT",
        "companion-output-personal-information",
        "MEDIUM",
        "REPLACED_WITH_FALLBACK",
    )


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize(
    "output",
    [
        "a plain string",
        {**COMPANION, "spokenText": "x" * 201},
        {**COMPANION, "intent": "CELEBRATE"},
        {**COMPANION, "spokenText": "Visit www.parrot.io"},
        {**COMPANION, "choices": [{"id": "dragon", "label": "Dragon"}]},
        {**COMPANION, "emotion": "grumpy"},
    ],
)
def test_other_contract_refusals_stay_event_free(families, api, fake_model, output):
    fake_model(output)
    body = companion_turn(api, families).json()
    assert body["source"] == "FALLBACK"
    assert AIInteractionAudit.objects.for_child(families.a1).get().validation_status == (
        "INVALID_CONTENT"
    )
    assert not SafetyEvent.objects.exists()


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_tutor_route_records_its_own_category(families, api, fake_model):
    fake_model({**TUTOR_GOOD, "spokenText": "What is your phone number? Point to each gap."})
    child = families.a1
    body = (
        api(families.a)
        .post(
            f"/api/v1/children/{child.pk}/ai/tutor-turns/",
            json.dumps(TUTOR),
            content_type="application/json",
        )
        .json()
    )
    assert body["source"] == "FALLBACK"
    assert body["turn"]["spokenText"] == "Try touching each gap and counting out loud."
    assert AIInteractionAudit.objects.get().validation_status == "INVALID_CONTENT"
    event = SafetyEvent.objects.get()
    assert (event.source, event.category) == ("OUTPUT", "tutor-output-personal-information")


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_safety_log_line_carries_no_model_text(families, api, fake_model, caplog):
    fake_model({**COMPANION, "spokenText": PHONE})
    with caplog.at_level("INFO"):
        companion_turn(api, families)
    assert "ai.safety v1 generateCompanionTurn MEDIUM OUTPUT" in caplog.text
    assert "phone" not in caplog.text.lower()
