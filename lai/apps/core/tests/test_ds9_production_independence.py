"""Production independence from unfinished engines (nge.v0 section 6, readiness package 5).

Three guards, none of which turns a feature on for a child:

1. every next-generation or unfinished-engine flag is off by default, and no settings module other
   than `base.py` turns one on (production must not depend on them);
2. a tripwire on code that references an unfinished engine from outside its own package: the set
   below is the reviewed list, so a new dependency fails here until someone reads it, guards it
   with the flag and adds it on purpose;
   (Absolute imports and dotted-path strings such as the DAD lazy ports are scanned; relative
   imports inside one app are not.)
3. the kill switch: with the flag off a route answers as it did before the engine existed, switching
   the flag on and off again leaves what was written while it was on untouched and readable.

NGE flags stay off: nothing here sets one in a way that reaches a shipped setting.
"""

import ast
import re
import runpy
from pathlib import Path

import pytest
from django.conf import settings
from django.test import override_settings

pytestmark = pytest.mark.django_db

ROOT = Path(settings.BASE_DIR)
SETTINGS = ROOT / "config" / "settings"
APPS = ROOT / "apps"

#: Boolean flags that must read False with no environment variable.
OFF_FLAGS = (
    "LAI_WSE_ENABLED",
    "LAI_ALE_ENABLED",
    "LAI_EML_ENABLED",
    "LAI_DAD_ENABLED",
    "LAI_DAD_AI_SELECTION_ENABLED",
    "LAI_SCORING_ENABLED",
    "LAI_SCORING_ALLOW_UNAPPROVED",
    "LAI_CAE_ENABLED",
    "LAI_AI_ADVENTURE_ENGINE_ENABLED",
    "LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE",
    "LAI_AI_ADVENTURE_PACING_ENABLED",
    "LAI_AI_ADVENTURE_ROUTE_VARIANTS_ENABLED",
)


@pytest.fixture
def no_flag_env(monkeypatch):
    for name in (*OFF_FLAGS, "LAI_AI_ADVENTURE_ENGINE_REALMS"):
        monkeypatch.delenv(name, raising=False)


def test_every_unfinished_engine_flag_is_off_by_default(no_flag_env):
    values = runpy.run_path(str(SETTINGS / "base.py"))
    for name in OFF_FLAGS:
        assert not values.get(name, False), f"{name} is on by default"
    assert not values.get("LAI_AI_ADVENTURE_ENGINE_REALMS"), "AI adventure realms are not empty"


def test_no_other_settings_module_turns_one_on():
    """A flag flipped in production.py, staging or the static build would ship it."""
    pattern = re.compile(
        r"^\s*(" + "|".join(OFF_FLAGS) + r")\s*=\s*(True|env_bool\([^)]*,\s*True\s*\))", re.M
    )
    offenders = []
    for path in sorted(SETTINGS.glob("*.py")):
        if path.name == "base.py":
            continue
        for match in pattern.finditer(path.read_text()):
            offenders.append(f"{path.name}: {match.group(1)}")
    # `local.py` is development only; the test settings may enable a flag for one test module.
    allowed = {"local.py", "test.py", "testing.py"}
    bad = [o for o in offenders if o.split(":")[0] not in allowed]
    assert not bad, bad


def test_my_living_island_is_on_by_default_and_env_can_turn_it_off(monkeypatch):
    """Owner decision 2026-12-31: on by default in code; the environment can still turn it off."""
    monkeypatch.delenv("LAI_MY_ISLAND_ENABLED", raising=False)
    assert runpy.run_path(str(SETTINGS / "base.py"))["LAI_MY_ISLAND_ENABLED"] is True
    for off in ("false", "0"):
        monkeypatch.setenv("LAI_MY_ISLAND_ENABLED", off)
        assert runpy.run_path(str(SETTINGS / "base.py"))["LAI_MY_ISLAND_ENABLED"] is False


def test_no_other_settings_module_hard_codes_my_living_island():
    """Only base.py decides; a hard-coded value elsewhere would defeat the environment switch."""
    pattern = re.compile(r"^\s*LAI_MY_ISLAND_ENABLED\s*=", re.M)
    offenders = [
        p.name
        for p in sorted(SETTINGS.glob("*.py"))
        if p.name != "base.py" and pattern.search(p.read_text())
    ]
    assert offenders == [], offenders


# --- the tripwire ----------------------------------------------------------------------------

