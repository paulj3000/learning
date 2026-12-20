"""CAPE content registry service (CAPE-03).

Maintains ContentRegistryEntry rows that index all authorable content
across all registered engines. These rows are updated whenever a revision
is published (via signal or explicit call) and can be rebuilt on demand
with `cape_refresh_registry`.
"""

from __future__ import annotations

from apps.catalog.models import ContentRevision, RevisionStatus


def _stable_id(engine_id: str, kind: str, record_key: str) -> str:
    return f"{engine_id}/{kind}/{record_key}"


def _registry_status_for(revision: ContentRevision):
    from apps.cape.models import RegistryStatus

    mapping = {
        RevisionStatus.DRAFT: RegistryStatus.DRAFT,
        RevisionStatus.SUBMITTED: RegistryStatus.IN_REVIEW,
        RevisionStatus.REJECTED: RegistryStatus.DRAFT,
        RevisionStatus.PUBLISHED: RegistryStatus.PUBLISHED,
        RevisionStatus.SUPERSEDED: RegistryStatus.PUBLISHED,
        RevisionStatus.DISCARDED: RegistryStatus.ARCHIVED,
    }
    return mapping.get(revision.status, RegistryStatus.DRAFT)


class RegistryService:
    """CAPE content registry (CAPE-03)."""

    def index_revision(self, revision: ContentRevision, *, user=None):
        """Create or update a ContentRegistryEntry for a ContentRevision."""
        from apps.cape.models import ContentRegistryEntry, RegistryStatus

        engine_id = revision.kind if "/" not in revision.kind else revision.kind.split("/")[0]
        kind = revision.kind
        record_key = revision.record_key
        sid = _stable_id(engine_id, kind, record_key)

        entry, _ = ContentRegistryEntry.objects.get_or_create(
            stable_id=sid,
            defaults={
                "engine_id": engine_id,
                "kind": kind,
                "display_name": str(revision.record_key),
                "content_type": revision.content_type,
                "object_id": revision.object_id,
            },
        )

        updates: dict = {
            "last_modified_by": user,
            "publication_status": _registry_status_for(revision),
        }

        if revision.status == RevisionStatus.DRAFT:
            updates["last_draft_revision"] = revision
        elif revision.status == RevisionStatus.PUBLISHED:
            updates["published_revision"] = revision
            updates["publication_status"] = RegistryStatus.PUBLISHED

        for key, value in updates.items():
            setattr(entry, key, value)
        entry.save()
        return entry

    def get_entry(self, stable_id: str):
        from apps.cape.models import ContentRegistryEntry

        try:
            return ContentRegistryEntry.objects.get(stable_id=stable_id)
        except ContentRegistryEntry.DoesNotExist:
            return None

    def list_drafts(self):
        from apps.cape.models import ContentRegistryEntry, RegistryStatus

        return ContentRegistryEntry.objects.filter(
            publication_status__in=[RegistryStatus.DRAFT, RegistryStatus.IN_REVIEW]
        )

    def list_by_status(self, status: str):
        from apps.cape.models import ContentRegistryEntry

        return ContentRegistryEntry.objects.filter(publication_status=status)

    def refresh_from_catalog(self) -> int:
        """Scan all ContentRevisions and ensure registry entries exist.

        Returns the number of entries created or updated.
        """
        count = 0
        for revision in ContentRevision.objects.all().order_by("kind", "record_key", "-number"):
            self.index_revision(revision)
            count += 1
        return count
