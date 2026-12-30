"""What a child may wear, and what they chose (CAE-04; contract sections 7, 8 and 14).

`options(child)` answers from published data only. Every gate must pass for a part to be offered:
the part is PUBLISHED, fits an APPROVED rig version whose stored hash still matches its spec (a
tampered row is refused here, the reader duty from `RigVersion.save`), the part's asset resolves
to a published version, and the unlock rule is met. A child with no composed appearance (any
identity today) gets no slots and keeps the whole model.
"""

from __future__ import annotations

from apps.assets import resolver
from apps.avatars.models import PlayerAvatar
from apps.avatars.vocabulary import AvatarStatus

from . import customization as customization_module
from .models import (
    AppearanceDefinition,
    AppearancePart,
    AvatarChangeAction,
    AvatarChangeActor,
    ChildAvatarSelection,
)
from .unlocks import UnlockContext
from .vocabulary import SLOTS, AppearanceKind, PartKind, RigStatus

PUBLISHED = "PUBLISHED"


class SelectionRefused(ValueError):
    """The chosen parts are not allowed. `code` is a typed, child-safe reason."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _appearance_for(child) -> AppearanceDefinition | None:
    avatar = (
        PlayerAvatar.objects.select_related("appearance__rig_version__rig")
        .filter(avatar_key=child.avatar_key, status=AvatarStatus.AVAILABLE)
        .first()
    )
    appearance = avatar.appearance if avatar else None
    if appearance is None or appearance.kind != AppearanceKind.COMPOSED:
        return None
    if appearance.status != PUBLISHED or appearance.rig_version is None:
        return None
    rig = appearance.rig_version
    if rig.status != RigStatus.APPROVED or not rig.hash_matches():
        return None
    return appearance


def _asset_ready(part: AppearancePart) -> bool:
    if part.kind == PartKind.COLOUR:
        return True
    if part.asset_id is None:
        return False
    asset_id = part.asset.asset_id
    number = part.asset_version.number if part.asset_version_id else None
    ref = f"{asset_id}@{number}" if number else asset_id
    [entry] = resolver.resolve([(ref, asset_id, number)])
    return entry.get("status") == "resolved"


def _offered(child, appearance: AppearanceDefinition) -> dict[str, list[AppearancePart]]:
    unlocks = UnlockContext(child)
    out: dict[str, list[AppearancePart]] = {}
    for slot in appearance.allowed_slots:
        if slot not in SLOTS:
            continue
        parts = AppearancePart.objects.filter(slot=slot, status=PUBLISHED, season="").order_by(
            "key"
        )
        for part in parts:
            if (
                part.fits(appearance.rig_version_id)
                and not part.problems()
                and _asset_ready(part)
                and unlocks.is_unlocked(part.unlock)
            ):
                out.setdefault(slot, []).append(part)
    return out


def _effective(appearance, offered, saved: dict) -> dict[str, str]:
    chosen: dict[str, str] = {}
    for slot, parts in offered.items():
        keys = [p.key for p in parts]
        pick = saved.get(slot)
        if pick not in keys:
            default = appearance.default_parts.get(slot)
            pick = default if default in keys else keys[0]
        chosen[slot] = pick
    return chosen


def options(child) -> dict:
    appearance = _appearance_for(child)
    customization = {"childMayChange": customization_module.child_may_change(child)}
    if appearance is None:
        return {"slots": [], "selection": {"parts": {}}, "customization": customization}
    offered = _offered(child, appearance)
    row = ChildAvatarSelection.objects.for_child(child).first()
    selection = _effective(appearance, offered, row.parts if row else {})
    slots = [
        {
            "slot": slot,
            "defaultKey": _effective(appearance, {slot: parts}, {})[slot],
            "options": [
                {
                    "key": p.key,
                    "label": p.display_name,
                    "locked": False,
                    "lockedHint": "",
                    "part": _preview(p),
                }
                for p in parts
            ],
        }
        for slot, parts in offered.items()
    ]
    chosen = [next(p for p in offered[slot] if p.key == key) for slot, key in selection.items()]
    return {
        "slots": slots,
        "selection": {"parts": selection},
        # The same served document as GET avatar/, for the picker's base look (parent token).
        "appearance": _document(appearance, chosen),
        "customization": customization,
    }


def save_selection(child, parts: object, actor: str = AvatarChangeActor.PARENT) -> dict:
    """Validate and save the child's choice. Raises `SelectionRefused` with a typed code."""
    if not isinstance(parts, dict) or not all(
        isinstance(k, str) and isinstance(v, str) for k, v in parts.items()
    ):
        raise SelectionRefused("selection_invalid")
    appearance = _appearance_for(child)
    if appearance is None:
        raise SelectionRefused("not_customisable")
    offered = _offered(child, appearance)
    for slot, key in parts.items():
        if slot not in offered:
            raise SelectionRefused("slot_not_offered")
        if key not in [p.key for p in offered[slot]]:
            raise SelectionRefused("option_not_available")
    row = ChildAvatarSelection.objects.for_child(child).first()
    if row is None:
        row = ChildAvatarSelection(child=child)
    row.parts = parts
    row.save()
    customization_module.record(child, actor, AvatarChangeAction.SELECT)
    return {"parts": _effective(appearance, offered, parts)}


