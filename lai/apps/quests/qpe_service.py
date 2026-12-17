"""Quest and Progression Engine (QPE-00, ADR-091): centralized quest lifecycle coordinator.

This module is the single public entry point for all quest lifecycle decisions. It wraps the
existing engine, services and models without duplicating them. Callers that previously reached
into `services` or `engine` directly should migrate to `QuestProgressionEngine` over time.

Owned responsibilities (ADR-091):
- Quest availability computation (LOCKED / AVAILABLE / ACTIVE / COMPLETED / REPEATABLE)
- Quest initiation and continuation
- Objective completion and idempotency
- Prerequisite evaluation and circular-dependency detection
- Progression eligibility for rewards, achievements and unlocks
- Cross-quest context building

Not owned (boundaries from spec section 6):
- Scoring policies and award ledger (apps.scoring)
- World-state persistence (apps.progression)
- Navigation graph (apps.regions / game/navigation)
- Adaptive learning decisions (apps.education / ALE)
- Dynamic adventure director recommendations (DAD)
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum

from django.db import transaction
from django.utils import timezone

from apps.catalog.models import Quest
from apps.quests import engine
from apps.quests.models import QuestProgress, QuestStatus
from apps.quests.services import (
    QuestUnavailable,
    build_context,
    grant_quest_completion_rewards,
    start_quest,
)
from apps.quests.realm_integration import RealmQuestRegistry


# ---------------------------------------------------------------------------
# Public value types
# ---------------------------------------------------------------------------


class QuestAvailability(str, Enum):
    """Computed availability for one quest and child pair.

    Separated from QuestStatus deliberately: availability is a derived view
    over lifecycle state plus prerequisites, not a persisted column (spec s7).
    """

    LOCKED = "LOCKED"
    AVAILABLE = "AVAILABLE"
    ACTIVE = "ACTIVE"
    COMPLETED = "COMPLETED"
    REPEATABLE = "REPEATABLE"


@dataclass(frozen=True)
class ObjectiveResult:
    objective_id: str
    already_complete: bool
    now_complete: bool
    quest_advanced: bool
    quest_just_completed: bool


@dataclass(frozen=True)
class QuestStartResult:
    progress: QuestProgress
    created: bool


@dataclass(frozen=True)
class QuestCompletionResult:
    progress: QuestProgress
    rewards: list


@dataclass(frozen=True)
class PrerequisiteGraphValidation:
    valid: bool
    issues: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class QuestJournalEntry:
    quest_id: str
    title: str
    summary: str
    availability: QuestAvailability
    stage_count: int
    stages_completed: int
    current_stage_title: str
    completed_objective_ids: list[str]
    giver_npc_id: str | None


@dataclass(frozen=True)
class QuestJournalData:
    entries: list[QuestJournalEntry]
    child_id: str


@dataclass(frozen=True)
class RewardEligibility:
    """A reward the child is eligible for upon quest completion.

    QPE supplies eligibility context; the scoring app owns issuance.
    """

    quest_slug: str
    reward_rule_id: str
    currency: str
    amount: int


@dataclass(frozen=True)
class CrossRealmQuestState:
    """Consolidated quest progression view across all realms."""

    child_id: str
    quest_availabilities: dict[str, QuestAvailability]
    active_chain_ids: list[str]
    next_suggested_quest_slug: str | None


# ---------------------------------------------------------------------------
# Main engine
# ---------------------------------------------------------------------------


class QuestProgressionEngine:
    """Central coordinator for quest lifecycle and progression eligibility.

    Usage::

        engine = QuestProgressionEngine()
        availability = engine.get_quest_availability(child, quest)
        if availability == QuestAvailability.AVAILABLE:
            result = engine.start_quest(child, quest)
    """

    # --- availability -------------------------------------------------------

    def get_quest_availability(self, child, quest: Quest) -> QuestAvailability:
        """Compute the current availability of a quest for a child.

        Never raises; always returns one of the five QuestAvailability values.
        """
        progress = (
            QuestProgress.objects.for_child(child).filter(quest=quest).first()
        )
        if progress is not None:
            if progress.status == QuestStatus.COMPLETED:
                if self._is_repeatable(quest):
                    return QuestAvailability.REPEATABLE
                return QuestAvailability.COMPLETED
            return QuestAvailability.ACTIVE

        # No existing progress: check eligibility
        if not quest.active or child.age_band not in (quest.age_bands or []):
            return QuestAvailability.LOCKED

        context = build_context(child)
        if not engine.conditions_hold(quest.source.get("prerequisites", []), context):
            return QuestAvailability.LOCKED

        # Also check the in-process registry for realm-defined prerequisites
        # that may not appear in the quest's authored source JSON.
        spec = RealmQuestRegistry.get_prerequisites(quest.slug)
        if spec is not None:
            for required_slug in spec.required_quest_slugs:
                if required_slug not in context.completed_quest_ids:
                    return QuestAvailability.LOCKED
            for required_key in spec.required_world_change_keys:
                if required_key not in context.world_change_keys:
                    return QuestAvailability.LOCKED

        return QuestAvailability.AVAILABLE

    def _is_repeatable(self, quest: Quest) -> bool:
        """True if the quest's authored source declares it repeatable."""
        return bool(quest.source.get("repeatable", False))

    def get_all_quest_availabilities(self, child) -> dict[str, QuestAvailability]:
        """Return availability for every active quest in the catalog.

        Builds the context once and evaluates each quest, so callers building
        a journal or map view pay one context query instead of N.
        """
        context = build_context(child)
        progresses = {
            p.quest_id: p
            for p in QuestProgress.objects.for_child(child).select_related("quest")
        }
        result: dict[str, QuestAvailability] = {}
        for quest in Quest.objects.filter(active=True):
            progress = progresses.get(quest.pk)
            if progress is not None:
                if progress.status == QuestStatus.COMPLETED:
                    av = (
                        QuestAvailability.REPEATABLE
                        if self._is_repeatable(quest)
                        else QuestAvailability.COMPLETED
                    )
                else:
                    av = QuestAvailability.ACTIVE
            elif child.age_band not in (quest.age_bands or []):
                av = QuestAvailability.LOCKED
            elif not engine.conditions_hold(
                quest.source.get("prerequisites", []), context
            ):
                av = QuestAvailability.LOCKED
            else:
                # Check realm-registry prerequisites
                spec = RealmQuestRegistry.get_prerequisites(quest.slug)
                registry_locked = False
                if spec is not None:
                    for required_slug in spec.required_quest_slugs:
                        if required_slug not in context.completed_quest_ids:
                            registry_locked = True
                            break
                    if not registry_locked:
                        for required_key in spec.required_world_change_keys:
                            if required_key not in context.world_change_keys:
                                registry_locked = True
                                break
                av = QuestAvailability.LOCKED if registry_locked else QuestAvailability.AVAILABLE
            result[quest.slug] = av
        return result

    # --- lifecycle ----------------------------------------------------------

    def start_quest_for_child(self, child, quest: Quest) -> QuestStartResult:
        """Start a quest. Idempotent: returns the existing progress if already started.

        Raises QuestUnavailable when the quest is inactive, the child's age band
        is not covered, or the prerequisites do not hold.
        """
        progress, created = start_quest(child, quest)
        return QuestStartResult(progress=progress, created=created)

    @transaction.atomic
    def complete_objective(
        self, child, quest: Quest, objective_id: str, evidence: dict | None = None
    ) -> ObjectiveResult:
        """Record one objective as complete and advance the quest if warranted.

        Idempotent: calling twice with the same objective_id is safe. The
        `evidence` parameter is reserved for future server-side verification
        hooks; callers may pass None. The actual evaluation is always done by
        the server-side context (apps.quests.engine), never by the client's
        evidence claim.
        """
        progress = (
            QuestProgress.objects.for_child(child)
            .select_for_update(of=("self",))
            .select_related("quest")
            .filter(quest=quest)
            .first()
        )
        if progress is None or progress.status == QuestStatus.COMPLETED:
            return ObjectiveResult(
                objective_id=objective_id,
                already_complete=True,
                now_complete=False,
                quest_advanced=False,
                quest_just_completed=False,
            )

        already = objective_id in progress.completed_objective_ids

        # Let the engine decide whether the full quest advances
        from apps.quests.services import refresh_quest

        update = refresh_quest(progress)
        now_complete = objective_id in update.progress.completed_objective_ids

        return ObjectiveResult(
            objective_id=objective_id,
            already_complete=already,
            now_complete=now_complete,
            quest_advanced=update.result.changed,
            quest_just_completed=update.result.just_completed,
        )

    def get_active_quests(self, child) -> list[QuestProgress]:
        return list(
            QuestProgress.objects.for_child(child)
            .filter(status=QuestStatus.ACTIVE)
            .select_related("quest")
            .order_by("started_at")
        )

    def get_completed_quests(self, child) -> list[QuestProgress]:
        return list(
            QuestProgress.objects.for_child(child)
            .filter(status=QuestStatus.COMPLETED)
            .select_related("quest")
            .order_by("completed_at")
        )

    # --- quest journal -------------------------------------------------------

    def get_quest_journal(self, child) -> QuestJournalData:
        """Build the full journal data for a child.

        Returns active, available and completed quests in display order.
        Only quests the child's age band qualifies for are included.
        """
        availabilities = self.get_all_quest_availabilities(child)
        progresses = {
            p.quest.slug: p
            for p in QuestProgress.objects.for_child(child).select_related("quest")
        }
        entries: list[QuestJournalEntry] = []

        for quest in Quest.objects.filter(active=True).order_by("sort_order", "slug"):
            av = availabilities.get(quest.slug, QuestAvailability.LOCKED)
            if av == QuestAvailability.LOCKED:
                continue
            source = quest.source or {}
            stages = source.get("stages", [])
            progress = progresses.get(quest.slug)
            completed_stage_ids: list[str] = (
                list(progress.completed_stage_ids) if progress else []
            )
            completed_objective_ids: list[str] = (
                list(progress.completed_objective_ids) if progress else []
            )
            # Current stage title
            current_stage_id = (
                progress.current_stage_id if progress else source.get("entryStageId", "")
            )
            current_stage = next(
                (s for s in stages if s.get("id") == current_stage_id), None
            )
            current_stage_title = (current_stage or {}).get("title", "") or ""

            entries.append(
                QuestJournalEntry(
                    quest_id=quest.slug,
                    title=source.get("title", quest.slug),
                    summary=source.get("summary", ""),
                    availability=av,
                    stage_count=len(stages),
                    stages_completed=len(completed_stage_ids),
                    current_stage_title=current_stage_title,
                    completed_objective_ids=completed_objective_ids,
                    giver_npc_id=source.get("giverNpcId"),
                )
            )
        return QuestJournalData(entries=entries, child_id=str(child.pk))

    # --- scoring integration (QPE-06) ----------------------------------------

    def get_quest_completion_rewards(
        self, child, quest: Quest
    ) -> list[RewardEligibility]:
        """Return what rewards the child is eligible for upon quest completion.

        Delegates actual award issuance to apps.scoring — QPE only supplies
        eligibility context. The scoring ledger's idempotency key ensures
        a replay grants nothing a second time.
        """
        from apps.catalog.models import RewardRule

        progress = (
            QuestProgress.objects.for_child(child).filter(quest=quest).first()
        )
        if progress is None or progress.status != QuestStatus.COMPLETED:
            return []

        rules = RewardRule.objects.filter(
            trigger__type="QUEST_COMPLETED",
            trigger__questId=quest.slug,
        ).order_by("rule_id")

        result: list[RewardEligibility] = []
        for rule in rules:
            body = rule.body or {}
            result.append(
                RewardEligibility(
                    quest_slug=quest.slug,
                    reward_rule_id=str(rule.rule_id),
                    currency=body.get("currency", "XP"),
                    amount=body.get("amount", 0),
                )
            )
        return result

    # --- cross-realm progression (QPE-13) ------------------------------------

    def get_cross_realm_quest_state(self, child) -> CrossRealmQuestState:
        """Return a consolidated quest progression view across all realms.

        Shows progress chains and suggests the next eligible activity. Used
        by the Dynamic Adventure Director and the Quest Journal.
        """
        availabilities = self.get_all_quest_availabilities(child)

        # Find active chains: a chain is active if at least one of its quests
        # is ACTIVE or AVAILABLE (not all LOCKED, not all COMPLETED).
        active_chain_ids: list[str] = []
        for chain in RealmQuestRegistry.get_all_chains():
            statuses = [
                availabilities.get(slug, QuestAvailability.LOCKED)
                for slug in chain.quest_slugs
            ]
            has_active_or_available = any(
                s in (QuestAvailability.ACTIVE, QuestAvailability.AVAILABLE)
                for s in statuses
            )
            if has_active_or_available:
                active_chain_ids.append(chain.chain_id)

        # Suggest the first ACTIVE quest; if none, the first AVAILABLE one.
        suggested: str | None = None
        active_quests = [
            slug for slug, av in availabilities.items()
            if av == QuestAvailability.ACTIVE
        ]
        if active_quests:
            suggested = active_quests[0]
        else:
            available_quests = [
                slug for slug, av in availabilities.items()
                if av == QuestAvailability.AVAILABLE
            ]
            if available_quests:
                suggested = available_quests[0]

        return CrossRealmQuestState(
            child_id=str(child.pk),
            quest_availabilities=availabilities,
            active_chain_ids=active_chain_ids,
            next_suggested_quest_slug=suggested,
        )

    # --- prerequisite graph validation --------------------------------------

    def validate_prerequisite_graph(
        self, quests: list[Quest] | None = None
    ) -> PrerequisiteGraphValidation:
        """Validate all quest prerequisites for circular dependencies and missing references.

        If `quests` is None, validates the entire active catalog.
        Returns a PrerequisiteGraphValidation with `valid=True` or a list of issues.
        """
        if quests is None:
            quests = list(Quest.objects.filter(active=True))

        slug_set = {q.slug for q in quests}
        slug_to_quest = {q.slug: q for q in quests}
        issues: list[str] = []

        # Build adjacency: quest_slug -> set of required quest_slugs
        graph: dict[str, set[str]] = {}
        for quest in quests:
            source = quest.source or {}
            prerequisites = source.get("prerequisites", [])
            required_quests: set[str] = set()
            for cond in prerequisites:
                if cond.get("type") == "QUEST_COMPLETED":
                    dep_id = cond.get("questId", "")
                    if dep_id:
                        required_quests.add(dep_id)
                        if dep_id not in slug_set:
                            issues.append(
                                f"Quest '{quest.slug}' prerequisite references unknown "
                                f"quest '{dep_id}'"
                            )
            graph[quest.slug] = required_quests

        # Detect cycles using DFS
        def has_cycle(start: str) -> bool:
            visited: set[str] = set()
            stack: set[str] = set()

            def dfs(node: str) -> bool:
                visited.add(node)
                stack.add(node)
                for neighbor in graph.get(node, set()):
                    if neighbor not in visited:
                        if dfs(neighbor):
                            return True
                    elif neighbor in stack:
                        return True
                stack.discard(node)
                return False

            return dfs(start)

        for slug in graph:
            if has_cycle(slug):
                issues.append(
                    f"Quest '{slug}' has a circular prerequisite dependency"
                )

        return PrerequisiteGraphValidation(valid=len(issues) == 0, issues=issues)
