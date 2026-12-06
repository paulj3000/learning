"""Publish orchestrator ticket statuses to S3 for the ticket status dashboard.

Copy this file next to ``orchestrator.py`` (or import it) and call ``publish_statuses``
after each state change. It writes:

    <prefix>status/index.json            one entry per ticket (what the dashboard lists)
    <prefix>status/tickets/<ID>.<ext>    optional per-ticket documents (report JSON, markdown, log)

The dashboard is a static site in the same bucket/prefix and reads ``status/index.json``
relative to its own URL. Only ``build_index`` and ``ticket_detail_key`` are pure; the
upload goes through a boto3 S3 client, created lazily so the module imports without boto3.

Never put secrets, child data or raw environment dumps in a status entry or document:
the bucket is readable by whoever can open the dashboard. Pass text through your existing
``safe_error`` redaction first.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable, Mapping
from datetime import UTC, datetime
from typing import Any, Protocol

SCHEMA_VERSION = 1
NO_CACHE = "no-cache, max-age=0"
_SAFE_ID = re.compile(r"[^A-Za-z0-9._-]+")

_CONTENT_TYPES = {
    "json": "application/json; charset=utf-8",
    "md": "text/markdown; charset=utf-8",
    "txt": "text/plain; charset=utf-8",
    "log": "text/plain; charset=utf-8",
}

# Index fields the dashboard understands. Anything else is kept and shown under
# "Raw index entry" on the ticket page.
KNOWN_FIELDS = (
    "id", "title", "status", "agent", "branch", "worktree", "baseline_sha", "commit",
    "pr_url", "trello_url", "started_at", "updated_at", "summary", "detail_path", "history",
)


class S3Client(Protocol):
    def put_object(self, **kwargs: Any) -> Any: ...


def _iso(value: Any) -> Any:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=UTC)
        return value.astimezone(UTC).isoformat().replace("+00:00", "Z")
    return value


def safe_ticket_id(ticket_id: str) -> str:
    """A file-name-safe form of the ticket id (``LAI-2201`` stays ``LAI-2201``)."""
    cleaned = _SAFE_ID.sub("_", ticket_id.strip()).strip("._")
    if not cleaned:
        raise ValueError("ticket id is empty after sanitizing")
    return cleaned


def ticket_detail_key(ticket_id: str, extension: str = "json") -> str:
    """Path of a ticket document relative to the ``status/`` folder."""
    ext = extension.lower().lstrip(".")
    if ext not in _CONTENT_TYPES:
        raise ValueError(f"unsupported detail extension: {extension!r}")
    return f"tickets/{safe_ticket_id(ticket_id)}.{ext}"


def build_index(
    tickets: Iterable[Mapping[str, Any]],
    *,
    source: str = "lai-wsl-orchestrator",
    now: datetime | None = None,
) -> dict[str, Any]:
    """Build the ``status/index.json`` document from orchestrator job records.

    Each record needs ``id`` and ``status``; every other field is optional.
    Datetimes become ISO 8601 UTC strings. Duplicate ids keep the last record.
    """
    by_id: dict[str, dict[str, Any]] = {}
    for record in tickets:
        ticket_id = str(record.get("id") or "").strip()
        if not ticket_id:
            raise ValueError("every ticket needs an id")
        entry = {key: _iso(value) for key, value in record.items() if value is not None}
        entry["id"] = ticket_id
        entry["status"] = str(record.get("status") or "UNKNOWN")
        if "history" in entry:
            entry["history"] = [
                {k: _iso(v) for k, v in item.items() if v is not None} for item in entry["history"]
            ]
        by_id[ticket_id] = entry

    return {
        "schema": SCHEMA_VERSION,
        "generated_at": _iso(now or datetime.now(UTC)),
        "source": source,
        "tickets": list(by_id.values()),
    }


def _put(client: S3Client, bucket: str, key: str, body: str, content_type: str) -> None:
    client.put_object(
        Bucket=bucket,
        Key=key,
        Body=body.encode("utf-8"),
        ContentType=content_type,
        CacheControl=NO_CACHE,
    )


def publish_statuses(
    bucket: str,
    tickets: Iterable[Mapping[str, Any]],
    *,
    details: Mapping[str, tuple[str, str | Mapping[str, Any]]] | None = None,
    prefix: str = "",
    source: str = "lai-wsl-orchestrator",
    client: S3Client | None = None,
) -> dict[str, Any]:
    """Upload ticket documents, then the index (so the index never points at a missing file).

    ``details`` maps ticket id -> (extension, content); a mapping is written as JSON and a
    string as-is. A ticket with a detail document gets ``detail_path`` set automatically.
    Returns the index that was written.
    """
    if client is None:
        import boto3  # imported lazily: only needed for a real upload

        client = boto3.client("s3")

    base = f"{prefix.strip('/')}/status/" if prefix.strip("/") else "status/"
    records = [dict(t) for t in tickets]
    detail_paths: dict[str, str] = {}

    for ticket_id, (extension, content) in (details or {}).items():
        rel = ticket_detail_key(ticket_id, extension)
        body = content if isinstance(content, str) else json.dumps(content, indent=2, default=str)
        _put(client, bucket, base + rel, body, _CONTENT_TYPES[rel.rsplit(".", 1)[1]])
        detail_paths[ticket_id] = rel

    for record in records:
        rel = detail_paths.get(str(record.get("id", "")).strip())
        if rel:
            record["detail_path"] = rel

    index = build_index(records, source=source)
    _put(client, bucket, base + "index.json", json.dumps(index, indent=2, default=str), _CONTENT_TYPES["json"])
    return index
