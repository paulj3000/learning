"""Tests for CAPE content import/export service (CAPE-31)."""

import uuid

import pytest
from django.contrib.contenttypes.models import ContentType

from apps.cape.services.import_export import ImportExportService
from apps.catalog.models import ContentRevision, RevisionOrigin, RevisionStatus


@pytest.fixture
def published_revision(db):
    ct = ContentType.objects.get_by_natural_key("catalog", "world")
    return ContentRevision.objects.create(
        kind="island",
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key="ie-test-island",
        number=1,
        body={"slug": "ie-test-island", "title": "Import Export Test"},
        status=RevisionStatus.PUBLISHED,
        origin=RevisionOrigin.ADMIN,
    )


@pytest.mark.django_db
class TestImportExportService:
    def test_rebuild_registry_after_import_returns_count(self, published_revision):
        svc = ImportExportService()
        count = svc.rebuild_registry_after_import()
        assert count >= 1

    def test_rebuild_registry_creates_registry_entries(self, published_revision):
        svc = ImportExportService()
        svc.rebuild_registry_after_import()
        from apps.cape.models import ContentRegistryEntry

        assert ContentRegistryEntry.objects.filter(kind="island").exists()

    def test_export_entries_for_engine_returns_list(self, published_revision):
        svc = ImportExportService()
        svc.rebuild_registry_after_import()
        entries = svc.export_entries_for_engine("catalog")
        assert isinstance(entries, list)

    def test_export_entries_for_unknown_engine_returns_empty(self):
        svc = ImportExportService()
        entries = svc.export_entries_for_engine("nonexistent-engine")
        assert entries == []

    def test_export_entries_contain_required_keys(self, published_revision):
        svc = ImportExportService()
        svc.rebuild_registry_after_import()
        entries = svc.export_entries_for_engine("catalog")
        if entries:
            entry = entries[0]
            for key in ("stable_id", "engine_id", "kind", "display_name"):
                assert key in entry

    def test_content_adoption_report_includes_all_registered_engines(self):
        svc = ImportExportService()
        report = svc.content_adoption_report()
        from apps.cape import contracts

        for reg in contracts.get_registered_engines():
            assert reg.engine_id in report

    def test_content_adoption_report_returns_dict(self):
        svc = ImportExportService()
        report = svc.content_adoption_report()
        assert isinstance(report, dict)
