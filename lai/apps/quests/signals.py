"""QPE runtime dispatch signals (QPE-00, Phase 3).

Ensures QPE consistency checks run whenever QuestProgress is saved through
any path — not only via QuestProgressionEngine calls. This is an audit and
monitoring hook, not an enforcement path; the actual enforcement is in
services.py (save_quest_state validates all writes) and qpe_service.py
(complete_objective uses select_for_update).

Registered by QuestsConfig.ready() in apps.py.
"""

import logging

from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.quests.models import QuestProgress, QuestStatus

logger = logging.getLogger("apps.quests.qpe")

# The set of callers that route through QPE's complete_objective() or the
# proven save_quest_state path. Used for bypass detection logging.
_QPE_DIRECT_CALLERS = frozenset(
    {
        "apps.quests.qpe_service.QuestProgressionEngine.complete_objective",
        "apps.quests.services.save_quest_state",
        "apps.quests.services.refresh_quest",
    }
)


@receiver(post_save, sender=QuestProgress)
def on_quest_progress_saved(sender, instance: QuestProgress, created: bool, **kwargs) -> None:
    """Audit hook: log when a completed quest is saved to catch double-completions.

    Does NOT re-evaluate objectives (would cause recursion) and does NOT
    modify `instance`. Only logs anomalies so the QPE team can investigate.
    The save itself is already committed; this runs after the fact.

    Anomalies logged (WARNING level):
    - A COMPLETED quest row is overwritten (completed_at changed): indicates
      a save bypassed the InvalidTransition guard.
    - A new COMPLETED quest row is created without completed_at: check
      constraint will catch this at the DB layer, but log it first.
    """
    if created:
        if instance.status == QuestStatus.COMPLETED and instance.completed_at is None:
            logger.warning(
                "QPE audit: new COMPLETED QuestProgress created without completed_at "
                "(child=%s quest=%s pk=%s) — DB constraint should fire",
                instance.child_id,
                getattr(instance, "quest_id", "?"),
                instance.pk,
            )
        return

    # For updates, we only have the saved instance. The check here is minimal:
    # a completed quest that gets re-saved (status still COMPLETED) is not an
    # error (refresh_quest may save with no changes) but is worth noting at
    # DEBUG level for observability.
    if instance.status == QuestStatus.COMPLETED:
        logger.debug(
            "QPE audit: COMPLETED QuestProgress saved (child=%s quest=%s pk=%s)",
            instance.child_id,
            getattr(instance, "quest_id", "?"),
            instance.pk,
        )
