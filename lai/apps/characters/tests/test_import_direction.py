"""Scoring, progression, inventory and quests never import CAE (contract N6; ADR-097).

Appearance is cosmetic: it can never reach scoring, difficulty, movement or rewards. The scanner
is itself tested first (it must fail on a forbidden import), then run on the real tree.
"""

import ast
from pathlib import Path

APPS = Path(__file__).resolve().parents[2]
FORBIDDEN_IMPORTERS = ("scoring", "progression", "inventory", "quests")


def importers_of_characters(root: Path) -> list[str]:
    found = []
    for path in root.rglob("*.py"):
        if "tests" in path.parts or "migrations" in path.parts:
            continue
        tree = ast.parse(path.read_text())
        for node in ast.walk(tree):
            names = []
            if isinstance(node, ast.Import):
                names = [a.name for a in node.names]
            elif isinstance(node, ast.ImportFrom) and node.module:
                names = [node.module] + [f"{node.module}.{a.name}" for a in node.names]
            if any(n == "apps.characters" or n.startswith("apps.characters.") for n in names):
                found.append(str(path.relative_to(root)))
                break
    return sorted(found)


def test_the_scanner_catches_a_forbidden_import(tmp_path):
    (tmp_path / "ok.py").write_text("import json\n")
    (tmp_path / "a.py").write_text("from apps.characters import models\n")
    (tmp_path / "b.py").write_text("import apps.characters.selection\n")
    (tmp_path / "c.py").write_text("from apps.characters.unlocks import UnlockContext\n")
    assert importers_of_characters(tmp_path) == ["a.py", "b.py", "c.py"]


def test_no_economy_or_progression_app_imports_characters():
    for name in FORBIDDEN_IMPORTERS:
        assert importers_of_characters(APPS / name) == [], name


def test_characters_reads_only_through_the_unlock_adapter():
    """Inventory and quest reads live in unlocks.py and nowhere else in the app."""
    for path in (APPS / "characters").glob("*.py"):
        if path.name == "unlocks.py":
            continue
        text = path.read_text()
        assert "apps.inventory" not in text and "apps.quests" not in text, path.name
