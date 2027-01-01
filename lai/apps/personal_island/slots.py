"""Stable identifiers of My Living Island (docs/design/my-living-island/CONTRACTS.md, section 2).

Slot ids are fixed and never renamed or reused. Keep this file and
`react/src/features/my-island/snapshotTypes.ts` in step.
"""

import re

TEMPLATE_ID = "my-island"
SCENE_REGION_ID = "my-island"
SPAWN_ID = "spawn-dock"
EXIT_ID = "exit-home"

SLOT_IDS = ("lighthouse", "library", "botanical-garden", "invention-workshop", "museum")
DEFAULT_VARIANT = "default"

#: The clearly named placeholder until the owner answers D5 (lighthouse asset source). It carries
#: no asset id: no stand-in model, no placeholder GLB.
PENDING_D5 = "D5_LIGHTHOUSE_ASSET"
#: A slot that is definition-only in Phase 1 (no model authored). Never exposed to a child
#: because such a slot has no rule and always reads `undeveloped`.
PENDING_NOT_AUTHORED = "NOT_AUTHORED"
PENDING_REASONS = (PENDING_D5, PENDING_NOT_AUTHORED)

VARIANT_KEY = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")


def definition_id(slot_id: str, variant_key: str) -> str:
    return f"{slot_id}.{variant_key}"
