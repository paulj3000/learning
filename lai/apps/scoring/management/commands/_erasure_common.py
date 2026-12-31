"""Shared checks for the staff erasure commands (GE-109). Counts only; never a child id or name."""

import uuid

from django.contrib.auth import get_user_model
from django.core.management.base import CommandError

from apps.users.services import child_profile_for_system


def require_superuser(staff: str) -> None:
    user = get_user_model().objects.filter(admin_username=staff).first()
    if user is None or not (user.is_active and user.is_superuser):
        raise CommandError("This needs an active superuser (--staff).")


def require_reason(reason: str) -> str:
    reason = (reason or "").strip()
    if not reason:
        raise CommandError("A reason is required (staff text, no child details).")
    return reason


def load_child(child_id: str):
    try:
        uuid.UUID(child_id)
    except ValueError:
        raise CommandError("The child id must be a child profile UUID.") from None
    child = child_profile_for_system(child_id)
    if child is None:
        raise CommandError("No such child profile.")
    return child
