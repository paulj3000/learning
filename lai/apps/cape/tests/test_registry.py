"""Tests for CAPE content registry service (CAPE-03)."""

import uuid

import pytest
from django.contrib.contenttypes.models import ContentType

from apps.cape.models import ContentRegistryEntry, RegistryStatus
from apps.cape.services.registry import RegistryService
from apps.catalog.models import ContentRevision, RevisionOrigin, RevisionStatus


@pytest.fixture
def user(django_user_model):
    return django_user_model.objects.create(
        cognito_sub=str(uuid.uuid4()),
        admin_username="registry_tester",
        is_staff=True,
    )


@pytest.fixture
def draft_revision(db):
    ct = ContentType.objects.get_by_natural_key("catalog", "world")
    return ContentRevision.objects.create(
        kind="island",
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key="test-island",
        number=1,
        body={"slug": "test-island", "title": "Test Island"},
        status=RevisionStatus.DRAFT,
        origin=RevisionOrigin.ADMIN,
    )


@pytest.fixture
def published_revision(db):
    ct = ContentType.objects.get_by_natural_key("catalog", "location")
    return ContentRevision.objects.create(
        kind="place",
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key="test-place",
        number=1,
        body={"slug": "test-place", "title": "Test Place"},
        status=RevisionStatus.PUBLISHED,
        origin=RevisionOrigin.ADMIN,
    )


@pytest.mark.django_db
class TestRegistryService:
    def test_index_revision_creates_entry(self, draft_revision):
        svc = RegistryService()
        entry = svc.index_revision(draft_revision)
        assert isinstance(entry, ContentRegistryEntry)
        assert "island/test-island" in entry.stable_id

    def test_index_revision_idempotent(self, draft_revision):
        svc = RegistryService()
        entry1 = svc.index_revision(draft_revision)
        entry2 = svc.index_revision(draft_revision)
        assert entry1.pk == entry2.pk
        assert ContentRegistryEntry.objects.filter(stable_id=entry1.stable_id).count() == 1

    def test_index_draft_sets_last_draft_revision(self, draft_revision):
        svc = RegistryService()
        entry = svc.index_revision(draft_revision)
        entry.refresh_from_db()
        assert entry.last_draft_revision_id == draft_revision.pk

    def test_index_published_sets_published_revision(self, published_revision):
        svc = RegistryService()
        entry = svc.index_revision(published_revision)
        entry.refresh_from_db()
        assert entry.published_revision_id == published_revision.pk
        assert entry.publication_status == RegistryStatus.PUBLISHED

    def test_get_entry_returns_entry(self, draft_revision):
        svc = RegistryService()
        entry = svc.index_revision(draft_revision)
        found = svc.get_entry(entry.stable_id)
        assert found is not None
        assert found.pk == entry.pk

    def test_get_entry_returns_none_for_unknown(self):
        svc = RegistryService()
        assert svc.get_entry("nonexistent/kind/record") is None

    def test_list_drafts_returns_draft_entries(self, draft_revision, published_revision):
        svc = RegistryService()
        svc.index_revision(draft_revision)
        svc.index_revision(published_revision)
        drafts = list(svc.list_drafts())
        stable_ids = {e.stable_id for e in drafts}
        assert any("test-island" in s for s in stable_ids)
        assert not any("test-place" in s for s in stable_ids)

    def test_list_by_status_filters_correctly(self, published_revision):
        svc = RegistryService()
        svc.index_revision(published_revision)
        published = list(svc.list_by_status(RegistryStatus.PUBLISHED))
        assert any("test-place" in e.stable_id for e in published)
