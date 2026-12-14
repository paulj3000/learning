"""Play an exported adventure through HTTP with its authored correct answers (test helper).

Each step is answered as the client would answer it, from the step's own presentation in the
content export: a choice's `correctOptionId`, a number input's `correctValue`, an ordering's
`correctOrder`, and a plain continue for narrative and world-change steps. The server grades every
answer, so the world changes and completions are the server's own.
"""

import json
import uuid

from apps.catalog.importer import read_export


def _steps(slug: str) -> dict[str, dict]:
    [adventure] = [a for a in read_export().collections["adventures"] if a["slug"] == slug]
    return {step["id"]: step for step in adventure["steps"]}


def correct_answer(step: dict) -> dict:
    presentation = step["presentation"]
    kind = presentation["kind"]
    if kind == "choice":
        return {"kind": kind, "optionId": presentation["correctOptionId"]}
    if kind == "number-input":
        return {"kind": kind, "value": presentation["correctValue"]}
    if kind == "ordering":
        return {"kind": kind, "order": list(presentation["correctOrder"])}
    return {"kind": kind}


def _post(client, url: str, body: dict | None = None):
    return client.post(url, json.dumps(body or {}), content_type="application/json")


def start(client, child, slug: str) -> tuple[str, str]:
    """Start (or resume) a session; returns its id and current step id."""
    started = _post(client, f"/api/v1/children/{child.pk}/content/adventures/{slug}/start/")
    assert started.status_code in (200, 201), started.content
    body = started.json()
    return body["session"]["id"], body["step"]["id"]


def answer(client, child, session_id: str, step_id: str, slug: str) -> dict:
    response = _post(
        client,
        f"/api/v1/children/{child.pk}/sessions/{session_id}/answers/",
        {
            "stepId": step_id,
            "answer": correct_answer(_steps(slug)[step_id]),
            "requestId": str(uuid.uuid4()),
        },
    )
    assert response.status_code == 200, (slug, step_id, response.content)
    return response.json()


def play(client, child, slug: str, *, stop_before: str | None = None) -> str:
    """Play `slug` to its end (or up to, not including, the step `stop_before`); returns the
    session id. A session completes on reaching its complete step (or after its last step).
    `stop_before` must name an authored step of `slug`; anything else fails the test."""
    steps = _steps(slug)
    # A misspelt stop would otherwise play on quietly to the end.
    assert stop_before is None or stop_before in steps, (slug, stop_before, "not an authored step")
    session_id, step_id = start(client, child, slug)
    while step_id and step_id != stop_before:
        if step_id not in steps:
            break  # the server's own end marker after a last step with no complete step
        if steps[step_id]["presentation"]["kind"] == "complete":
            break  # reaching it completes the session; it takes no answer
        step_id = answer(client, child, session_id, step_id, slug).get("nextStepId")
    return session_id
