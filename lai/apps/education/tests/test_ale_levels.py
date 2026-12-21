"""Today's status mappings, pinned per caller before ALE's one mapping replaced the copies.

Each test reads a caller's own public behaviour (not the shared table), so a consolidation
that changed any output fails here. The expected values are the ones every caller produced
before the switch (recorded on `af38658f`).
"""

from types import SimpleNamespace

import pytest

from apps.ai.services import learner
from apps.ai.tutor_content import build_tutor_context
from apps.education import ale, director, learning_profile, mastery
from apps.education.models import SkillStatus
from apps.question_studio import adaptive
from apps.scoring import collectors, insights

STATUSES = ["LOCKED", "INTRODUCED", "DEVELOPING", "PROFICIENT", "MASTERED"]
NOW = "2026-12-16T12:00:00+00:00"

# Counters that give each status for a skill whose prerequisites are met (mastery rule).
COUNTS = {
    "INTRODUCED": dict(mastery.ZERO_COUNTS),
    "DEVELOPING": {
        **mastery.ZERO_COUNTS,
        "exposureCount": 4,
        "independentSuccessCount": 1,
        "lastPracticedAt": NOW,
    },
    "PROFICIENT": {
        **mastery.ZERO_COUNTS,
        "exposureCount": 3,
        "independentSuccessCount": 3,
        "consecutiveIndependentCorrect": 3,
        "lastPracticedAt": NOW,
    },
    "MASTERED": {
        **mastery.ZERO_COUNTS,
        "exposureCount": 6,
        "independentSuccessCount": 6,
        "consecutiveIndependentCorrect": 6,
        "lastPracticedAt": NOW,
    },
}


def test_the_counters_give_the_status_they_are_named_for():
    for status, counts in COUNTS.items():
        assert mastery.compute_skill_status(counts, True) == status


# --- Mastery: only known statuses decay ---------------------------------------------------------


@pytest.mark.parametrize(
    ("status", "decayed"),
    [
        ("LOCKED", "LOCKED"),
        ("INTRODUCED", "INTRODUCED"),
        ("DEVELOPING", "DEVELOPING"),
        ("PROFICIENT", "DEVELOPING"),
        ("MASTERED", "PROFICIENT"),
    ],
)
def test_mastery_review_decay(status, decayed):
    stale = "2026-01-01T00:00:00+00:00"
    assert mastery.apply_review_decay(status, stale, NOW) == decayed
    assert mastery.apply_review_decay(status, NOW, NOW) == status


# --- Question Studio: status -> target difficulty, with one rung of relief ----------------------


@pytest.mark.parametrize(
    ("status", "plain", "relieved"),
    [
        ("LOCKED", "EASY", "EASY"),
        ("INTRODUCED", "EASY", "EASY"),
        ("DEVELOPING", "MEDIUM", "EASY"),
        ("PROFICIENT", "MEDIUM", "EASY"),
        ("MASTERED", "HARD", "MEDIUM"),
        ("NOT_A_STATUS", "EASY", "EASY"),
    ],
)
def test_question_studio_targets(status, plain, relieved):
    assert adaptive.target_for(status).difficulty == plain
    assert adaptive.target_for(status, relieved=True).difficulty == relieved
    assert adaptive.target_for(
        SkillStatus(status) if status in STATUSES else status
    ).difficulty == (plain)


def test_question_studio_ranks_on_the_same_ladder():
    target = adaptive.target_for("DEVELOPING")
    ranked = sorted(["HARD", "EASY", "MEDIUM", "OFF"], key=lambda d: adaptive._rank(d, target))  # noqa: SLF001
    assert ranked == ["MEDIUM", "EASY", "HARD", "OFF"]


# --- Director: need weights, and "known" for prerequisites --------------------------------------


def test_director_need_weights():
    summaries = [(f"s-{s}", s) for s in STATUSES] + [("s-x", "NOT_A_STATUS")]
    assert director.need_weights(summaries) == {
        "s-INTRODUCED": ("INTRODUCED", 3),
        "s-DEVELOPING": ("DEVELOPING", 2),
        "s-PROFICIENT": ("PROFICIENT", 1),
    }


@pytest.mark.parametrize(
    ("prerequisite", "dependent"),
    [
        ("INTRODUCED", "LOCKED"),
        ("DEVELOPING", "LOCKED"),
        ("PROFICIENT", "INTRODUCED"),
        ("MASTERED", "INTRODUCED"),
    ],
)
def test_director_unlocks_a_skill_only_behind_a_known_prerequisite(prerequisite, dependent):
    # addition-within-ten needs counting-sets.
    counts = {"counting-sets": COUNTS[prerequisite]}
    resolved = director.resolve_skill_statuses(["addition-within-ten"], counts)
    assert resolved["counting-sets"] == prerequisite
    assert resolved["addition-within-ten"] == dependent


# --- AI tutor: known prerequisites and the learner level ----------------------------------------


@pytest.mark.parametrize(
    ("status", "known"),
    [(s, s in ("PROFICIENT", "MASTERED")) for s in STATUSES] + [("NOT_A_STATUS", False)],
)
def test_tutor_context_names_a_prerequisite_only_when_known(status, known):
    context = build_tutor_context(
        age_band="PATHFINDER",
        skill_id="addition-within-ten",
        hint_level=1,
        mastery_summaries=[{"skillId": "counting-sets", "status": status}],
    )
    assert bool(context.known_prerequisite_titles) is known


