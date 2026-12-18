"""Tests for CAPE centralized validation service (CAPE-23)."""

import uuid
from unittest.mock import patch

import pytest
from django.contrib.contenttypes.models import ContentType

from apps.catalog.models import ContentRevision, RevisionOrigin, RevisionStatus
from apps.cape.services.validation import CapeValidationService, ValidationResult


@pytest.fixture
def draft_revision(db):
    ct = ContentType.objects.get_by_natural_key("catalog", "world")
    return ContentRevision.objects.create(
        kind="island",
        content_type=ct,
        object_id=str(uuid.uuid4()),
        record_key="val-test-island",
        number=1,
        body={"slug": "val-test-island", "title": "Validation Test Island"},
        status=RevisionStatus.DRAFT,
        origin=RevisionOrigin.ADMIN,
    )


class TestValidationResult:
    def test_is_publishable_true_when_no_errors(self):
        result = ValidationResult(errors=[], warnings=["a warning"])
        assert result.is_publishable is True

    def test_is_publishable_false_when_errors(self):
        result = ValidationResult(errors=["something is wrong"])
        assert result.is_publishable is False

    def test_to_dict_contains_required_keys(self):
        result = ValidationResult(errors=["e1"], warnings=["w1"], info=["i1"])
        d = result.to_dict()
        assert "errors" in d
        assert "warnings" in d
        assert "info" in d
        assert "is_publishable" in d
        assert "validated_at" in d

    def test_to_dict_is_publishable_matches_property(self):
        result = ValidationResult(errors=[])
        assert result.to_dict()["is_publishable"] is True
        result2 = ValidationResult(errors=["err"])
        assert result2.to_dict()["is_publishable"] is False


@pytest.mark.django_db
class TestCapeValidationService:
    def test_validate_revision_returns_result(self, draft_revision):
        svc = CapeValidationService()
        result = svc.validate_revision(draft_revision)
        assert isinstance(result, ValidationResult)

    def test_can_publish_returns_tuple(self, draft_revision):
        svc = CapeValidationService()
        ok, errors = svc.can_publish(draft_revision)
        assert isinstance(ok, bool)
        assert isinstance(errors, list)

    def test_non_draft_status_adds_error(self, db):
        ct = ContentType.objects.get_by_natural_key("catalog", "world")
        rev = ContentRevision.objects.create(
            kind="island",
            content_type=ct,
            object_id=str(uuid.uuid4()),
            record_key="superseded-island",
            number=1,
            body={"slug": "superseded-island"},
            status=RevisionStatus.SUPERSEDED,
            origin=RevisionOrigin.ADMIN,
        )
        svc = CapeValidationService()
        result = svc.validate_revision(rev)
        assert not result.is_publishable

    def test_uses_stored_validation_report_for_non_draft(self, db):
        ct = ContentType.objects.get_by_natural_key("catalog", "world")
        rev = ContentRevision.objects.create(
            kind="island",
            content_type=ct,
            object_id=str(uuid.uuid4()),
            record_key="reported-island",
            number=1,
            body={"slug": "reported-island"},
            status=RevisionStatus.SUPERSEDED,
            origin=RevisionOrigin.ADMIN,
            validation_report={"errors": ["stored error"], "warnings": [], "info": []},
        )
        svc = CapeValidationService()
        result = svc.validate_revision(rev)
        assert "stored error" in result.errors