def reset_selection(child, actor: str = AvatarChangeActor.PARENT) -> None:
    ChildAvatarSelection.objects.for_child(child).delete()
    customization_module.record(child, actor, AvatarChangeAction.RESET)


def _part_ref(part: AppearancePart) -> str | None:
    if part.asset_id is None:
        return None
    asset_id = part.asset.asset_id
    return f"{asset_id}@{part.asset_version.number}" if part.asset_version_id else asset_id


def _rig_for_runtime(rig) -> dict:
    """The approved rig version as the runtime needs it: joint map, sockets, offsets, clips."""
    spec = rig.spec
    clips = spec.get("clips", {})
    return {
        "key": rig.rig.key,
        "version": rig.version,
        "joints": spec.get("joints", {}),
        "sockets": spec.get("sockets", {}),
        "socketOffsets": spec.get("socket_offsets", {}),
        "clips": {
            "required": clips.get("required", []),
            "optional": clips.get("optional", []),
            "names": clips.get("names", {}),
            "libraryRef": clips.get("library_ref"),
        },
    }


def _entry(part: AppearancePart) -> dict:
    return {
        "slot": part.slot,
        "key": part.key,
        "kind": part.kind,
        "ref": _part_ref(part),
        "colour": part.colour or None,
        "socket": part.socket or None,
    }


def _preview(part: AppearancePart) -> dict:
    """What the picker needs to draw an unsaved choice: the served part without slot and key.

    Read-only. Offered options are already published, unlocked and ready, so no locked
    part's data is ever sent.
    """
    entry = _entry(part)
    return {k: entry[k] for k in ("kind", "ref", "colour", "socket")}


def _document(appearance: AppearanceDefinition, parts: list[AppearancePart]) -> dict:
    rig = appearance.rig_version
    return {
        "key": appearance.key,
        "rig": _rig_for_runtime(rig),
        "baseRef": appearance.base_asset.asset_id if appearance.base_asset_id else None,
        "parts": [_entry(p) for p in parts],
    }


def resolved(child) -> dict | None:
    """What the runtime draws for this child, or None (draw the whole model as before).

    Names the rig version, the base model and one entry per chosen part with its asset reference
    (loaded through the asset resolver like every model) and its socket. Only offered parts can
    appear, so everything here already passed every gate in `options`.
    """
    appearance = _appearance_for(child)
    if appearance is None:
        return None
    offered = _offered(child, appearance)
    row = ChildAvatarSelection.objects.for_child(child).first()
    chosen = _effective(appearance, offered, row.parts if row else {})
    parts = [next(p for p in offered[slot] if p.key == key) for slot, key in chosen.items()]
    return _document(appearance, parts)


def resolved_default(appearance: AppearanceDefinition | None) -> dict | None:
    """The look of an NPC variant: the appearance's default parts, free parts only.

    Same gates as a child's options (published appearance, approved rig whose hash matches, a
    published part that fits, asset ready), and no child exists, so a part with an unlock rule is
    never used. None means the variant keeps drawing its whole model (back-compat).
    """
    if (
        appearance is None
        or appearance.kind != AppearanceKind.COMPOSED
        or appearance.status != PUBLISHED
        or appearance.rig_version is None
    ):
        return None
    rig = appearance.rig_version
    if rig.status != RigStatus.APPROVED or not rig.hash_matches():
        return None
    parts = []
    for slot, key in sorted(appearance.default_parts.items()):
        part = AppearancePart.objects.filter(
            key=key, slot=slot, status=PUBLISHED, season=""
        ).first()
        if (
            part is not None
            and part.unlock.get("type") == "FREE"
            and part.fits(rig.pk)
            and not part.problems()
            and _asset_ready(part)
        ):
            parts.append(part)
    return _document(appearance, parts)
