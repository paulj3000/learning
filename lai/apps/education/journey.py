"""The Learning Journey (AP-05, Trello LAI-CORE-T74): one child's skill pathway, read-only.

A read model over records that already exist (ADR-033: no second progress or mastery model). It
adds no table, no threshold, no mastery rule and no write:

* pathway: the curriculum skills for the child's age band (`director.skills_for_age_band`), in
  export order. Age-adaptive through the band filter only, the same one the Director uses.
* status: the parent-facing level of the canonical `SkillProgress` row, read exactly as the
  learning profile and the parent insights read it (`learning_profile.current_level`: the
  stored level written by `mastery.apply_evidence`, review decay at read time). A skill with no
  graded evidence is `NOT_STARTED`. The journey never reports `LOCKED`.
* builds on: each authored prerequisite is a neutral, informational relation, with the
  prerequisite's own status and whether it belongs to the child's band. A prerequisite never
  changes the skill's status, whatever its band or progress (owner condition, 2026-12-16).
* links: the adventures the child can reach that practise the skill (step `objective_ids`), the
  island quests that span those adventures with the child's own quest state, and the AI Question
  Studio: published questions for the skill and the child's band, and the regions whose enabled
  pool names that skill.
* resume: the child's most recent ACTIVE adventure session and ACTIVE quest, and the skill
  practised most recently that is not mastered.

Informational only. Nothing gates on it: no travel, island exit, adventure, challenge or skill
consults the journey, and only `views.LearningJourneyView` imports it (pinned by
`tests/test_learning_journey.py`). Deterministic for a given database state and `now`; no AI, no
logging.
"""

from collections import defaultdict
from datetime import datetime

from django.db.models import Count
from django.utils import timezone

from apps.ai.tutor_content import get_skill
from apps.catalog.models import LearningObjective, Quest
from apps.game_sessions.models import AdventureSession, SessionKind, SessionStatus
from apps.progression.services import world_change_keys
from apps.quests.models import QuestProgress, QuestStatus

from . import director
from .learning_profile import current_level
from .models import SkillProgress, SkillStatus

#: A skill the child has no graded evidence for. A journey value, not a mastery status.
NOT_STARTED = "NOT_STARTED"
#: A quest the child has no state for.
QUEST_NOT_STARTED = "NOT_STARTED"
#: The only relation between a skill and its prerequisite: informational, never a lock.
BUILDS_ON = "BUILDS_ON"


def _question_studio_links(skill_ids: list[str], age_band: str) -> dict[str, dict]:
    """Per skill: published questions a child of this band could be served, and pool regions.

    Mirrors `question_studio.selection.eligible_revisions`: an ACTIVE revision, a grade that
    serves the band, a skill code the catalog knows. Only pools that name the skill are counted;
    a pool with no skill code draws on any skill and is not claimed for one.
    """
    from apps.question_studio import taxonomy
    from apps.question_studio.models import QuestionPool, QuestionRevision, RevisionStatus

    grades = [g for g in taxonomy.Grade.values if age_band in taxonomy.bands_for_grade(g)]
    counts = dict(
        QuestionRevision.objects.filter(
            status=RevisionStatus.ACTIVE,
            grade__in=grades,
            skill_code__in=skill_ids,
        )
        .filter(skill_code__in=LearningObjective.objects.values("code"))
        .order_by()
        .values("skill_code")
        .annotate(n=Count("id"))
        .values_list("skill_code", "n")
    )
    regions: dict[str, set[str]] = defaultdict(set)
    for skill_code, region_id in QuestionPool.objects.filter(
        enabled=True, skill_code__in=skill_ids
    ).values_list("skill_code", "region_id"):
        regions[skill_code].add(region_id)
    return {
        skill_id: {
            "publishedQuestionCount": counts.get(skill_id, 0),
            "poolRegionIds": sorted(regions.get(skill_id, ())),
        }
        for skill_id in skill_ids
    }


def _resume(sessions: list[dict], quest_rows: list[QuestProgress]) -> dict:
    active_session = next((s for s in sessions if s["status"] == SessionStatus.ACTIVE), None)
    active_quest = next((q for q in quest_rows if q.status == QuestStatus.ACTIVE), None)
    return {
        "adventure": (
            {
                "adventureSlug": active_session["adventure__slug"],
                "title": active_session["adventure__title"],
                "sessionId": str(active_session["id"]),
                "lastActivityAt": active_session["last_activity_at"].isoformat(),
            }
            if active_session
            else None
        ),
        "quest": (
            {
                "questSlug": active_quest.quest.slug,
                "title": active_quest.quest.title,
                "currentStageId": active_quest.current_stage_id,
                "lastUpdatedAt": active_quest.last_updated_at.isoformat(),
            }
            if active_quest
            else None
        ),
    }


def skill_status(row: SkillProgress | None, now: str) -> str:
    """Evidence only: `NOT_STARTED` without graded evidence, else the canonical level.

    Takes no prerequisite input, so no prerequisite (in the band or not) can change it. The
    stored level of a practised skill is never LOCKED (`mastery.apply_evidence`); were one ever
    stored, it reads as just started, as the parent insights read it.
    """
    if row is None or not row.exposure_count:
        return NOT_STARTED
    level = current_level(row, now)
    return SkillStatus.INTRODUCED if level == SkillStatus.LOCKED else str(level)


