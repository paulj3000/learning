"""Appearance validation (CAE-03; docs/cae/CAE-CONTRACTS.md sections 6 and 8).

Pure functions over plain values, so the rules are testable without a database. They return the
same typed issues as `rigs` (`{code, severity, subject}`); a subject is a slot, a socket or a
part key, never child data or a file name.
"""

from __future__ import annotations

from .rigs import Issue, _issue
from .vocabulary import ATTACHING_SLOTS, SLOTS, SOCKETS, UNLOCK_TYPES, PartKind


def validate_unlock(rule: object) -> list[Issue]:
    """`{"type": "FREE"}` or `{"type": "ITEM"|"QUEST", "key": "<non-empty>"}`."""
    if not isinstance(rule, dict) or rule.get("type") not in UNLOCK_TYPES:
        return [_issue("unlock_invalid")]
    if rule["type"] == "FREE":
        return [] if set(rule) == {"type"} else [_issue("unlock_invalid")]
    key = rule.get("key")
    if set(rule) != {"type", "key"} or not isinstance(key, str) or not key.strip():
        return [_issue("unlock_invalid", rule["type"])]
    return []


def validate_part(
    *, slot: str, kind: str, has_asset: bool, socket: str, rig_count: int
) -> list[Issue]:
    out: list[Issue] = []
    if slot not in SLOTS:
        return [_issue("slot_unknown", str(slot))]
    if kind in (PartKind.MESH, PartKind.TEXTURE, PartKind.MATERIAL) and not has_asset:
        out.append(_issue("part_asset_missing", slot))
    if rig_count < 1:
        out.append(_issue("part_rig_missing", slot))
    allowed = ATTACHING_SLOTS.get(slot)
    if allowed is None:
        if socket:
            out.append(_issue("socket_not_allowed", slot))
    elif kind == PartKind.MESH:
        if socket not in SOCKETS:
            out.append(_issue("socket_required", slot))
        elif socket not in allowed:
            out.append(_issue("socket_not_allowed", slot))
    return out


def validate_outfit(slots: list[str]) -> list[Issue]:
    """One part per slot."""
    out: list[Issue] = []
    seen: set[str] = set()
    for slot in slots:
        if slot in seen:
            out.append(_issue("outfit_slot_duplicate", slot))
        seen.add(slot)
    return out


def validate_default_parts(default_parts: object, allowed_slots: object) -> list[Issue]:
    """`{slot: part_key}` for slots the appearance allows."""
    if not isinstance(allowed_slots, list) or not all(s in SLOTS for s in allowed_slots):
        return [_issue("allowed_slots_invalid")]
    if not isinstance(default_parts, dict) or not all(
        isinstance(v, str) and v for v in default_parts.values()
    ):
        return [_issue("default_parts_invalid")]
    return [_issue("default_slot_not_allowed", s) for s in default_parts if s not in allowed_slots]
