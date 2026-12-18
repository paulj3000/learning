"""CAPE review and approval workflow service (CAPE-27).

A thin coordination layer over catalog.authoring's review workflow
(submit → reject/withdraw → reopen → publish). CAPE's added value:

- Updates ContentRegistryEntry publication_status after each transition.
- Provides a single entry point for the cross-engine review workflow,
  so the CAPE workspace can expose review actions without each consumer
  importing catalog.authoring directly.
- Never duplicates the actual lifecycle logic, which remains in
  catalog.authoring (ADR-047).
"""

from __future__ import annotations

from apps.catalog.models import ContentRevision


class ReviewWorkflowService:
    """CAPE review workflow coordinator (CAPE-27).

    All lifecycle transitions delegate to catalog.authoring.  The service
    updates the ContentRegistryEntry registry status after each transition
    so the CAPE workspace stays in sync.
    """

    def _sync_registry(self, revision: ContentRevision) -> None:
        """Update ContentRegistryEntry for revision's record after a transition."""
        try:
            from apps.cape.services.registry import RegistryService
            RegistryService().index_revision(revision)
        except Exception:  # noqa: BLE001
            pass  # registry sync failure must never block the authoring transition

    def submit_for_review(self, revision: ContentRevision, *, user) -> ContentRevision:
        """Submit a draft revision for approval (DRAFT → SUBMITTED)."""
        from apps.catalog import authoring as _authoring
        result = _authoring.submit(revision, user=user)
        self._sync_registry(result)
        return result

    def withdraw_submission(self, revision: ContentRevision, *, user) -> ContentRevision:
        """Withdraw a submitted revision back to draft (SUBMITTED → DRAFT)."""
        from apps.catalog import authoring as _authoring
        result = _authoring.withdraw(revision, user=user)
        self._sync_registry(result)
        return result

    def reject_revision(
        self, revision: ContentRevision, *, user, reason: str
    ) -> ContentRevision:
        """Return a submitted revision with a reason (SUBMITTED → REJECTED)."""
        from apps.catalog import authoring as _authoring
        result = _authoring.reject(revision, user=user, reason=reason)
        self._sync_registry(result)
        return result

    def reopen_revision(self, revision: ContentRevision, *, user) -> ContentRevision:
        """Reopen a rejected revision for editing (REJECTED → DRAFT)."""
        from apps.catalog import authoring as _authoring
        result = _authoring.reopen(revision, user=user)
        self._sync_registry(result)
        return result

    def approve_and_publish(self, revision: ContentRevision, *, user) -> ContentRevision:
        """Approve and publish a submitted revision (SUBMITTED → PUBLISHED).

        With independent_approval_required() on, only a submitted revision
        may be published and not by the person who submitted it. That check
        is enforced inside catalog.authoring.publish().
        """
        from apps.catalog import authoring as _authoring
        result = _authoring.publish(revision, user=user)
        self._sync_registry(result)
        return result
