"""Builds the published release snapshot (LAI-NPC-034, release format v1).

The snapshot *is* the published contract: the runtime API serves it (minus server-only fields),
and nothing a child sees comes from draft rows. Format (docs/NPC_MANAGER_CONTRACTS.md, section 3):

    {"schemaVersion": 1,
     "characters": {"<npcId>": Character},
     "placements": [Placement],
     "behaviors": {"<key>": {"type", "parameters"}}}

Asset references are frozen at publish time: `{"assetId", "version"}` where `version` is the
published `AssetVersion.number` the release resolved, or null for a bundled-only export asset.
The runtime asks the asset resolver for `assetId@version` (or `assetId` when null).
"""

from __future__ import annotations

from dataclasses import dataclass, field

from django.conf import settings

from apps.assets.licences import quarantine_reason
from apps.catalog.models import AssetStatus, ContentAsset

from ..behaviors import runtime_parameters
from ..models import (
    NpcBehaviorProfile,
    NpcCharacter,
    NpcDialogue,
    NpcModelVariant,
    NpcPersona,
    NpcPlacement,
    PersonaStatus,
)
from ..vocabulary import SNAPSHOT_SCHEMA_VERSION, CharacterStatus


@dataclass
class AssetUse:
    asset_id: str
    version_pk: int | None
    usage: str


@dataclass
class Built:
    snapshot: dict
    problems: list[str] = field(default_factory=list)
    asset_uses: list[AssetUse] = field(default_factory=list)


def asset_ref(
    asset: ContentAsset | None, pinned, usage: str, built: Built, kinds: tuple[str, ...]
) -> dict | None:
    """The frozen reference for one asset, recording its use and any problem."""
    if asset is None:
        return None
    where = f"{usage}: asset {asset.asset_id}"
    if asset.status == AssetStatus.RETIRED:
        built.problems.append(f"{where} is retired")
    if kinds and asset.kind not in kinds:
        built.problems.append(f"{where} is a {asset.kind}, expected {' or '.join(kinds)}")
    version = pinned if pinned is not None else asset.default_version
    if version is not None:
        if not version.is_published:
            built.problems.append(f"{where} version {version.number} is not published")
        built.asset_uses.append(AssetUse(asset.asset_id, version.pk, usage))
        return {"assetId": asset.asset_id, "version": version.number}
    if asset.bundled_path:
        built.asset_uses.append(AssetUse(asset.asset_id, None, usage))
        return {"assetId": asset.asset_id, "version": None}
    built.problems.append(f"{where} has no published version")
    return {"assetId": asset.asset_id, "version": None}


def shippable(variant: NpcModelVariant) -> bool:
    """False when the variant's model is quarantined (`apps.assets.licences.QUARANTINED`): the
    release leaves it out, so a placement on it falls back to the default variant. A quarantined
    default refuses the release instead (`quarantined_default_problem`)."""
    asset = variant.model_asset
    return asset is None or quarantine_reason(asset.asset_id) is None


def quarantined_default_problem(npc_id: str, variant: NpcModelVariant) -> str:
    """The release problem for a default variant whose model is quarantined, in words staff can
    act on: which variant, which model, and the two ways out."""
    asset_id = variant.model_asset.asset_id
    return (
        f"{npc_id} default variant {variant.variant_key} uses {asset_id}, which is quarantined "
        f"({quarantine_reason(asset_id)}). Make a variant with a shippable model the default, "
        "or give this variant a shippable model, in Django Admin."
    )


def _variant(variant: NpcModelVariant, npc_id: str, built: Built) -> dict:
    where = f"{npc_id} variant {variant.variant_key}"
    document = {
        "variantKey": variant.variant_key,
        "displayName": variant.display_name or variant.variant_key,
        "model": asset_ref(
            variant.model_asset, variant.pinned_version, f"{where} model", built, ("character",)
        ),
        "portrait": asset_ref(
            variant.portrait_asset, None, f"{where} portrait", built, ("image", "sprite")
        ),
        "scale": variant.scale,
        "rotationOffsetY": variant.rotation_offset_y,
        "positionOffsetY": variant.position_offset_y,
        "animationMap": dict(variant.animation_map),
        "availability": list(variant.availability),
        "isDefault": variant.is_default,
        "extras": [
            {
                "role": extra.role,
                "asset": asset_ref(extra.asset, None, f"{where} {extra.role.lower()}", built, ()),
                "attachPoint": extra.attach_point,
            }
            for extra in variant.extras.all()
        ],
    }
    # CAE (ADR-097): a variant with a published composed appearance also names its rig and parts.
    # Flag off, or no appearance, adds nothing, so existing releases and hashes are unchanged.
    if settings.LAI_CAE_ENABLED and variant.appearance_id:
        from apps.characters.selection import resolved_default

        appearance = resolved_default(variant.appearance)
        if appearance is not None:
            document["appearance"] = appearance
            # The runtime builds the character from the model it loads, so a look is drawn on
            # its own body: the appearance's base asset is the model, and its clips come from the
            # rig and the shared library rather than the legacy model's clip map. The variant's
            # own model and map stay in Django as the flag-off answer.
            document["model"] = asset_ref(
                variant.appearance.base_asset,
                None,
                f"{where} appearance body",
                built,
                ("character",),
            )
            document["animationMap"] = {}
    return document


