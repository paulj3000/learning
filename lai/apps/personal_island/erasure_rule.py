"""The single switch for decision D6 (erasure), docs/design/my-living-island/CONTRACTS.md.

A selection row records only the child's cosmetic choice (a slot id, a variant key and a revision);
it never holds the source of eligibility. What happens to it when its slot stops being eligible
(for example because the source records were erased) is this one function, called from the
snapshot and from `choose()`. Pending the owner's D6 answer the row survives: the slot reads
`undeveloped`, and a source earned again shows the old choice again. Answering D6 the other way
changes `SELECTION_SURVIVES_SOURCE_ERASURE` only; both outcomes are pinned by tests.
"""

SELECTION_SURVIVES_SOURCE_ERASURE = True


def selection_survives_source_erasure(child, slot_id) -> bool:
    return SELECTION_SURVIVES_SOURCE_ERASURE