def learning_journey(child, *, now: datetime | None = None) -> dict:
    """The child's Learning Journey. See the module docstring for every rule."""
    now_iso = (now or timezone.now()).isoformat()
    age_band = child.age_band
    skill_ids = director.skills_for_age_band(age_band)
    in_band = set(skill_ids)
    catalog_skills = {skill_id: get_skill(skill_id) for skill_id in skill_ids}
    prerequisite_ids = {
        p for skill in catalog_skills.values() if skill for p in skill.prerequisite_skill_ids
    }

    # Out-of-band prerequisites too, so "builds on" can show their real status.
    progress_rows = {
        row.learning_objective_code: row
        for row in SkillProgress.objects.for_child(child).filter(
            learning_objective_code__in=in_band | prerequisite_ids
        )
    }
    status_of = {code: skill_status(progress_rows.get(code), now_iso) for code in in_band}
    for code in prerequisite_ids - in_band:
        status_of[code] = skill_status(progress_rows.get(code), now_iso)

    sessions = list(
        AdventureSession.objects.for_child(child)
        .filter(kind=SessionKind.ADVENTURE, adventure__isnull=False)
        .order_by("-last_activity_at", "-started_at")
        .values("id", "status", "last_activity_at", "adventure__slug", "adventure__title")
    )
    completed_slugs = {
        s["adventure__slug"] for s in sessions if s["status"] == SessionStatus.COMPLETED
    }
    quest_rows = list(
        QuestProgress.objects.for_child(child).select_related("quest").order_by("-last_updated_at")
    )
    quest_state = {row.quest.slug: row.status for row in quest_rows}

    candidates = director.candidate_adventures(age_band, world_change_keys(child))
    by_slug = {c.slug: c for c in candidates}
    adventures_by_skill: dict[str, list[director.Candidate]] = defaultdict(list)
    for candidate in sorted(candidates, key=lambda c: (c.title.casefold(), c.slug)):
        for objective_id in candidate.objective_ids:
            adventures_by_skill[objective_id].append(candidate)

    quests = (
        Quest.objects.filter(active=True, age_bands__contains=[age_band])
        .filter(adventures__slug__in=list(by_slug))
        .distinct()
        .prefetch_related("adventures")
        .order_by("sort_order", "slug")
    )
    quests_by_adventure: dict[str, list[Quest]] = defaultdict(list)
    for quest in quests:
        for adventure in quest.adventures.all():
            if adventure.slug in by_slug:
                quests_by_adventure[adventure.slug].append(quest)

    studio = _question_studio_links(skill_ids, age_band)
    domains = dict(
        LearningObjective.objects.filter(code__in=skill_ids).values_list("code", "domain")
    )

    skills = []
    for skill_id in skill_ids:
        skill = catalog_skills[skill_id]
        row = progress_rows.get(skill_id)
        status = status_of[skill_id]
        practiced = status != NOT_STARTED
        linked = adventures_by_skill.get(skill_id, [])
        seen_quests: dict[str, Quest] = {}
        for candidate in linked:
            for quest in quests_by_adventure.get(candidate.slug, []):
                seen_quests.setdefault(quest.slug, quest)
        builds_on = []
        for prerequisite_id in skill.prerequisite_skill_ids if skill else ():
            prerequisite = get_skill(prerequisite_id)
            builds_on.append(
                {
                    "relation": BUILDS_ON,
                    "skillId": prerequisite_id,
                    "title": prerequisite.title if prerequisite else prerequisite_id,
                    "sameAgeBand": prerequisite_id in in_band,
                    "status": status_of.get(prerequisite_id, NOT_STARTED),
                }
            )
        skills.append(
            {
                "skillId": skill_id,
                "title": skill.title if skill else skill_id,
                "description": skill.description if skill else "",
                "domain": domains.get(skill_id),
                "status": status,
                "practiced": practiced,
                "needsReview": bool(practiced and row.recent_level and status != row.recent_level),
                "lastPracticedAt": (
                    row.last_practiced_at.isoformat() if row and row.last_practiced_at else None
                ),
                "buildsOn": builds_on,
                "adventures": [
                    {
                        "adventureSlug": c.slug,
                        "title": c.title,
                        "completed": c.slug in completed_slugs,
                    }
                    for c in linked
                ],
                "quests": [
                    {
                        "questSlug": quest.slug,
                        "title": quest.title,
                        "status": quest_state.get(quest.slug, QUEST_NOT_STARTED),
                    }
                    for quest in sorted(seen_quests.values(), key=lambda q: (q.sort_order, q.slug))
                ],
                "questionStudio": studio[skill_id],
            }
        )

    practiced_open = [s for s in skills if s["practiced"] and s["status"] != SkillStatus.MASTERED]
    continue_skill = max(practiced_open, key=lambda s: s["lastPracticedAt"] or "", default=None)
    resume = _resume(sessions, quest_rows)
    resume["skillId"] = continue_skill["skillId"] if continue_skill else None

    return {
        "ageBand": age_band,
        "skills": skills,
        "summary": {
            "skillCount": len(skills),
            "practicedCount": sum(1 for s in skills if s["practiced"]),
            "masteredCount": sum(1 for s in skills if s["status"] == SkillStatus.MASTERED),
        },
        "resume": resume,
    }
