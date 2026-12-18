"""CAPE centralized validation service (CAPE-23).

Delegates to `apps.catalog.authoring.validate()` for catalog-managed
kinds and to any engine-registered `validation_hook` for external kinds.
Returns a structured `ValidationResult` that separates errors (block
publication) from warnings (require review) and informational findings.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

from django.utils.timezone import now

from apps.catalog.models import ContentRevision, RevisionStatus


@dataclass
class ValidationResult:
    """Structured validation result for one ContentRevision."""

    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    info: list[str] = field(default_factory=list)
    validated_at: datetime = field(default_factory=now)

    @property
    def is_publishable(self) -> bool:
        return len(self.errors) == 0

    def to_dict(self) -> dict:
        return {
            "errors": self.errors,
            "warnings": self.warnings,
            "info": self.info,
            "validated_at": self.validated_at.isoformat(),
            "is_publishable": self.is_publishable,
        }


class CapeValidationService:
    """Centralized validation coordinator (CAPE-23).

    Calls the existing per-kind `validate()` from catalog.authoring when
    available, plus any engine-registered hook. Never writes to the DB.
    """

    def validate_revision(self, revision: ContentRevision) -> ValidationResult:
        result = ValidationResult()

        # 1. Use stored validation_report if the revision already has one.
        stored = revision.validation_report
        if stored:
            result.errors.extend(stored.get("errors", []))
            result.warnings.extend(stored.get("warnings", []))
            result.info.extend(stored.get("info", []))
            # Always re-run if draft (may have changed since last check)
            if revision.status != RevisionStatus.DRAFT:
                return result

        # 2. Run catalog authoring validator for catalog-managed kinds.
        try:
            from apps.catalog import authoring as _authoring

            problems = _authoring.validate(
                _authoring.row_of(revision), revision.body
            )
            result.errors.extend(problems)
        except Exception as exc:  # noqa: BLE001
            result.warnings.append(f"Catalog validator unavailable: {exc}")

        # 3. Status-level checks.
        if revision.status not in (RevisionStatus.DRAFT, RevisionStatus.SUBMITTED):
            result.errors.append(
                f"Revision status '{revision.status}' is not publishable from CAPE."
            )

        # 4. Engine hook (from contracts registry).
        try:
            from apps.cape import contracts

            reg = contracts.get_engine(revision.kind.split("-")[0] if "/" not in revision.kind else revision.kind)
            if reg and reg.validation_hook:
                extra_errors = reg.validation_hook(revision, revision.body) or []
                result.errors.extend(extra_errors)
        except Exception as exc:  # noqa: BLE001
            result.info.append(f"Engine validation hook skipped: {exc}")

        return result

    def validate_batch(self, batch) -> dict:
        """Validate all revisions in a PublicationBatch.

        Returns a dict keyed by PublicationBatchItem.id -> ValidationResult.
        """
        from apps.cape.models import BatchItemStatus

        results: dict = {}
        for item in batch.items.select_related("revision").all():
            vr = self.validate_revision(item.revision)
            results[item.id] = vr
        return results

    def can_publish(self, revision: ContentRevision) -> tuple[bool, list[str]]:
        """Return (True, []) if revision is publishable."""
        vr = self.validate_revision(revision)
        return vr.is_publishable, vr.errors
