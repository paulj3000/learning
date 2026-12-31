"""The erasure tombstone (GE-109, D6 Option A): sources a parent permanently erased.

A source is `(source_kind, source_ref)`, never an award key, so a new policy version or another
currency cannot revive it. Only hashes are stored (`models.ScoringErasure`). Reading is
`erased_hashes`; writing is `record_erasure` (called by `ledger.erase_child_scoring` under the
child-row lock) and `clear` (staff, all-or-nothing). Nothing else creates, changes or deletes it.

By design a source that can be replayed (a chest, a quest) stays erased: replaying it is still
playable but earns nothing again. The parent wording must say so when the UI exists.
"""

from __future__ import annotations

import hashlib
from collections.abc import Iterable

from django.utils import timezone

from .models import ScoringErasure

#: `AwardLedgerEntry.source_ref` is stored cut to this length, so the hash uses the same cut.
SOURCE_REF_MAX = 200


def source_hash(source_kind, source_ref: str) -> str:
    kind = getattr(source_kind, "value", source_kind)
    text = f"{kind}|{source_ref[:SOURCE_REF_MAX]}"
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def erased_hashes(child) -> frozenset[str]:
    row = ScoringErasure.objects.for_child(child).first()
    return frozenset(row.source_hashes) if row else frozenset()


def record_erasure(child, hashes: Iterable[str]) -> int:
    """Union `hashes` into the child's tombstone. Never removes one. Returns the set size.
    Call inside the child-row lock (`ledger._lock_child_scoring`)."""
    now = timezone.now()
    row = ScoringErasure.objects.for_child(child).first()
    if row is None:
        row = ScoringErasure(child=child, first_erased_at=now, erase_count=0)
    row.source_hashes = sorted(set(row.source_hashes) | set(hashes))
    row.last_erased_at = now
    row.erase_count = min(row.erase_count + 1, 32000)
    row.save()
    return len(row.source_hashes)


def clear(child) -> int:
    """Staff only (`scoring_clear_erasure`): remove the whole tombstone. Returns sources freed."""
    row = ScoringErasure.objects.for_child(child).first()
    if row is None:
        return 0
    count = len(row.source_hashes)
    row.delete()
    return count
