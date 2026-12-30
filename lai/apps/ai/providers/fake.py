"""A deterministic model client for tests and local development (LAI-0701).

No AWS credentials, no network. By default it answers every request with a short, valid,
in-character turn built from the request's `fake_hints`, so local development shows the AI path
working end to end. Tests script it instead:

    fake = FakeModelClient(responses=[{"spokenText": ...}, ProviderTimeout(), GUARDRAIL_BLOCK])

Each scripted item is used once, in order: a dict (or any JSON value) is returned as the model
output, an exception instance is raised, and `GUARDRAIL_BLOCK` simulates a Guardrail
intervention. `requests` records every `ModelRequest`, so tests can assert exactly what would
have been sent to a real model.

Before answering, the fake checks the request's shape as a real provider would read it
(`check_request_shape`): `content` a non-empty tuple of `ContentPart`s with `str` text and `bool`
flags, and every other field of its declared type. A real provider walks every block
(`bedrock.converse_arguments`, `privacy.review`), so a malformed request raises there; the fake
used to read only `fake_hints`, so one passed every test (#458). A malformed request raises
`MalformedModelRequest`, a `BaseException` and not an `Exception`, so a caller's broad
`except Exception` fallback cannot hide the caller's bug from a test.
"""

from collections.abc import Callable, Iterable

from .base import ContentPart, ModelRequest, ModelResponse


class MalformedModelRequest(BaseException):
    """A caller built a `ModelRequest` a real provider could not send. A programming error, so it
    is deliberately not an `Exception`: broad fallbacks must not turn it into a quiet fallback.
    The message names fields and types only, never request text (it may hold a child's words)."""


def _number(value: object) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _content_problems(content: object) -> list[str]:
    if not isinstance(content, tuple):
        return [f"content must be a tuple of ContentPart, not {type(content).__name__}"]
    if not content:
        return ["content must hold at least one ContentPart"]
    problems = []
    for index, part in enumerate(content):
        where = f"content[{index}]"
        if not isinstance(part, ContentPart):
            problems.append(f"{where} must be a ContentPart, not {type(part).__name__}")
            continue
        if not isinstance(part.text, str):
            problems.append(f"{where}.text must be a str, not {type(part.text).__name__}")
        for flag in ("untrusted", "guarded"):
            if not isinstance(getattr(part, flag), bool):
                problems.append(f"{where}.{flag} must be a bool")
    return problems


def check_request_shape(request: object) -> None:
    """Raises `MalformedModelRequest` naming every field a real provider could not send."""
    if not isinstance(request, ModelRequest):
        raise MalformedModelRequest(f"request must be a ModelRequest, not {type(request).__name__}")
    problems = _content_problems(request.content)
    if not isinstance(request.route, str) or not request.route:
        problems.append("route must be a non-empty str")
    if not isinstance(request.system_prompt, str):
        problems.append("system_prompt must be a str")
    if not isinstance(request.output_schema, dict):
        problems.append("output_schema must be a dict")
    if not isinstance(request.schema_name, str) or not request.schema_name:
        problems.append("schema_name must be a non-empty str")
    tokens = request.max_output_tokens
    if not isinstance(tokens, int) or isinstance(tokens, bool) or tokens < 1:
        problems.append("max_output_tokens must be a positive int")
    if not _number(request.temperature):
        problems.append("temperature must be a number")
    if not isinstance(request.fake_hints, dict):
        problems.append("fake_hints must be a dict")
    if request.deadline is not None and not _number(request.deadline):
        problems.append("deadline must be None or a number")
    if problems:
        raise MalformedModelRequest("; ".join(problems))


GUARDRAIL_BLOCK = object()

FAKE_MODEL_ID = "fake-model"


_STUDIO_OPERATIONS = {
    "addition": ("ADD", "+", lambda a, b: a + b),
    "subtraction": ("SUBTRACT", "-", lambda a, b: a - b),
    "multiplication": ("MULTIPLY", "x", lambda a, b: a * b),
}
_STUDIO_DIFFICULTY = ("EASY", "MEDIUM", "HARD")


