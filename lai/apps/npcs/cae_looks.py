"""CAE looks for the managed NPCs (ADR-097): Pirate Pip, Keeper Quill and Professor Orion.

A look is a composed appearance on the published rig, attached to the NPC's default variant. The
variant keeps its own model and clip map, so the CAE look is added beside the legacy model and
never replaces it: with `LAI_CAE_ENABLED` off the NPC release snapshot is byte-for-byte what it was
(`publishing.snapshot._variant` adds `appearance` only when the flag is on), and a client with the
flag off draws the legacy model as before. Staff can change or clear the appearance in Django Admin
afterwards; this module never overwrites one.

Until Finn's humanoids exist the only rig-compatible bodies are Ada and Bo (ADR-098: development,
integration testing and Owner QA only, local database only). So a look is a recipe over those two
bodies and their reference parts, and `seed_looks` does nothing, and says so, when they are not
published. It never confirms a licence and never publishes a part that is not already published.
"""

from __future__ import annotations

from dataclasses import dataclass

from django.db import transaction

from apps.characters.models import AppearanceDefinition, AppearancePart
from apps.npcs.models import NpcModelVariant


@dataclass(frozen=True)
class Look:
    npc_id: str
    variant_key: str
    #: The published reference appearance whose rig, body and slots this look reuses.
    base_key: str
    key: str
    display_name: str
    #: Part key per slot, laid over the base appearance's default parts.
    parts: dict[str, str]


LOOKS: tuple[Look, ...] = (
    Look(
        "pirate-pip",
        "classic",
        "cae-appearance-bo",
        "cae-appearance-npc-pirate-pip",
        "Pirate Pip (reference body)",
        {"skin": "cae-skin-sand", "top": "cae-top-blue", "hat": "cae-hat-captain"},
    ),
    Look(
        "keeper-quill",
        "storykeeper",
        "cae-appearance-ada",
        "cae-appearance-npc-keeper-quill",
        "Keeper Quill (reference body)",
        {"skin": "cae-skin-sand", "top": "cae-top-blue", "hat": "cae-hat-red"},
    ),
    Look(
        "professor-orion",
        "stand-in",
        "cae-appearance-bo",
        "cae-appearance-npc-professor-orion",
        "Professor Orion (reference body)",
        {"skin": "cae-skin-umber", "top": "cae-top-blue"},
    ),
)


class LooksUnavailable(Exception):
    """The reference bodies are not published here (a shared or deployed database, by design)."""


def _publish(row) -> None:
    from apps.characters import reference_seed

    reference_seed._publish(row, reference_seed._staff())


def _parts_for(look: Look, base: AppearanceDefinition) -> dict[str, str]:
    """The base's default parts with this look's choices, keeping only published parts."""
    published = set(
        AppearancePart.objects.filter(key__in=look.parts.values(), status="PUBLISHED").values_list(
            "key", flat=True
        )
    )
    chosen = {**base.default_parts}
    for slot, key in look.parts.items():
        if key in published:
            chosen[slot] = key
    return chosen


@transaction.atomic
def seed_looks() -> list[str]:
    """Create each missing look and attach it to an NPC variant that has none.

    Returns what was created, as `created ...` lines. Raises `LooksUnavailable` when the reference
    bodies are not published. An NPC that is not authored yet (its seed has not run) is skipped.
    """
    from apps.assets.model_packs import local_publication_problems

    problems = local_publication_problems()
    if problems:
        raise LooksUnavailable(
            "CAE looks use the reference bodies (ADR-098), local development only: "
            + "; ".join(problems)
        )
    created: list[str] = []
    for look in LOOKS:
        base = AppearanceDefinition.objects.filter(key=look.base_key, status="PUBLISHED").first()
        if base is None:
            raise LooksUnavailable(
                f"{look.base_key} is not published (run seed_cae_reference, or seed_all --with "
                "cae-reference)."
            )
        variant = NpcModelVariant.objects.filter(
            character__definition__npc_id=look.npc_id, variant_key=look.variant_key
        ).first()
        if variant is None:
            continue
        appearance = AppearanceDefinition.objects.filter(key=look.key).first()
        if appearance is None:
            appearance = AppearanceDefinition.objects.create(
                key=look.key,
                display_name=look.display_name,
                kind=base.kind,
                rig_version=base.rig_version,
                base_asset=base.base_asset,
                allowed_slots=base.allowed_slots,
                default_parts=_parts_for(look, base),
            )
            created.append(f"created appearance {look.key}")
        _publish(appearance)
        if variant.appearance_id is None:
            variant.appearance = appearance
            variant.full_clean()
            variant.save(update_fields=["appearance"])
            created.append(f"created link {look.npc_id}/{look.variant_key} -> {look.key}")
    return created
