"""Reuse of safe, validated model replies across turns (LAI-AI-17; docs/AI_COST_CONTROLS.md).

Only a reply to a request that holds **no child data** is ever reused, so a reply can never carry
one child's information to another. The pipeline enforces this, whatever a route asks for:

1. the route opts in (`TurnSpec.cacheable`): today only the Castle Director and the Adventure
   Director, whose prompts are age band plus published catalog ids and tags;
2. the context came from the published catalog alone (`DJANGO_CATALOG`);
3. there is no client-supplied text at all (`untrusted_context` empty);
4. the serialized request does not contain the child's id or the session id;
5. the deploy setting `LAI_AI_RESPONSE_CACHE_ENABLED` is on (off by default) and the runtime
   switch `AIServiceControl.response_cache_enabled` is on.

The key is a SHA-256 over everything that shapes the reply: route, prompt version, the exact
system prompt and message parts, output schema, token and temperature limits, provider, model,
Guardrail id and version, and the kill-switch row's generation. Identical keys mean an identical
request, so the age band, the candidates and the Guardrail version are always the same. Any
save of the kill-switch row changes the generation and invalidates every entry everywhere.

Only a reply that passed every check (contract, output policy, disposition ALLOW) is stored, and
a hit is re-validated through the same checks before it is served; a hit that fails is evicted
and the turn goes to the model as usual. Entries live in process memory only (bounded LRU with a
TTL): no model text is written to a shared store or to disk, so the audit tables' "no text"
rule is unchanged. The kill switch, a disabled route and `LAI_AI_PROVIDER=disabled` also stop
cached replies.
"""

import copy
import hashlib
import json
import threading
import time
from collections import OrderedDict

from .. import cost_settings
from ..models import ContextSource

_entries: "OrderedDict[str, tuple[float, dict]]" = OrderedDict()
_lock = threading.Lock()


def eligible(spec, child) -> bool:
    if not getattr(spec, "cacheable", False):
        return False
    if spec.context_source != ContextSource.DJANGO_CATALOG:
        return False
    return not any(spec.untrusted_context.values())


def key_for(spec, request, client, generation: str, child) -> str | None:
    """The cache key, or None when the request must not be shared."""
    payload = json.dumps(
        {
            "route": spec.route_name,
            "persona": spec.persona.version,
            "schemaVersion": spec.output_schema_version,
            "schemaName": request.schema_name,
            "schema": request.output_schema,
            "system": request.system_prompt,
            "content": [[part.text, part.untrusted, part.guarded] for part in request.content],
            "maxTokens": request.max_output_tokens,
            "temperature": request.temperature,
            "provider": client.provider,
            "model": client.model_id,
            "guardrail": [client.guardrail_id, client.guardrail_version],
            "generation": generation,
        },
        ensure_ascii=False,
        sort_keys=True,
        default=str,
    )
    # Defence in depth behind `eligible`: an identifier of this child or session in the request
    # means the request is about this child, so its reply is never shared.
    for private in (str(getattr(child, "pk", "")), spec.session_id):
        if private and private in payload:
            return None
    return hashlib.sha256(payload.encode()).hexdigest()


def get(key: str, now: float | None = None) -> dict | None:
    now = time.monotonic() if now is None else now
    with _lock:
        entry = _entries.get(key)
        if entry is None:
            return None
        expires, output = entry
        if now >= expires:
            del _entries[key]
            return None
        _entries.move_to_end(key)
        return copy.deepcopy(output)


def put(key: str, output: dict, now: float | None = None) -> None:
    now = time.monotonic() if now is None else now
    ttl = cost_settings.get("LAI_AI_RESPONSE_CACHE_TTL_SECONDS")
    limit = cost_settings.get("LAI_AI_RESPONSE_CACHE_MAX_ENTRIES")
    with _lock:
        _entries[key] = (now + ttl, copy.deepcopy(output))
        _entries.move_to_end(key)
        while len(_entries) > limit:
            _entries.popitem(last=False)


def evict(key: str) -> None:
    with _lock:
        _entries.pop(key, None)


def clear() -> None:
    with _lock:
        _entries.clear()


def size() -> int:
    with _lock:
        return len(_entries)
