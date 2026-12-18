"""CAPE content import and export service (CAPE-31).

Coordinates content import and export through the existing
catalog.importer and catalog.export systems.  CAPE's added value:

- After import: rebuilds the ContentRegistryEntry index so the CAPE
  workspace sees the newly imported content.
- Provides management-level import/export operations usable from
  the CAPE admin workspace and management commands.
- Never replaces catalog.importer or catalog.export; delegates entirely.

Authoritative import path: `manage.py load_content` (catalog.importer).
Authoritative export path: `manage.py export_content` (catalog.export).
This service wraps those for CAPE-level orchestration.
"""

from __future__ import annotations


class ImportExportService:
    """CAPE import/export coordinator (CAPE-31)."""

    def rebuild_registry_after_import(self) -> int:
        """Rebuild the CAPE content registry after a content import.

        Called after `manage.py load_content` or any bulk import operation
        to ensure ContentRegistryEntry rows reflect the new content state.
        Returns the number of entries created or updated.
        """
        from apps.cape.services.registry import RegistryService
        return RegistryService().refresh_from_catalog()

    def export_entries_for_engine(self, engine_id: str) -> list[dict]:
        """Return a list of registry-entry dicts for all published content in an engine.

        Useful for downstream tooling that needs a summary of published
        content across a specific engine without reading per-app models.
        """
        from apps.cape.models import ContentRegistryEntry, RegistryStatus

        entries = ContentRegistryEntry.objects.filter(
            engine_id=engine_id,
            publication_status=RegistryStatus.PUBLISHED,
        ).order_by("kind", "stable_id")

        return [
            {
                "stable_id": e.stable_id,
                "engine_id": e.engine_id,
                "kind": e.kind,
                "display_name": e.display_name,
                "contract_version": e.contract_version,
                "last_modified": e.last_modified.isoformat() if e.last_modified else None,
            }
            for e in entries
        ]

    def content_adoption_report(self) -> dict:
        """Summarise how many registry entries exist per engine and status.

        Used by the CAPE admin and CI tooling to audit content adoption
        across all registered engines.
        """
        from apps.cape.models import ContentRegistryEntry
        from apps.cape import contracts

        registered_engines = {r.engine_id for r in contracts.get_registered_engines()}
        report: dict[str, dict] = {}

        qs = (
            ContentRegistryEntry.objects.values("engine_id", "publication_status")
            .order_by("engine_id", "publication_status")
        )
        for row in qs:
            eid = row["engine_id"]
            status = row["publication_status"]
            if eid not in report:
                report[eid] = {}
            report[eid][status] = report[eid].get(status, 0) + 1

        # Ensure every registered engine appears even if no entries exist yet.
        for eid in registered_engines:
            if eid not in report:
                report[eid] = {}

        return report
