"""Rules that a database constraint cannot express. Views must call these, not the ORM directly.

Ownership guarantee: a child profile is only ever fetched through a parent. An id that does not
exist and an id that belongs to someone else are indistinguishable to the caller.
"""

from uuid import UUID

from django.db import transaction
from django.db.models import Exists, OuterRef

from .models import (
    MAX_CHILD_PROFILES,
    ChildPhoto,
    ChildPhotoStatus,
    ChildProfile,
    ParentAccount,
)


class ChildProfileNotFound(Exception):
    """Raised for a missing id and for another parent's id alike (no enumeration)."""


class ChildProfileLimitReached(Exception):
    """The parent already has the maximum number of child profiles."""


def list_child_profiles(parent: ParentAccount):
    current_photo = ChildPhoto.objects.filter(child=OuterRef("pk"), status=ChildPhotoStatus.CURRENT)
    return (
        ChildProfile.objects.owned_by(parent)
        .annotate(has_photo=Exists(current_photo))
        .order_by("created_at", "id")
    )


def get_owned_child_profile(parent: ParentAccount, child_id) -> ChildProfile:
    try:
        child_uuid = child_id if isinstance(child_id, UUID) else UUID(str(child_id))
    except ValueError:
        raise ChildProfileNotFound from None
    try:
        return ChildProfile.objects.owned_by(parent).get(pk=child_uuid)
    except ChildProfile.DoesNotExist:
        raise ChildProfileNotFound from None


def lock_owned_child_profile(parent: ParentAccount, child_id) -> ChildProfile:
    """The parent's child, row-locked until the caller's transaction ends (photo changes).

    Must run inside `transaction.atomic()`. Raises `ChildProfileNotFound` like the reads above.
    """
    try:
        child_uuid = child_id if isinstance(child_id, UUID) else UUID(str(child_id))
        return ChildProfile.objects.owned_by(parent).select_for_update().get(pk=child_uuid)
    except (ValueError, ChildProfile.DoesNotExist):
        raise ChildProfileNotFound from None


def create_child_profile(parent: ParentAccount, **fields) -> ChildProfile:
    """Validate and create a profile, enforcing the three-profile cap.

    The cap counts every profile, active or not, as the current app does
    (`childProfiles.length < MAX_CHILD_PROFILES`). The parent row is locked for the check so two
    concurrent requests cannot both pass it. Callers must not pass `parent`, `id` or timestamps
    in `fields`.
    """
    with transaction.atomic():
        locked = ParentAccount.objects.select_for_update().get(pk=parent.pk)
        if ChildProfile.objects.owned_by(locked).count() >= MAX_CHILD_PROFILES:
            raise ChildProfileLimitReached
        child = ChildProfile(parent=locked, **fields)
        child.full_clean()
        child.save()
        return child


def update_child_profile(parent: ParentAccount, child_id, **fields) -> ChildProfile:
    """Validate and apply a parent's edit to their own child, under a row lock.

    The child is resolved through `parent` again (a foreign or unknown id is
    `ChildProfileNotFound`). `fields` are model field names from the closed request serializer;
    ownership, ids, the photo path and timestamps can never be among them.
    """
    allowed = {
        "nickname",
        "age_band",
        "avatar_key",
        "interests",
        "reading_mode",
        "active",
        "ai_enabled",
    }
    if set(fields) - allowed:
        raise ValueError("Only profile settings can be changed.")
    with transaction.atomic():
        try:
            child_uuid = child_id if isinstance(child_id, UUID) else UUID(str(child_id))
            child = ChildProfile.objects.owned_by(parent).select_for_update().get(pk=child_uuid)
        except (ValueError, ChildProfile.DoesNotExist):
            raise ChildProfileNotFound from None
        deactivating = child.active and fields.get("active") is False
        for name, value in fields.items():
            setattr(child, name, value)
        child.full_clean()
        child.save()
        if deactivating:
            # A protective change ends the child's own sign-in sessions and remembered devices
            # at once (ADR-075), so turning the profile back on never revives an old one.
            from . import child_auth

            child_auth.end_sessions_of(child)
        return child


