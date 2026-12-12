"""Export schema 4 (LAI-NAV-01, accepted by the owner as D6, 2026-12-08).

Schema 4 adds one optional, display-only field: a step presentation's `scene`, the picture the
step asks about (today only `{"kind": "bridge", ...}`). The owner's acceptance asked for:
- version 3 content still imports;
- an unsupported version is refused with a clear message (see also test_importer);
- `scene` changes nothing on the server: grading, hints, transitions, scoring, progression and
  authorization never read it.
Admin versioning and the authoring-form round trip are covered in test_authoring_forms.
"""

import copy
import re
from pathlib import Path

import pytest

from apps.adventures import engine
from apps.adventures.public import public_step
from apps.catalog import authoring
from apps.catalog.importer import ContentImportError, import_content
from apps.catalog.models import AdventureStep, LocationAsset
from apps.catalog.tests.helpers import base_collections, write_export

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

SCENE = {"kind": "bridge", "planks": 9, "missing": [0, 4, 7, 8]}

# The server code that decides what a child earns, sees or may do.
DECIDING_CODE = [
    "scoring",
    "progression",
    "inventory",
    "quests",
    "users",
    "education",
    "adventures",
    "core",
    "game_sessions/services.py",
]
APPS = Path(__file__).resolve().parents[2]


def _with_scene(collections=None):
    collections = copy.deepcopy(collections or base_collections())
    step = collections["adventures.json"]["adventures"][0]["steps"][0]
    step["presentation"]["scene"] = SCENE
    return collections


def test_a_schema_3_export_still_imports(tmp_path):
    report = import_content(write_export(tmp_path / "v3", schema_version=3))
    assert report.status == "imported" and report.schema_version == 3
    assert LocationAsset.objects.exists()  # schema 3's own addition still applies
    step = AdventureStep.objects.get(adventure__slug="fix-bridge", step_id="count")
    assert "scene" not in authoring.current_body(step)["presentation"]


@pytest.mark.parametrize("version", [1, 6, 9, "4", None])
def test_an_unsupported_or_invalid_version_is_refused_by_name(tmp_path, version):
    with pytest.raises(ContentImportError) as refused:
        import_content(write_export(tmp_path / f"v{version}", schema_version=version))
    assert refused.value.problems == [
        f"manifest.json: schema version {version!r} is not one of (2, 3, 4, 5)"
    ]


def test_a_schema_4_scene_is_stored_with_the_step_as_authored(tmp_path):
    report = import_content(write_export(tmp_path / "v4", _with_scene(), schema_version=4))
    assert report.schema_version == 4
    step = AdventureStep.objects.get(adventure__slug="fix-bridge", step_id="count")
    assert authoring.current_body(step)["presentation"]["scene"] == SCENE


def test_a_scene_changes_no_grading_hint_or_transition():
    plain = base_collections()["adventures.json"]["adventures"][0]["steps"][0]
    pictured = _with_scene()["adventures.json"]["adventures"][0]["steps"][0]
    for answer in (
        {"kind": "number-input", "value": 3},
        {"kind": "number-input", "value": 4},
    ):
        for hint_level in (0, 1, 2):
            assert engine.decide_submission(pictured, answer, hint_level) == (
                engine.decide_submission(plain, answer, hint_level)
            )
    for level in (0, 1, 2, 3):
        assert engine.hint_text(pictured, level) == engine.hint_text(plain, level)


def test_no_scoring_progression_or_authorization_code_reads_a_scene():
    """Pins today's fact: nothing that decides what a child earns, sees or may do reads the key.
    (`WorldRegion.scene` and story `scenes` are different things and are not matched.)"""
    reads = re.compile(r"""\[\s*["']scene["']\s*\]|\.get\(\s*["']scene["']""")
    found = []
    for target in DECIDING_CODE:
        path = APPS / target
        files = [path] if path.is_file() else sorted(path.rglob("*.py"))
        for file in files:
            if "tests" in file.parts or "migrations" in file.parts:
                continue
            for number, line in enumerate(file.read_text().splitlines(), 1):
                if reads.search(line):
                    found.append(f"{file.relative_to(APPS)}:{number}")
    assert found == []


def test_the_client_is_served_the_scene_and_still_never_the_answer():
    step = _with_scene()["adventures.json"]["adventures"][0]["steps"][0]
    shown = public_step(step)["presentation"]
    assert shown["scene"] == SCENE
    assert "correctValue" not in shown