#: module -> (own package prefix as a path under apps/, file stem prefixes that are the module).
ENGINES = {
    "apps.game_sessions.wse": ("game_sessions", ("wse",)),
    "apps.education.ale": ("education", ("ale",)),
    "apps.regions.mechanics": ("regions", ("mechanics",)),
    "apps.quests.dad": ("quests/dad", ("",)),
    "apps.scoring": ("scoring", ("",)),
}

#: Reviewed references from outside an engine's own files. Each is flag-guarded or read-only; see
#: docs/status/ds9-adoption-audit.md section 6. Adding a line is a decision, not a fix.
REVIEWED = {
    ("apps/core/seed_registry.py", "apps.scoring"),
    ("apps/education/ale.py", "apps.regions.mechanics"),
    ("apps/education/outcome_evidence.py", "apps.regions.mechanics"),
    ("apps/game_sessions/play.py", "apps.regions.mechanics"),
    ("apps/game_sessions/services.py", "apps.regions.mechanics"),
    ("apps/quests/dad/ports.py", "apps.education.ale"),
    ("apps/quests/dad/ports.py", "apps.game_sessions.wse"),
    ("apps/quests/dad/ports.py", "apps.regions.mechanics"),
}


def _imports(path: Path):
    tree = ast.parse(path.read_text())
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                yield alias.name
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            yield node.module
            for alias in node.names:
                yield f"{node.module}.{alias.name}"
        elif isinstance(node, ast.Constant) and isinstance(node.value, str):
            # A dotted module path used as a string (a lazy `importlib` port) is a dependency too.
            if re.fullmatch(r"apps(\.[a-z_]+)+", node.value):
                yield node.value


def _is_own(rel: str, engine: str) -> bool:
    package, stems = ENGINES[engine]
    inside = rel.startswith(f"apps/{package}/")
    if not inside:
        return False
    stem = Path(rel).stem
    return any(stem.startswith(prefix) for prefix in stems) or "/" in package


def test_references_to_unfinished_engines_are_the_reviewed_ones():
    found = set()
    for path in sorted(APPS.rglob("*.py")):
        rel = path.relative_to(ROOT).as_posix()
        if "/tests/" in rel or "/migrations/" in rel or path.name.startswith("test_"):
            continue
        if path.name == "conftest.py":
            continue
        for module in set(_imports(path)):
            for engine in ENGINES:
                if (module == engine or module.startswith(engine + ".")) and not _is_own(
                    rel, engine
                ):
                    found.add((rel, engine))
    assert found == REVIEWED, (
        f"new: {sorted(found - REVIEWED)}; gone: {sorted(REVIEWED - found)}. "
        "A new reference to an unfinished engine must be flag-guarded and added on purpose."
    )


# --- the kill switch -------------------------------------------------------------------------


def _scene(client, child):
    return client.get(f"/api/v1/children/{child.pk}/scenes/treasure-rush-cove/checkpoint/")


def test_wse_kill_switch_returns_to_the_fallback_and_keeps_what_was_written(families, api):
    from apps.progression.models import WorldChange, WorldState
    from apps.progression.services import record_world_change

    client, child = api(families.a), families.a1
    WorldState.objects.create(
        child=child, last_checkpoint_id="welcome-harbor:dock", updated_at="2026-12-16T00:00:00Z"
    )
    with override_settings(LAI_WSE_ENABLED=False):
        before = _scene(client, child).json()
    assert before["source"] == "FALLBACK" and before["contract"] == "wse.v0"
    with override_settings(LAI_WSE_ENABLED=True):
        record_world_change(
            child,
            location_slug="welcome-harbor",
            change_type="TEST",
            change_key="KILL_SWITCH_TEST",
        )
        assert _scene(client, child).status_code == 200
    with override_settings(LAI_WSE_ENABLED=False):
        after = _scene(client, child).json()
        listed = client.get(f"/api/v1/children/{child.pk}/world-changes/").json()
    assert after == before
    assert WorldChange.objects.filter(child=child, change_key="KILL_SWITCH_TEST").count() == 1
    assert "KILL_SWITCH_TEST" in str(listed)


def test_dad_kill_switch_is_a_404_when_off(families, api):
    client, child = api(families.a), families.a1
    url = f"/api/v1/children/{child.pk}/dad/next/"
    with override_settings(LAI_DAD_ENABLED=False):
        assert client.get(url).status_code == 404
    with override_settings(LAI_DAD_ENABLED=True):
        assert client.get(url).status_code != 404
    with override_settings(LAI_DAD_ENABLED=False):
        assert client.get(url).status_code == 404
