"""Every NPC animation map names clips its model really has (LAI-16).

`docs/assets/ASSET-ADOPTION-REPORT.md` section 5. A variant's `animationMap` maps a runtime state
to a clip name. A clip the model lacks is never played: the runtime silently walks the fallback
chain (`npcAnimator.ts`), so a typo or a stand-in swap would leave an NPC frozen with no warning.
This test checks every map Django seeds:

- its states are runtime states (`apps.npcs.vocabulary.ANIMATION_STATES`);
- its clips are vocabulary clips (`apps.assets.validation.CLIP_VOCABULARY`);
- each clip is one the model declares: the bundled catalogue's `clips` (content export) for a
  bundled model, or the content module's own clip list for a model not delivered yet;
- for a model file in the repository, each declared clip exists in the file.

States a map leaves out are allowed: they fall back by design (`ANIMATION_FALLBACKS`). The
report lists the ones that matter (Orion and the Pip pirate variant have no Talk).

Pure: reads source and files only, no database.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from django.conf import settings

from apps.assets.gltf_prep import read_glb
from apps.assets.validation import CLIP_VOCABULARY
from apps.npcs import (
    ember_content,
    firepeak_content,
    north_pole_content,
    orion_content,
    pip_content,
    quill_content,
)
from apps.npcs.vocabulary import ANIMATION_STATES

REPO_ROOT = Path(settings.BASE_DIR).resolve().parent
PUBLIC_DIR = REPO_ROOT / "react" / "public"


def _bundled() -> dict[str, dict]:
    exported = json.loads((Path(settings.CONTENT_DIR) / "exported" / "assets.json").read_text())
    return {entry["id"]: entry for entry in exported["assets"]}


def _file_clips(path: Path) -> set[str]:
    """The `animations[].name` of a .gltf or .glb on disk."""
    data = path.read_bytes()
    document = read_glb(data)[0] if path.suffix == ".glb" else json.loads(data)
    return {animation.get("name") for animation in document.get("animations", [])}


def _bundled_clips(asset_id: str) -> tuple[str, ...]:
    return tuple(_bundled()[asset_id]["clips"])


#: (label, animation map, the model's declared clips, the model file in the repository or None).
def _cases() -> list[tuple[str, dict, tuple[str, ...], Path | None]]:
    bundled = _bundled()

    def bundled_case(label: str, content) -> tuple[str, dict, tuple[str, ...], Path | None]:
        entry = bundled[content.MODEL_ASSET_ID]
        return (
            label,
            content.ANIMATION_MAP,
            tuple(entry["clips"]),
            PUBLIC_DIR / entry["url"].lstrip("/"),
        )

    cases = [
        bundled_case("pip", pip_content),
        bundled_case("quill", quill_content),
        bundled_case("orion", orion_content),
        bundled_case("ember", ember_content),
        (
            "pip-pirate",
            pip_content.PIRATE_ANIMATION_MAP,
            pip_content.PIRATE_CLIPS,
            REPO_ROOT / pip_content.PIRATE_MODEL_FILE,
        ),
        # Not delivered yet: the content module's clip list is what the model must ship with.
        ("firepeak", firepeak_content.ANIMATION_MAP, firepeak_content.CLIPS, None),
    ]
    cases += [
        (f"north-pole:{npc.asset_id}", npc.animation_map, tuple(npc.clips), None)
        for npc in north_pole_content.NPCS
    ]
    return cases


CASES = _cases()
IDS = [case[0] for case in CASES]
FILE_CASES = [case for case in CASES if case[3] is not None]


def test_every_seeded_npc_map_is_covered():
    labels = [case[0] for case in CASES]
    assert len(labels) == len(set(labels))
    assert len(north_pole_content.NPCS) >= 9  # Santa, Mrs. Claus, the elves and Snowball


@pytest.mark.parametrize(("label", "animation_map", "clips", "path"), CASES, ids=IDS)
def test_map_states_are_runtime_states(label, animation_map, clips, path):
    assert set(animation_map) <= set(ANIMATION_STATES), label


@pytest.mark.parametrize(("label", "animation_map", "clips", "path"), CASES, ids=IDS)
def test_map_clips_are_declared_by_the_model(label, animation_map, clips, path):
    assert set(clips) <= CLIP_VOCABULARY, f"{label}: clips outside the vocabulary"
    undeclared = {state: clip for state, clip in animation_map.items() if clip not in clips}
    assert undeclared == {}, f"{label}: the map names clips the model does not declare"


@pytest.mark.parametrize(
    ("label", "animation_map", "clips", "path"),
    FILE_CASES,
    ids=[case[0] for case in FILE_CASES],
)
def test_declared_clips_exist_in_the_model_file(label, animation_map, clips, path):
    assert path.is_file(), f"{label}: {path} is missing"
    missing = set(clips) - _file_clips(path)
    assert missing == set(), f"{label}: {path.name} has no {sorted(missing)} animation"


def test_the_check_catches_a_clip_the_model_lacks():
    """Not vacuous: Orion's stand-in (`npc-pip` since ASSET-LIC-04) has no Walk, so a map asking
    for it is refused."""
    clips = _bundled_clips(orion_content.MODEL_ASSET_ID)
    assert "Walk" not in clips
    with pytest.raises(AssertionError):
        test_map_clips_are_declared_by_the_model("orion+walk", {"walk": "Walk"}, clips, None)
