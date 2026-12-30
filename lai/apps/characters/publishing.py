"""The only writer of a CAE row's `status` (CAE publishing; ADR-097, contract sections 6, 9, 14).

CAPE's revision workflow is built on `catalog.ContentRevision`, which CAE rows do not have, so
CAE does not invent a second workflow: it keeps one small, strict state machine here and mirrors
every change into CAPE's `ContentRegistryEntry` (`cae/<kind>/<key>`), which is CAPE's index and
dependency-graph view of the same state. Admin and API actions call these functions and never
write `status` themselves.

States are CAPE's `RegistryStatus` values. Allowed moves:
    DRAFT -> IN_REVIEW (submit)          IN_REVIEW -> DRAFT (withdraw)
    IN_REVIEW -> APPROVED (approve)      APPROVED -> PUBLISHED (publish)
    PUBLISHED -> APPROVED (rollback)     APPROVED -> DRAFT (reopen, to edit and re-review)
    DRAFT/IN_REVIEW/APPROVED/PUBLISHED -> ARCHIVED (archive)
ARCHIVED is terminal. Every move except submit and withdraw needs the publish permission, and
every move into IN_REVIEW, APPROVED or PUBLISHED needs `problems()` empty and an approved rig.
A rig version is approved and archived through `approve_rig` / `archive_rig`, which only wrap
`RigVersion.approve()` and the model's archive rule and then sync CAPE.

Rollback withdraws a published row back to APPROVED, so children stop receiving it at once;
restoring an earlier look is a second publish of the earlier row (rows are keyed, not versioned).
Logs carry the stable id only, never child data.
"""

from __future__ import annotations

import logging

from django.contrib.contenttypes.models import ContentType
from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction

from .models import (
    AppearanceDefinition,
    AppearancePart,
    CaeStatusEvent,
    Outfit,
    RigVersion,
    status_change_allowed,
)
from .selection import _asset_ready
from .vocabulary import PartKind, RigStatus

logger = logging.getLogger("lai.characters")

ENGINE_ID = "cae"
PERMISSION = "characters.publish_cae_content"

KIND_IDS = {
    AppearanceDefinition: "appearance-definition",
    AppearancePart: "appearance-part",
    Outfit: "outfit",
    RigVersion: "rig-version",
}

#: (from, to) -> action name. Anything else is refused.
MOVES = {
    ("DRAFT", "IN_REVIEW"): "submit",
    ("IN_REVIEW", "DRAFT"): "withdraw",
    ("IN_REVIEW", "APPROVED"): "approve",
    ("APPROVED", "PUBLISHED"): "publish",
    ("PUBLISHED", "APPROVED"): "rollback",
    ("APPROVED", "DRAFT"): "reopen",
    ("DRAFT", "ARCHIVED"): "archive",
    ("IN_REVIEW", "ARCHIVED"): "archive",
    ("APPROVED", "ARCHIVED"): "archive",
    ("PUBLISHED", "ARCHIVED"): "archive",
}
#: Moves any editor may make; every other move needs the publish permission.
OPEN_ACTIONS = {"submit", "withdraw"}
#: Moves into these states need a clean `problems()` and an approved rig.
GUARDED_TARGETS = {"IN_REVIEW", "APPROVED", "PUBLISHED"}


class TransitionRefused(ValueError):
    """A move was not allowed. `code` is a typed, staff-readable reason."""

    def __init__(self, code: str, issues: list | None = None):
        super().__init__(code)
        self.code = code
        self.issues = issues or []


def stable_id(obj) -> str:
    return f"{ENGINE_ID}/{KIND_IDS[type(obj)]}/{_key(obj)}"


def _key(obj) -> str:
    return str(obj.pk) if isinstance(obj, RigVersion) else obj.key


def _rigs_of(obj) -> list[RigVersion]:
    if isinstance(obj, AppearancePart):
        return list(obj.rig_versions.all())
    if isinstance(obj, AppearanceDefinition):
        return [obj.rig_version] if obj.rig_version_id else []
    if isinstance(obj, Outfit):
        return [r for p in obj.parts.all() for r in p.rig_versions.all()]
    return []


def library_problems(spec: dict) -> list[dict]:
    """`clips.library_ref` must name an existing, published Asset Library asset (LAI-14)."""
    ref = (spec.get("clips") or {}).get("library_ref") if isinstance(spec, dict) else None
    if not ref:
        return []
    from apps.assets import resolver

    [entry] = resolver.resolve([(ref, ref, None)])
    if entry.get("status") == "resolved":
        return []
    return [{"code": "clip_library_unpublished", "severity": "error", "subject": str(ref)}]


def _readiness(obj, target: str) -> list[dict]:
    """Why `obj` may not move to `target` (empty: it may)."""
    issues = list(obj.problems())
    for rig in _rigs_of(obj):
        if rig.status != RigStatus.APPROVED or not rig.hash_matches():
            issues.append({"code": "rig_not_approved", "severity": "error", "subject": ""})
        else:
            issues += library_problems(rig.spec)
    if target == "PUBLISHED":
        if (
            isinstance(obj, AppearancePart)
            and obj.kind != PartKind.COLOUR
            and not _asset_ready(obj)
        ):
            issues.append({"code": "asset_not_published", "severity": "error", "subject": obj.slot})
        if isinstance(obj, Outfit):
            unpublished = obj.parts.exclude(status="PUBLISHED").values_list("slot", flat=True)
            issues += [
                {"code": "outfit_part_not_published", "severity": "error", "subject": slot}
                for slot in unpublished
            ]
    return [i for i in issues if i["severity"] == "error"]


