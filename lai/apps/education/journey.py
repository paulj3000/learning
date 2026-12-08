"""The Learning Journey (AP-05, Trello LAI-CORE-T74): one child's skill pathway, read-only.

A read model over records that already exist. It adds no table, no threshold and no write:

* pathway: the curriculum skills for the child's age band (`director.skills_for_age_band`), in
  export order, which lists every prerequisite before the skills that need it. Age-adaptive
  through the band filter only, the same one the Director uses.
* status: the Director's rules exactly (`director.mastery_summaries`): server-derived
  `SkillProgress` counters, prerequisites resolved recursively, review decay at read time. A
  skill with no graded evidence is never shown as practised, and nothing here can raise a
  status: quest state is client-projected (`quests.services.save_quest_state`), so a completed
  quest or adventure is listed beside a skill, never counted towards it.
* links: the adventures the child can reach that practise the skill (step `objective_ids`), the
  island quests that span those adventures with the child's own quest state, and the AI Question
  Studio: published questions for the skill and the child's band, and the regions whose enabled
  pool draws on that skill.
* resume: the child's most recent ACTIVE adventure session and ACTIVE quest, and the skill
  practised most recently that is not mastered.

Nothing here gates play. Leaving an island, travelling, and starting any adventure never consult
the journey (AP-05: "do not block island exit on skill completion"). Deterministic for a given
database state and `now`; no AI, no logging of child data.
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

from . import director, mastery
from .models import SkillProgress, SkillStatus

#: A quest the child has no state for.
QUEST_NOT_STARTED = "NOT_STARTED"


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


def learning_journey(child, *, now: datetime | None = None) -> dict:
    """The child's Learning Journey. See the module docstring for every rule."""
    now_iso = (now or timezone.now()).isoformat()
    age_band = child.age_band
    skill_ids = director.skills_for_age_band(age_band)

    progress_rows = {
        row.learning_objective_code: row
        for row in SkillProgress.objects.for_child(child).filter(
            learning_objective_code__in=skill_ids
        )
    }
    counts_by_skill = {code: mastery.counts_of(row) for code, row in progress_rows.items()}
    raw = director.resolve_skill_statuses(skill_ids, counts_by_skill)
    statuses = dict(director.mastery_summaries(skill_ids, counts_by_skill, now_iso))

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
        skill = get_skill(skill_id)
        row = progress_rows.get(skill_id)
        practiced = bool(row and row.exposure_count)
        status = statuses[skill_id]
        linked = adventures_by_skill.get(skill_id, [])
        seen_quests: dict[str, Quest] = {}
        for candidate in linked:
            for quest in quests_by_adventure.get(candidate.slug, []):
                seen_quests.setdefault(quest.slug, quest)
        skills.append(
            {
                "skillId": skill_id,
                "title": skill.title,
                "description": skill.description,
                "domain": domains.get(skill_id),
                "prerequisiteSkillIds": list(skill.prerequisite_skill_ids),
                "status": status,
                "practiced": practiced,
                "needsReview": status != raw[skill_id],
                "lastPracticedAt": (
                    row.last_practiced_at.isoformat() if row and row.last_practiced_at else None
                ),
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
