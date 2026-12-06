"""Unit tests for the S3 status publisher (no AWS: a fake client records uploads)."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

import pytest

from s3_status import build_index, publish_statuses, safe_ticket_id, ticket_detail_key


class FakeS3:
    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []

    def put_object(self, **kwargs: Any) -> None:
        self.calls.append(kwargs)


NOW = datetime(2026, 12, 6, 0, 40, tzinfo=UTC)


def test_build_index_serializes_datetimes_and_drops_none() -> None:
    index = build_index(
        [{"id": "LAI-1", "status": "RUNNING", "updated_at": NOW, "agent": None,
          "history": [{"at": NOW, "status": "QUEUED", "note": None}]}],
        now=NOW,
    )
    assert index["schema"] == 1
    assert index["generated_at"] == "2026-12-06T00:40:00Z"
    entry = index["tickets"][0]
    assert entry == {
        "id": "LAI-1",
        "status": "RUNNING",
        "updated_at": "2026-12-06T00:40:00Z",
        "history": [{"at": "2026-12-06T00:40:00Z", "status": "QUEUED"}],
    }


def test_build_index_requires_ids_and_dedupes() -> None:
    with pytest.raises(ValueError):
        build_index([{"status": "RUNNING"}])
    index = build_index([{"id": "A", "status": "QUEUED"}, {"id": "A", "status": "RUNNING"}], now=NOW)
    assert [t["status"] for t in index["tickets"]] == ["RUNNING"]


def test_detail_keys_are_safe() -> None:
    assert ticket_detail_key("LAI-2201", "md") == "tickets/LAI-2201.md"
    assert safe_ticket_id("../../etc/passwd") == "etc_passwd"
    with pytest.raises(ValueError):
        ticket_detail_key("LAI-1", "html")


def test_publish_writes_details_before_index_with_no_cache() -> None:
    s3 = FakeS3()
    index = publish_statuses(
        "my-bucket",
        [{"id": "LAI-1", "status": "REVIEW"}, {"id": "LAI-2", "status": "QUEUED"}],
        details={"LAI-1": ("json", {"status": "IMPLEMENTED"})},
        prefix="dash/",
        client=s3,
    )
    keys = [c["Key"] for c in s3.calls]
    assert keys == ["dash/status/tickets/LAI-1.json", "dash/status/index.json"]
    assert all(c["Bucket"] == "my-bucket" and c["CacheControl"].startswith("no-cache") for c in s3.calls)
    assert s3.calls[1]["ContentType"].startswith("application/json")
    written = json.loads(s3.calls[1]["Body"])
    assert written == index
    assert index["tickets"][0]["detail_path"] == "tickets/LAI-1.json"
    assert "detail_path" not in index["tickets"][1]


def test_publish_without_prefix_uses_status_root() -> None:
    s3 = FakeS3()
    publish_statuses("b", [{"id": "X", "status": "DONE"}], client=s3)
    assert s3.calls[0]["Key"] == "status/index.json"
