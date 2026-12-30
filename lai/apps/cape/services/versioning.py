"""CAPE content versioning and comparison service (CAPE-26).

A thin layer over catalog.authoring's versioning capabilities.
ContentRevision already stores full revision history (number, body,
based_on, origin, submitted_at, etc.).  This service exposes:

- Revision history for a content item.
- Side-by-side comparison of two revision bodies (structural diff).
- Lookup of a revision at a specific version number.

The ContentRevision table remains the authoritative source; this service
does not duplicate data or add extra models.
"""

from __future__ import annotations

from typing import Any


def _diff_values(a: Any, b: Any, path: str = "") -> list[dict]:
    """Recursive structural diff between two JSON-compatible values.

    Returns a list of change records: {path, old, new, change_type}.
    """
    changes: list[dict] = []

    if type(a) != type(b):  # noqa: E721
        changes.append({"path": path or "$", "old": a, "new": b, "change_type": "type_changed"})
        return changes

    if isinstance(a, dict):
        all_keys = set(a) | set(b)
        for key in sorted(all_keys):
            child_path = f"{path}.{key}" if path else key
            if key not in a:
                changes.append(
                    {"path": child_path, "old": None, "new": b[key], "change_type": "added"}
                )  # noqa: E501
            elif key not in b:
                changes.append(
                    {"path": child_path, "old": a[key], "new": None, "change_type": "removed"}
                )  # noqa: E501
            else:
                changes.extend(_diff_values(a[key], b[key], child_path))
    elif isinstance(a, list):
        # List diff: positional comparison
        for i, (av, bv) in enumerate(zip(a, b, strict=False)):
            changes.extend(_diff_values(av, bv, f"{path}[{i}]"))
        for i in range(len(b), len(a)):
            changes.append(
                {"path": f"{path}[{i}]", "old": a[i], "new": None, "change_type": "removed"}
            )  # noqa: E501
        for i in range(len(a), len(b)):
            changes.append(
                {"path": f"{path}[{i}]", "old": None, "new": b[i], "change_type": "added"}
            )  # noqa: E501
    else:
        if a != b:
            changes.append({"path": path or "$", "old": a, "new": b, "change_type": "changed"})

    return changes


class VersioningService:
    """CAPE content versioning and comparison (CAPE-26).

    Wraps catalog.authoring versioning functions; never owns data.
    """

    def list_revisions(self, row):
        """Return all ContentRevisions for a content row, most recent first."""
        from apps.catalog import authoring as _authoring

        return list(_authoring.revisions_for(row))

    def get_revision_at_version(self, row, version_number: int):
        """Return the ContentRevision at a specific version number, or None."""
        from django.contrib.contenttypes.models import ContentType

        from apps.catalog.models import ContentRevision

        ct = ContentType.objects.get_for_model(type(row))
        return ContentRevision.objects.filter(
            content_type=ct,
            object_id=str(row.pk),
            number=version_number,
        ).first()

    def compare_revisions(self, revision_a, revision_b) -> dict:
        """Return a structural diff between two ContentRevision bodies.

        Returns:
          {
            "from_version": int,
            "to_version": int,
            "changes": [{path, old, new, change_type}, ...],
            "change_count": int,
          }
        """
        changes = _diff_values(revision_a.body or {}, revision_b.body or {})
        return {
            "from_version": revision_a.number,
            "to_version": revision_b.number,
            "changes": changes,
            "change_count": len(changes),
        }

    def revision_summary(self, row) -> dict:
        """High-level summary: how many revisions, latest version, current status."""
        revisions = self.list_revisions(row)
        if not revisions:
            return {"total": 0, "latest_version": None, "current_status": None}
        latest = revisions[0]
        return {
            "total": len(revisions),
            "latest_version": latest.number,
            "current_status": latest.status,
        }
