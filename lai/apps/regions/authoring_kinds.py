"""The regions app's authorable kinds (ADR-047): a 3D Area's copy and its puzzles.

Registered from `RegionsConfig.ready`. Positions, spawn points and placements are not here:
they stay seed-authored (ADR-047 H, LAI-0805).
"""

from apps.catalog.authoring import Kind, register
from apps.catalog.models import RewardRule

from . import castle_events, platforming, puzzles
from .models import AreaPuzzle, CastleEvent, ChestPresentation, TreasureChest, WorldRegion

# Parameters naming this puzzle's placements: lists of {id, ...} whose ids are placements, and
# maps of option, item, bin or container id -> placement id. Each kind declares its own keys
# (`PuzzleRules.entity_lists` and `entity_maps`, EML-02); these are every key any kind declares.
LIST_ENTITY_KEYS = tuple(dict.fromkeys(k for r in puzzles.RULES.values() for k in r.entity_lists))
MAP_ENTITY_KEYS = tuple(dict.fromkeys(k for r in puzzles.RULES.values() for k in r.entity_maps))
COPY_KEYS = {"loading", "instructions", "calmStop", "altNavLabel"}


def _region_body(region: WorldRegion) -> dict:
    scene = region.scene if isinstance(region.scene, dict) else {}
    body = {
        "regionId": region.region_id,
        "title": region.title,
        "copy": dict(scene.get("copy", {})),
        "environment": dict(scene.get("environment", {})),
    }
    # LAI-JMP-02/04: an Area with platforms also offers their tuning (speeds, pauses, on/off).
    if platforming.platform_ids(scene):
        body["platformTuning"] = dict(scene.get("platformTuning", {}))
    return body


def _apply_region(region: WorldRegion, body: dict, problems: list[str]):
    scene_now = region.scene if isinstance(region.scene, dict) else {}
    allowed = {"regionId", "title", "copy", "environment"}
    if platforming.platform_ids(scene_now):
        allowed.add("platformTuning")
    unknown = set(body) - allowed
    if unknown:
        problems.append(f"$: unknown keys {', '.join(sorted(unknown))}")
    title = body.get("title")
    if not isinstance(title, str) or not title.strip() or len(title) > 120:
        problems.append("$.title: must be text of 1 to 120 characters")
    copy = body.get("copy")
    if not isinstance(copy, dict) or set(copy) - COPY_KEYS:
        problems.append(f"$.copy: must be an object with only {', '.join(sorted(COPY_KEYS))}")
    elif not all(isinstance(value, str) and value.strip() for value in copy.values()):
        problems.append("$.copy: every entry must be non-empty text")
    environment = body.get("environment")
    if not isinstance(environment, dict) or set(environment) - {"backgroundColor"}:
        problems.append("$.environment: must be an object with only backgroundColor")
    elif "backgroundColor" in environment and not (
        isinstance(environment["backgroundColor"], int)
        and 0 <= environment["backgroundColor"] <= 0xFFFFFF
    ):
        problems.append("$.environment.backgroundColor: must be a colour from 0 to 16777215")

    if "platformTuning" in body:
        problems.extend(platforming.tuning_problems(scene_now, body["platformTuning"]))

    def finish() -> None:
        scene = dict(region.scene) if isinstance(region.scene, dict) else {}
        scene["copy"] = body["copy"]
        scene["environment"] = body["environment"]
        if "platformTuning" in body:
            scene["platformTuning"] = body["platformTuning"]
        region.title = body["title"]
        region.scene = scene
        region.save(update_fields=["title", "scene", "updated_at"])

    return finish


def _puzzle_body(puzzle: AreaPuzzle) -> dict:
    return {
        "puzzleId": puzzle.puzzle_id,
        "kind": puzzle.kind,
        "title": puzzle.title,
        "requiresChangeKeys": list(puzzle.requires_change_keys),
        "worldChangeKey": puzzle.world_change_key,
        "rewardRuleId": puzzle.reward_rule.rule_id if puzzle.reward_rule_id else None,
        "ageBands": puzzle.parameters,
    }


