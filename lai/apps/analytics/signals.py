"""Signal handlers for the Learning Analytics Engine (ADR-095).

Listens to ``post_save`` on ``SkillEvidence`` to update the daily
``LearningHistoryEntry`` for the evidence's UTC day.  The snapshot and
recommendation refresh are intentionally *not* triggered here: they are
more expensive and are called on demand by the API views (refresh-on-read)
or by a management command for bulk rebuilds.
"""

from __future__ import annotations

import logging
from datetime import UTC

from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.education.models import SkillEvidence

logger = logging.getLogger("lai.analytics")


@receiver(post_save, sender=SkillEvidence)
def on_skill_evidence_saved(sender, instance: SkillEvidence, created: bool, **kwargs) -> None:
    if not created:
        return
    utc_date = instance.observed_at.astimezone(UTC).date()
    try:
        from .services import update_history_entry

        update_history_entry(instance.child, utc_date)
    except Exception:
        logger.exception(
            "LAE: failed to update learning history entry for child=%s date=%s",
            instance.child_id,
            utc_date,
        )
