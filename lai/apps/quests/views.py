"""Quest state outside region play (AMP-03). Child-scoped, bearer-only (LAI-0403).

GET    children/{id}/quests/              every quest this child has started or finished
PUT    children/{id}/quests/{slug}/       save the state the client's quest engine projected
DELETE children/{id}/quests/              a parent clears the child's quest progress
GET    children/{id}/quest-journal/       QPE-12 centralized journal (availability + progress)

Starting a quest stays `quests/{slug}/accept/` (TR-5), which checks the age band and the
prerequisites. PUT is a validated write (`services.save_quest_state`): only the quest's own
stage and objective ids, completed lists that only grow, and never a change to a finished quest.
What a stage or the quest's completion owes is decided here from the catalog quest, never from
the request: the authored world changes of each newly completed stage and of the completion, the
completion's NPC memory flags, and the `QUEST_COMPLETED` reward rules (each fires once per child).
Sending the same state again changes nothing and grants nothing.
"""

from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import APIException, NotFound
from rest_framework.response import Response

from apps.game_sessions.serializers import ClosedSerializer
from apps.game_sessions.services import InvalidTransition, ProgressNotFound
from apps.progression.npcs import set_memory_flags
from apps.progression.services import record_world_change
from apps.users.scoping import ChildScopedAPIView

from . import engine
from .models import QuestProgress, QuestStatus
from .services import (
    QuestUpdate,
    claim_is_proven,
    grant_quest_completion_rewards,
    save_quest_state,
)


class QuestStateRejected(APIException):
    status_code = 409
    default_code = "invalid_transition"
    default_detail = "That quest cannot change that way."


def quest_body(progress: QuestProgress) -> dict:
    return {
        "id": str(progress.pk),
        "questId": progress.quest.slug,
        "status": progress.status,
        "currentStageId": progress.current_stage_id,
        "completedStageIds": list(progress.completed_stage_ids),
        "completedObjectiveIds": list(progress.completed_objective_ids),
        "startedAt": progress.started_at.isoformat(),
        "lastUpdatedAt": progress.last_updated_at.isoformat(),
        "completedAt": progress.completed_at.isoformat() if progress.completed_at else None,
    }


class QuestStateWrite(ClosedSerializer):
    status = serializers.ChoiceField(choices=QuestStatus.values)
    currentStageId = serializers.CharField(max_length=100)
    completedStageIds = serializers.ListField(
        child=serializers.CharField(max_length=100), max_length=100
    )
    completedObjectiveIds = serializers.ListField(
        child=serializers.CharField(max_length=100), max_length=200
    )


class QuestListView(ChildScopedAPIView):
    def get(self, request, child_id):
        rows = self.scoped(QuestProgress.objects.select_related("quest")).order_by("started_at")
        return Response({"quests": [quest_body(row) for row in rows]})

    def delete(self, request, child_id):
        # D6 (owner, 2026-12-31): the parent's quest clear is the explicit erasure event, so an
        # island selection built on the erased progress goes in the same transaction. Not flag
        # gated. If the island cannot judge a stored rule, the whole clear rolls back (the quest
        # rows stay) and the caller gets a safe, retryable refusal that names no slot or rule.
        from apps.personal_island.erasure_rule import (
            IslandConfigurationError,
            remove_unqualified_selections,
        )

        try:
            with transaction.atomic():
                self.scoped(QuestProgress.objects).delete()
                remove_unqualified_selections(self.child)
        except IslandConfigurationError:
            raise _island_unavailable() from None
        return Response(status=204)


def _island_unavailable() -> APIException:
    error = type(
        "IslandConfigurationRefusal",
        (APIException,),
        {"status_code": 503, "default_code": "island_configuration_error"},
    )
    return error("Your changes were not made. Please try again later.")


def _same_state(progress: QuestProgress, data: dict) -> bool:
    return (
        progress.status == data["status"]
        and progress.current_stage_id == data["currentStageId"]
        and list(progress.completed_stage_ids) == list(data["completedStageIds"])
        and list(progress.completed_objective_ids) == list(data["completedObjectiveIds"])
    )