def _apply_puzzle(puzzle: AreaPuzzle, body: dict, problems: list[str]):
    problems.extend(puzzles.body_problems(puzzle.kind, body))
    rule = None
    if not problems:
        if body["rewardRuleId"]:
            rule = RewardRule.objects.filter(rule_id=body["rewardRuleId"]).first()
            if rule is None:
                problems.append(f"$.rewardRuleId: unknown reward rule {body['rewardRuleId']!r}")
        key = body["worldChangeKey"]
        # #102: a puzzle may record the key of a chest in its own 3D Area. That is the one
        # defined sharing: the puzzle opens the chest (`game_sessions.play.chest_lock`), so the
        # chest never asks its own question. Any other owner of the key is a clash.
        if (
            AreaPuzzle.objects.filter(world_change_key=key).exclude(pk=puzzle.pk).exists()
            or TreasureChest.objects.filter(world_change_key=key)
            .exclude(region_id=puzzle.region_id)
            .exists()
        ):
            problems.append(f"$.worldChangeKey: {key} is already recorded by something else")
        # A replay activity (TR-20) never opens, so a puzzle could never open it.
        elif TreasureChest.objects.filter(
            world_change_key=key, presentation=ChestPresentation.REPLAY
        ).exists():
            problems.append(f"$.worldChangeKey: {key} belongs to a replay activity (never opens)")
        # Objects a child moves or turns are this puzzle's own placements (seed-authored). The
        # kind's descriptor names its entity keys (EML-02), SORT and SHARE maps included.
        rules = puzzles.RULES[puzzle.kind]
        for band, params in body["ageBands"].items():
            for key in rules.entity_lists:
                for item in params.get(key, []):
                    if item.get("id") not in puzzle.entity_ids:
                        problems.append(
                            f"$.ageBands.{band}.{key}: {item.get('id')!r} is not one of this "
                            "puzzle's objects"
                        )
            for key in rules.entity_maps:
                for entity in (params.get(key) or {}).values():
                    if entity not in puzzle.entity_ids:
                        problems.append(
                            f"$.ageBands.{band}.{key}: {entity!r} is not one of this "
                            "puzzle's objects"
                        )
        npc_entity = None
        for band, params in body["ageBands"].items():
            npc_entity = params.get("npcEntityId")
            if npc_entity and npc_entity not in puzzle.entity_ids:
                problems.append(f"$.ageBands.{band}.npcEntityId: not one of this puzzle's objects")

    def finish() -> None:
        puzzle.title = body["title"]
        puzzle.parameters = body["ageBands"]
        puzzle.requires_change_keys = list(body["requiresChangeKeys"])
        puzzle.world_change_key = body["worldChangeKey"]
        puzzle.reward_rule = rule
        puzzle.save()

    return finish


def _castle_event_body(event: CastleEvent) -> dict:
    return dict(event.source)


def _apply_castle_event(event: CastleEvent, body: dict, problems: list[str]):
    problems.extend(castle_events.body_problems(body))

    def finish() -> None:
        event.room = body["room"]
        event.source = body
        event.save(update_fields=["room", "source", "updated_at"])

    return finish


def register_kinds() -> None:
    register(
        Kind(
            "area-copy",
            WorldRegion,
            "region_id",
            "regionId",
            None,
            _region_body,
            _apply_region,
            child_facing_paths=("title", "copy"),
        )
    )
    register(
        Kind(
            "area-puzzle",
            AreaPuzzle,
            "puzzle_id",
            "puzzleId",
            None,
            _puzzle_body,
            _apply_puzzle,
            child_facing_paths=("title", "ageBands"),
        )
    )
    register(
        Kind(
            "castle-event",
            CastleEvent,
            "event_id",
            "id",
            None,
            _castle_event_body,
            _apply_castle_event,
            child_facing_paths=("lines",),
        )
    )


__all__ = ["register_kinds"]