def _dialogue(dialogue: NpcDialogue, npc_id: str, built: Built) -> dict:
    nodes = list(dialogue.nodes.all())
    keys = {node.pk: node.node_key for node in nodes}
    where = f"{npc_id} dialogue {dialogue.dialogue_key}"
    return {
        "dialogueKey": dialogue.dialogue_key,
        "trigger": dialogue.trigger,
        "mode": dialogue.mode,
        "ageBands": list(dialogue.age_bands),
        "conditions": list(dialogue.conditions),
        "priority": dialogue.priority,
        "oncePerChild": dialogue.once_per_child,
        "startNode": keys.get(dialogue.start_node_id),
        "nodes": [
            {
                "nodeKey": node.node_key,
                "text": node.text,
                "emotion": node.emotion,
                "animationState": node.animation_state or None,
                "audio": asset_ref(
                    node.audio_asset, None, f"{where} {node.node_key} audio", built, ("audio",)
                ),
                "ageBands": list(node.age_bands),
                "conditions": list(node.conditions),
                "next": keys.get(node.next_node_id),
                "allowAiHint": node.allow_ai_hint,
                "allowedTopic": node.allowed_topic,
                "choices": [
                    {
                        "choiceKey": choice.choice_key,
                        "label": choice.label,
                        "next": keys.get(choice.next_node_id),
                        "conditions": list(choice.conditions),
                        "action": choice.action,
                        "actionValue": choice.action_value or None,
                    }
                    for choice in node.choices.all()
                ],
            }
            for node in nodes
        ],
    }


def _persona(persona: NpcPersona | None) -> dict | None:
    if persona is None:
        return None
    return {
        "version": persona.version,
        "personalityPrompt": persona.personality_prompt,
        "permittedTopics": list(persona.permitted_topics),
        "ageBands": list(persona.age_bands),
        "maxResponseChars": persona.max_response_chars,
        "fallbackLines": list(persona.fallback_lines),
    }


def build_snapshot() -> Built:
    """The snapshot of every READY character on an active NPC definition, with its problems."""
    built = Built(snapshot={})
    characters_qs = (
        NpcCharacter.objects.filter(status=CharacterStatus.READY, definition__active=True)
        .select_related("definition", "voice_profile")
        .prefetch_related(
            "variants__model_asset__default_version",
            "variants__pinned_version",
            "variants__portrait_asset__default_version",
            "variants__extras__asset__default_version",
            "dialogues__nodes__choices",
            "dialogues__nodes__audio_asset__default_version",
        )
        .order_by("definition__npc_id")
    )
    characters: dict[str, dict] = {}
    for character in characters_qs:
        npc_id = character.slug
        every = list(character.variants.all())
        variants = [v for v in every if shippable(v)]
        default = next((v for v in variants if v.is_default), None)
        withheld = next((v for v in every if v.is_default and not shippable(v)), None)
        if withheld is not None:
            # A quarantined default is left out (`shippable`), so players would get a generic
            # placeholder. Refuse it by name; never substitute another variant silently.
            built.problems.append(quarantined_default_problem(npc_id, withheld))
        elif not variants:
            built.problems.append(f"{npc_id} has no model variant")
        elif default is None:
            built.problems.append(f"{npc_id} has no default model variant")
        persona = NpcPersona.objects.filter(
            character=character, status=PersonaStatus.APPROVED
        ).first()
        voice = character.voice_profile
        if voice is not None and not voice.enabled:
            built.problems.append(f"{npc_id} voice profile {voice.profile_id} is disabled")
        characters[npc_id] = {
            "npcId": npc_id,
            "displayName": character.definition.display_name,
            "role": character.role,
            "ageBands": list(character.age_bands),
            "personality": dict(character.personality),
            "dialogueMode": character.dialogue_mode,
            "voiceProfile": voice.profile_id if voice is not None else None,
            "defaultVariant": default.variant_key if default else None,
            "variants": [_variant(v, npc_id, built) for v in variants],
            "dialogues": [
                _dialogue(d, npc_id, built) for d in character.dialogues.all() if d.active
            ],
            "persona": _persona(persona),
        }

    placements = []
    behavior_keys: set[str] = set()
    placement_qs = (
        NpcPlacement.objects.filter(active=True, character__definition__npc_id__in=characters)
        .select_related("character__definition", "world", "location", "region")
        .select_related("variant__model_asset")
        .select_related("behavior")
        .order_by("location__slug", "sort_order", "placement_key")
    )
    for placement in placement_qs:
        where = f"placement {placement.location.slug}/{placement.placement_key}"
        if not placement.location.active or not placement.world.active:
            built.problems.append(f"{where}: its Island or Place is inactive")
        if placement.behavior_id:
            behavior_keys.add(placement.behavior.key)
        placements.append(
            {
                "placementKey": placement.placement_key,
                "npcId": placement.character.slug,
                "island": placement.world.slug,
                "place": placement.location.slug,
                "area": placement.region.region_id if placement.region_id else None,
                # A quarantined variant is not in the release: the placement takes the default.
                "variant": (
                    placement.variant.variant_key
                    if placement.variant_id and shippable(placement.variant)
                    else None
                ),
                "behavior": placement.behavior.key if placement.behavior_id else None,
                "position": {"x": placement.x, "y": placement.y, "z": placement.z},
                "rotationY": placement.rotation_y,
                "scale": placement.scale,
                "interactionRadius": placement.interaction_radius,
                "spawnConditions": list(placement.spawn_conditions),
            }
        )

    behaviors = {
        profile.key: {
            "type": profile.behavior_type,
            "parameters": runtime_parameters(profile.behavior_type, profile.parameters),
        }
        for profile in NpcBehaviorProfile.objects.filter(key__in=behavior_keys).order_by("key")
    }

    built.snapshot = {
        "schemaVersion": SNAPSHOT_SCHEMA_VERSION,
        "characters": characters,
        "placements": placements,
        "behaviors": behaviors,
    }
    return built