def record(obj, from_status: str, to_status: str, user) -> None:
    """Append one audit event: who moved what from where to where, and the content hash."""
    digest = (
        obj.content_hash() if hasattr(obj, "content_hash") and callable(obj.content_hash) else ""
    )
    if isinstance(obj, RigVersion):
        digest = obj.content_hash
    CaeStatusEvent.objects.create(
        stable_id=stable_id(obj),
        from_status=from_status,
        to_status=to_status,
        actor=user if getattr(user, "pk", None) else None,
        content_hash=digest,
    )


def sync_registry(obj, *, user=None) -> None:
    """Mirror `obj`'s state into CAPE's registry entry (an index, never the source of truth)."""
    from apps.cape.models import ContentRegistryEntry

    kind = KIND_IDS[type(obj)]
    entry, _ = ContentRegistryEntry.objects.get_or_create(
        stable_id=stable_id(obj),
        defaults={"engine_id": ENGINE_ID, "kind": kind, "contract_version": "cae.v0"},
    )
    entry.display_name = getattr(obj, "display_name", "") or str(obj)
    entry.publication_status = obj.status
    entry.content_type = ContentType.objects.get_for_model(type(obj))
    entry.object_id = str(obj.pk)
    entry.last_modified_by = user if getattr(user, "pk", None) else None
    entry.save()


def _permitted(user, action: str) -> None:
    if getattr(user, "pk", None) is None:
        raise PermissionDenied("sign_in_required")
    if action not in OPEN_ACTIONS and not (user.is_superuser or user.has_perm(PERMISSION)):
        raise PermissionDenied("publish_permission_required")


def transition(obj, target: str, *, user):
    """Move `obj` to `target` if the move is allowed, guarded and permitted. Returns `obj`."""
    if type(obj) is RigVersion or type(obj) not in KIND_IDS:
        raise TransitionRefused("use_approve_rig_or_archive_rig")
    with transaction.atomic():
        current = type(obj).objects.select_for_update().get(pk=obj.pk).status
        action = MOVES.get((current, target))
        if action is None:
            raise TransitionRefused("move_not_allowed")
        _permitted(user, action)
        if target in GUARDED_TARGETS:
            issues = _readiness(obj, target)
            if issues:
                raise TransitionRefused("not_ready", issues)
        with status_change_allowed():
            type(obj).objects.filter(pk=obj.pk).update(status=target)
        obj.status = target
        record(obj, current, target, user)
        sync_registry(obj, user=user)
    logger.info("cae %s %s -> %s", action, stable_id(obj), target)
    return obj


def submit_for_review(obj, *, user):
    return transition(obj, "IN_REVIEW", user=user)


def withdraw(obj, *, user):
    return transition(obj, "DRAFT", user=user)


def approve(obj, *, user):
    return transition(obj, "APPROVED", user=user)


def publish(obj, *, user):
    return transition(obj, "PUBLISHED", user=user)


def rollback(obj, *, user):
    return transition(obj, "APPROVED", user=user)


def archive(obj, *, user):
    return transition(obj, "ARCHIVED", user=user)


def approve_rig(version: RigVersion, *, user) -> RigVersion:
    """Approve a draft rig version (validation and hash are recomputed) and sync CAPE."""
    _permitted(user, "approve")
    missing = library_problems(version.spec)
    if missing:
        raise TransitionRefused("not_ready", missing)
    try:
        version.approve()
    except ValidationError as error:
        raise TransitionRefused("not_ready", [{"code": c} for c in error.messages]) from error
    record(version, "DRAFT", "APPROVED", user)
    sync_registry(version, user=user)
    return version


def archive_rig(version: RigVersion, *, user) -> RigVersion:
    _permitted(user, "archive")
    if version.status == RigStatus.ARCHIVED:
        raise TransitionRefused("move_not_allowed")
    before = version.status
    version.status = RigStatus.ARCHIVED
    version.save()
    record(version, before, "ARCHIVED", user)
    sync_registry(version, user=user)
    return version


def revert_to(current, previous, *, user):
    """Minimal P0 rollback: withdraw the published `current` and republish `previous`.

    Both moves happen in one transaction and each leaves an audited status event, so "what was
    published when" survives. `previous` must be an APPROVED row of the same model that fills the
    same place (same slot for a part). Content is frozen once approved, so `previous` is exactly
    what reviewers approved. Needs the publish permission; a refused readiness check rolls both
    moves back. Restoring arbitrary history is the ContentRevision follow-up (ADR-097).
    """
    if type(current) is not type(previous) or type(current) not in KIND_IDS:
        raise TransitionRefused("revert_needs_same_kind")
    if current.pk == previous.pk:
        raise TransitionRefused("revert_needs_different_rows")
    if isinstance(current, AppearancePart) and current.slot != previous.slot:
        raise TransitionRefused("revert_needs_same_slot")
    with transaction.atomic():
        rollback(current, user=user)
        publish(previous, user=user)
    return previous
