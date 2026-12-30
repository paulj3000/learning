"""The parent's per-child switch for avatar customisation, and the audit of who changed a look.

`ChildProfile.avatar_customization_enabled` is off by default (ADR-097, owner decision
2026-12-30). When it is on, the child's own session may read the options and change or reset
their selection; a parent can always do both. Nothing here touches scoring or difficulty.
"""

from .models import AvatarChangeAction, AvatarChangeActor, AvatarChangeEvent


def child_may_change(child) -> bool:
    return bool(child.avatar_customization_enabled)


def record(child, actor: str, action: str) -> None:
    AvatarChangeEvent.objects.create(child=child, actor=actor, action=action)


def set_child_may_change(child, enabled: bool) -> bool:
    child.avatar_customization_enabled = enabled
    child.save(update_fields=["avatar_customization_enabled", "updated_at"])
    record(
        child,
        AvatarChangeActor.PARENT,
        AvatarChangeAction.SWITCH_ON if enabled else AvatarChangeAction.SWITCH_OFF,
    )
    return enabled