def studio_output(hints: dict) -> dict:
    """Valid, checkable practice questions for AI Question Studio, distinct per position."""
    params = hints["params"]
    start = hints.get("offset", 0)
    questions = []
    for index in range(hints["count"]):
        n = start + index
        a, b = 2 + n % 9, 3 + n // 9
        operation, symbol, fn = _STUDIO_OPERATIONS.get(params.topic, ("", "", None))
        difficulty = _STUDIO_DIFFICULTY[n % 3]
        if fn is None:
            questions.append(
                {
                    "stem": f"Name something you can find in a garden, number {n + 1}.",
                    "difficulty": difficulty,
                    "choices": [],
                    "correctAnswer": "flower",
                    "acceptedAnswers": ["flowers"],
                    "operation": "",
                    "operands": [],
                    "hint": "Think of something that grows.",
                    "explanation": "A garden grows flowers.",
                }
            )
            continue
        answer = fn(a, b)
        choices = [
            {"id": letter, "text": str(answer + delta)}
            for letter, delta in zip("ABCD", (0, 1, -1, 2), strict=True)
        ]
        multiple = params.question_type == "MULTIPLE_CHOICE"
        questions.append(
            {
                "stem": f"What is {a} {symbol} {b}?",
                "difficulty": difficulty,
                "choices": choices if multiple else [],
                "correctAnswer": "A" if multiple else str(answer),
                "acceptedAnswers": [],
                "operation": operation,
                "operands": [a, b],
                "hint": "Count it out in groups.",
                "explanation": f"{a} {symbol} {b} makes {answer}.",
            }
        )
    return {"questions": questions}


def default_output(request: ModelRequest) -> dict:
    hints = request.fake_hints
    if hints.get("studio"):
        return studio_output(hints)
    if request.route == "quest-assembly":
        candidates = hints.get("candidateIds") or [""]
        return {"candidateId": candidates[0]}
    if request.route == "castle":
        candidates = hints.get("candidateIds") or [""]
        return {"eventId": candidates[0], "safetyDisposition": "ALLOW"}
    if request.route == "adventure" and hints.get("selectionOptions"):
        # The Dynamic Adventure Director's choice (`apps.quests.dad.ai`): the first option.
        return {"adventureSlug": hints["selectionOptions"][0], "safetyDisposition": "ALLOW"}
    if request.route == "adventure" and hints.get("pacingOptions"):
        return {"pacing": hints["pacingOptions"][0], "safetyDisposition": "ALLOW"}
    if request.route == "adventure":
        candidates = hints.get("candidateIds") or [""]
        return {"componentId": candidates[0], "safetyDisposition": "ALLOW"}
    if request.route == "npc":
        return {
            "spokenText": "Look closely and count them one by one.",
            "safetyDisposition": "ALLOW",
        }
    if request.route == "tutor":
        return {
            "spokenText": "Let's try it together, one step at a time.",
            "strategy": hints.get("strategy", "ENCOURAGE"),
            "representation": None,
            "emotion": "ENCOURAGING",
            "safetyDisposition": "ALLOW",
        }
    return {
        "spokenText": "Squawk! Let's keep exploring together.",
        "emotion": "CHEERFUL",
        "intent": hints.get("intent", "NARRATE"),
        "choices": None,
        "safetyDisposition": "ALLOW",
    }


class FakeModelClient:
    provider = "fake"
    model_id = FAKE_MODEL_ID

    def __init__(
        self,
        responses: Iterable[object] | None = None,
        *,
        respond: Callable[[ModelRequest], object] | None = None,
        guardrail_id: str = "",
        guardrail_version: str = "",
    ):
        self._scripted = list(responses or [])
        self._respond = respond
        self.guardrail_id = guardrail_id
        self.guardrail_version = guardrail_version
        self.requests: list[ModelRequest] = []

    def invoke(self, request: ModelRequest) -> ModelResponse:
        check_request_shape(request)  # before anything counts as sent
        self.requests.append(request)
        if self._scripted:
            item = self._scripted.pop(0)
        elif self._respond is not None:
            item = self._respond(request)
        else:
            item = default_output(request)
        if isinstance(item, BaseException):
            raise item
        applied = bool(self.guardrail_id)
        if item is GUARDRAIL_BLOCK:
            return ModelResponse(
                output=None,
                model_id=self.model_id,
                provider=self.provider,
                stop_reason="guardrail_intervened",
                guardrail_applied=True,
                guardrail_intervened=True,
                input_tokens=0,
                output_tokens=0,
                latency_ms=1,
            )
        return ModelResponse(
            output=item,
            model_id=self.model_id,
            provider=self.provider,
            stop_reason="end_turn",
            guardrail_applied=applied,
            input_tokens=10,
            output_tokens=20,
            latency_ms=1,
        )