def provision_parent_account(cognito_sub: str) -> tuple[ParentAccount, bool]:
    """Create the account for a verified Cognito `sub` if absent. Returns (account, created).

    Race-safe: `cognito_sub` is unique and `get_or_create` retries after an IntegrityError, so
    concurrent first requests produce exactly one row. Never rewrites an existing account.
    Callers must pass a `sub` taken from a verified token.
    """
    if not cognito_sub or not cognito_sub.strip():
        raise ValueError("cognito_sub is required")
    return ParentAccount.objects.get_or_create(cognito_sub=cognito_sub)


def update_parent_profile(parent: ParentAccount, **fields) -> ParentAccount:
    """Apply a parent's edit to their own profile (`display_name`, `timezone` only).

    `parent` is always the authenticated account; there is no id to choose another one. The
    identity mapping (`cognito_sub`), activation and admin flags are never among `fields`.
    """
    if set(fields) - {"display_name", "timezone"}:
        raise ValueError("Only the display name and time zone can be changed.")
    with transaction.atomic():
        account = ParentAccount.objects.select_for_update().get(pk=parent.pk)
        for name, value in fields.items():
            setattr(account, name, value)
        account.full_clean(exclude=["password"])
        account.save(update_fields=[*fields, "updated_at"])
        return account


# --- Amplify profile import (LAI-CHILD-001; amplify_import.py,
# docs/platform/AMPLIFY_PROFILE_IMPORT.md)
# The only cross-family lookup in this module: the import must see whether an Amplify id is
# already taken by *any* parent, so that it reports a conflict instead of creating a duplicate.
# Never call these from a view.


def child_profile_for_import(child_id) -> ChildProfile | None:
    """The Django row with this id, whoever owns it, or None. Import planning only."""
    return ChildProfile.objects.filter(pk=child_id).first()


def child_profiles_for_import(parent: ParentAccount) -> list[ChildProfile]:
    return list(ChildProfile.objects.owned_by(parent))


def import_child_profile(parent: ParentAccount, child_id, created_at, **fields) -> ChildProfile:
    """Create one imported child with its Amplify id and creation time, under the parent lock.

    The same validation and three-profile cap as `create_child_profile`. Raises
    `ChildProfileLimitReached` or Django `ValidationError`; never updates an existing row.
    """
    with transaction.atomic():
        locked = ParentAccount.objects.select_for_update().get(pk=parent.pk)
        if ChildProfile.objects.owned_by(locked).count() >= MAX_CHILD_PROFILES:
            raise ChildProfileLimitReached
        child = ChildProfile(id=child_id, parent=locked, created_at=created_at, **fields)
        child.full_clean(validate_unique=False)
        child.save(force_insert=True)
        return child


# --- System jobs (GE-090-D1) -------------------------------------------------------------------
# Cross-family by design, like the import lookups above: these serve operator management commands
# and background jobs that act for the platform, never for a request, so no parent is involved.
# Never call them from a view, serializer, API or URL module (test_tenant_isolation enforces it).
# Callers: scoring reconcile (on-commit job and `scoring_reconcile`), `scoring_verify_projections`,
# and the castle keepsake backfill (`apps.inventory.backfill`).


def iter_child_profiles_for_system():
    """Every child profile, in primary-key order, streamed. Operator commands only."""
    return ChildProfile.objects.order_by("pk").iterator()


def iter_child_profile_ids_for_system():
    """Every child profile id, in primary-key order, streamed. Operator commands only."""
    return ChildProfile.objects.order_by("pk").values_list("pk", flat=True).iterator()


def child_profile_for_system(child_id) -> ChildProfile | None:
    """The child with this id, whoever owns it, or None. System jobs only."""
    return ChildProfile.objects.filter(pk=child_id).first()


def lock_child_profile_for_system(child_id) -> ChildProfile:
    """The child with this id, row-locked until the caller's transaction ends. System jobs only.

    Must run inside `transaction.atomic()`. Raises `ChildProfile.DoesNotExist` for an unknown id.
    """
    return ChildProfile.objects.select_for_update().get(pk=child_id)