@pytest.mark.parametrize(
    ("status", "level"),
    [
        ("LOCKED", "NEW"),
        ("INTRODUCED", "NEW"),
        ("DEVELOPING", "PRACTISING"),
        ("PROFICIENT", "CONFIDENT"),
        ("MASTERED", "CONFIDENT"),
        (None, "NEW"),
        ("NOT_A_STATUS", "NEW"),
    ],
)
def test_tutor_learner_level(status, level):
    assert learner._level(status) == level  # noqa: SLF001


# --- Learning profile: known skills per subject -------------------------------------------------


def test_learning_profile_counts_known_skills():
    skills = [
        {"subject": "math", "status": s, "attempts": 0, "independentSuccesses": 0, "realms": []}
        for s in STATUSES
    ]
    (bucket,) = learning_profile._subjects(skills)  # noqa: SLF001
    assert bucket["known"] == 2


# --- Scoring: mastery milestones and the parent-facing level order ------------------------------


@pytest.mark.parametrize(
    ("level", "refs"),
    [
        ("LOCKED", []),
        ("INTRODUCED", []),
        ("DEVELOPING", []),
        ("PROFICIENT", ["patterns/PROFICIENT"]),
        ("MASTERED", ["patterns/PROFICIENT", "patterns/MASTERED"]),
    ],
)
def test_scoring_milestones(level, refs, monkeypatch):
    row = SimpleNamespace(
        learning_objective_code="patterns", recent_level=SkillStatus(level), last_practiced_at=None
    )

    class Rows:
        def for_child(self, child):
            return self

        def order_by(self, *_):
            return [row]

    monkeypatch.setattr(collectors.SkillProgress, "objects", Rows())
    facts = list(collectors.mastery_milestones(SimpleNamespace(created_at=None)))
    assert [f.source_ref for f in facts] == refs


def test_scoring_parent_level_order():
    assert [level.value for level in insights.MASTERY_LEVELS] == [
        "INTRODUCED",
        "DEVELOPING",
        "PROFICIENT",
        "MASTERED",
    ]


# --- ALE: understanding -------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("status", "secure"), [(s, s in ("PROFICIENT", "MASTERED")) for s in STATUSES]
)
def test_ale_understanding(status, secure):
    assert (ale.understanding(status, "INDEPENDENT", False) == "SECURE") is secure


# --- After the switch: every caller reads ALE's one table ---------------------------------------


def test_every_caller_reads_ales_one_mapping():
    from apps.ai import tutor_content
    from apps.education import ale_levels

    assert director.SKILL_NEED_WEIGHT is ale_levels.NEED_WEIGHT
    assert learning_profile._KNOWN is ale_levels.KNOWN  # noqa: SLF001
    assert ale._SECURE_STATUSES is ale_levels.KNOWN  # noqa: SLF001
    assert tutor_content.KNOWN_STATUSES is ale_levels.KNOWN
    assert dict(adaptive.TARGET_DIFFICULTY) == dict(ale_levels.TARGET_DIFFICULTY)
    assert adaptive.DIFFICULTY_RUNGS == ale_levels.DIFFICULTY_RUNGS
    assert collectors.MILESTONE_STATUSES == ale_levels.MILESTONES
    assert insights.MASTERY_LEVELS == ale_levels.PARENT_LEVELS
    assert ale_levels.STATUS_ORDER == tuple(SkillStatus.values)


def test_the_shared_table_is_read_only():
    from apps.education import ale_levels

    with pytest.raises(TypeError):
        ale_levels.NEED_WEIGHT["MASTERED"] = 9  # type: ignore[index]
    with pytest.raises(TypeError):
        ale_levels.TARGET_DIFFICULTY["MASTERED"] = "EASY"  # type: ignore[index]


def test_no_caller_keeps_its_own_copy_of_known():
    """The five copies of {PROFICIENT, MASTERED} are gone; only ALE's table names the pair."""
    import re
    from pathlib import Path

    apps = Path(__file__).resolve().parents[2]
    literal = re.compile(
        r"[({]\s*(?:SkillStatus\.|\")?PROFICIENT\"?\s*,\s*(?:SkillStatus\.|\")?MASTERED\b"
    )
    copies = sorted(
        str(path.relative_to(apps))
        for path in apps.rglob("*.py")
        if not {"tests", "migrations"} & set(path.parts)
        and path.name != "ale_levels.py"
        and literal.search(path.read_text())
    )
    assert copies == []


def test_the_vocabulary_module_imports_nothing_from_the_project():
    """`nge.v0` §4.1 rule 5: `ale_levels` is importable from any layer only because it imports
    nothing from the project. Only the standard library (for example `types`, `__future__`)."""
    import ast
    import sys
    from pathlib import Path

    from apps.education import ale_levels

    tree = ast.parse(Path(ale_levels.__file__).read_text())
    imported = []
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            assert node.level == 0, "relative import"
            imported.append(node.module or "")
        elif isinstance(node, ast.Import):
            imported.extend(alias.name for alias in node.names)
    roots = {name.split(".")[0] for name in imported}
    assert roots <= set(sys.stdlib_module_names) | {"__future__"}, roots
    assert not any(name == "apps" or name.startswith("apps.") for name in imported)
