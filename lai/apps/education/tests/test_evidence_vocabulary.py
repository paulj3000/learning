"""W-1 (N6): the evidence vocabulary lives in a neutral module, and cycle C1 stays broken.

`education.models` and `education.services` (the C1 pair, nge.v0 §3) import nothing from
`game_sessions`; the vocabulary module imports only `django.db`; `game_sessions.models.Correctness`
is the same class, re-exported; and no migration is needed.
"""

import ast
import io
from pathlib import Path

import pytest
from django.core.management import call_command

from apps.education import evidence_vocabulary
from apps.education.models import SkillEvidence
from apps.game_sessions import models as game_models

EDUCATION = Path(__file__).resolve().parents[1]


def imported_modules(path: Path) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    names = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.level == 0:
            names.add(node.module)
        elif isinstance(node, ast.ImportFrom):
            names.add("." * node.level + (node.module or ""))
        elif isinstance(node, ast.Import):
            names.update(alias.name for alias in node.names)
    return names


def test_the_vocabulary_module_imports_only_django_db():
    assert imported_modules(EDUCATION / "evidence_vocabulary.py") == {"django.db"}


@pytest.mark.parametrize("module", ["models.py", "services.py"])
def test_the_c1_pair_imports_nothing_from_game_sessions(module):
    found = {m for m in imported_modules(EDUCATION / module) if m.startswith("apps.game_sessions")}
    assert found == set()


def test_game_sessions_re_exports_the_same_class():
    assert game_models.Correctness is evidence_vocabulary.Correctness


def test_the_values_and_labels_are_unchanged():
    assert evidence_vocabulary.Correctness.choices == [
        ("CORRECT", "Correct"),
        ("INCORRECT", "Incorrect"),
        ("PARTIAL", "Partial"),
        ("NOT_APPLICABLE", "Not Applicable"),
    ]
    assert (
        SkillEvidence._meta.get_field("result").choices == evidence_vocabulary.Correctness.choices
    )
    assert (
        game_models.AdventureAction._meta.get_field("correctness").choices
        == evidence_vocabulary.Correctness.choices
    )


@pytest.mark.django_db
def test_no_migration_is_needed():
    out = io.StringIO()
    call_command("makemigrations", "--check", "--dry-run", stdout=out)  # every app
    assert "No changes detected" in out.getvalue()