class QuestStateView(ChildScopedAPIView):
    def put(self, request, child_id, quest_slug):
        body = QuestStateWrite(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        progress = (
            self.scoped(QuestProgress.objects.select_related("quest"))
            .filter(quest__slug=quest_slug)
            .first()
        )
        if progress is None:
            raise NotFound
        if _same_state(progress, data):
            return Response({"quest": quest_body(progress), "rewardMessages": [], "newItemIds": []})
        if data["status"] == QuestStatus.COMPLETED:
            # A quest completes only by leaving a stage that has nowhere to go next
            # (`advanceQuest`), so that stage must be finished and be an authored last stage.
            final = next(
                (
                    stage
                    for stage in progress.quest.source.get("stages", [])
                    if stage.get("id") == data["currentStageId"]
                ),
                None,
            )
            if (
                final is None
                or final.get("nextStageId")
                or data["currentStageId"] not in data["completedStageIds"]
            ):
                raise QuestStateRejected
        # The client's lists are claims, never proof: what they newly claim must hold on the server.
        if not claim_is_proven(
            self.child,
            progress.quest,
            progress,
            data["completedStageIds"],
            data["completedObjectiveIds"],
        ):
            raise QuestStateRejected
        before_stages = set(progress.completed_stage_ids)
        was_active = progress.status == QuestStatus.ACTIVE
        with transaction.atomic():
            try:
                saved = save_quest_state(
                    self.child,
                    progress.pk,
                    status=data["status"],
                    current_stage_id=data["currentStageId"],
                    completed_stage_ids=list(dict.fromkeys(data["completedStageIds"])),
                    completed_objective_ids=list(dict.fromkeys(data["completedObjectiveIds"])),
                )
            except ProgressNotFound:
                raise NotFound from None
            except InvalidTransition:
                raise QuestStateRejected from None
            just_completed = was_active and saved.status == QuestStatus.COMPLETED
            source = saved.quest.source
            stages = {stage.get("id"): stage for stage in source.get("stages", [])}
            changes = [
                change
                for stage_id in saved.completed_stage_ids
                if stage_id not in before_stages
                for change in stages.get(stage_id, {}).get("worldChanges", [])
            ]
            completion = source.get("completion", {}) or {}
            if just_completed:
                changes.extend(completion.get("worldChanges", []))
            for change in changes:
                record_world_change(
                    self.child,
                    location_slug=change["locationSlug"],
                    change_type=change["changeType"],
                    change_key=change["changeKey"],
                    source_session_id=f"quest:{saved.quest.slug}",
                )
            messages, new_items = [], []
            if just_completed:
                for entry in completion.get("setsNpcMemoryFlags", []) or []:
                    if isinstance(entry, dict) and entry.get("npcId"):
                        set_memory_flags(self.child, entry["npcId"], entry.get("flags", []))
                update = QuestUpdate(
                    progress=saved,
                    result=engine.AdvanceResult(
                        state=engine.QuestState(
                            status=saved.status, current_stage_id=saved.current_stage_id
                        ),
                        changed=True,
                        just_completed=True,
                    ),
                )
                for reward in grant_quest_completion_rewards(self.child, [update]):
                    if reward.grant.granted:
                        if reward.rule.message:
                            messages.append(reward.rule.message)
                        new_items.extend(reward.grant.new_item_ids)
        return Response(
            {"quest": quest_body(saved), "rewardMessages": messages, "newItemIds": new_items}
        )


class CompleteObjectiveView(ChildScopedAPIView):
    """QPE runtime endpoint: server-authoritative objective completion (QPE-04).

    POST children/{id}/quests/{slug}/objectives/{objective_id}/complete/

    Records an objective as complete and advances the quest via
    QuestProgressionEngine.complete_objective(). Idempotent: posting the
    same objective twice returns the same result without side effects.

    The client must NOT be trusted to declare objectives complete: this
    endpoint evaluates server-side state via apps.quests.engine. The
    client posts as a signal that it believes the objective is done;
    the server decides if that is true based on world state.
    """

    def post(self, request, child_id, quest_slug, objective_id):
        from apps.catalog.models import Quest
        from apps.quests.qpe_service import QuestProgressionEngine

        try:
            quest = Quest.objects.get(slug=quest_slug, active=True)
        except Quest.DoesNotExist:
            raise NotFound from None

        qpe = QuestProgressionEngine()
        result = qpe.complete_objective(self.child, quest, objective_id)
        return Response(
            {
                "objectiveId": result.objective_id,
                "alreadyComplete": result.already_complete,
                "nowComplete": result.now_complete,
                "questAdvanced": result.quest_advanced,
                "questJustCompleted": result.quest_just_completed,
            }
        )


class QuestJournalView(ChildScopedAPIView):
    """QPE-12: centralized quest journal (GET only, child-scoped).

    Returns every quest that is not LOCKED for this child: active, available
    and completed quests with their current progress and objective status.
    The response is built server-side by the QuestProgressionEngine so the
    client does not need to hold quest definitions locally.
    """

    def get(self, request, child_id):
        from apps.quests.qpe_service import QuestProgressionEngine

        qpe = QuestProgressionEngine()
        journal = qpe.get_quest_journal(self.child)
        return Response(
            {
                "journal": [
                    {
                        "questId": entry.quest_id,
                        "title": entry.title,
                        "summary": entry.summary,
                        "availability": entry.availability.value,
                        "stageCount": entry.stage_count,
                        "stagesCompleted": entry.stages_completed,
                        "currentStageTitle": entry.current_stage_title,
                        "completedObjectiveIds": entry.completed_objective_ids,
                        "giverNpcId": entry.giver_npc_id,
                    }
                    for entry in journal.entries
                ]
            }
        )
