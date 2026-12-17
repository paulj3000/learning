"""Learning Analytics Engine models (ADR-095, LAE-00).

Three append-friendly tables that sit *above* the authoritative educational records
(`education.SkillEvidence`, `education.SkillProgress`) without duplicating them.

    SkillEvidence / SkillProgress  (education, authoritative)
            |
            v
    LearningHistoryEntry           (UTC-day bucket per child — updated by signal)
    SubjectSnapshot                (all-time subject rollup per child — rebuilt on demand)
    LearningRecommendation         (adventure suggestions per child — refreshed by service)

None of these rows is the source of truth for mastery or correctness.  They are projections
and can be rebuilt idempotently from the authoritative tables.  A cached projection must never
be preferred to freshly-read authoritative data when the two disagree.

Data minimization: no child free text, NPC transcripts, question text, durations or identifiers
beyond catalog slugs and objective codes.
"""

from __future__ import annotations

import uuid
from datetime import date

from django.contrib.postgres.fields import ArrayField
from django.db import models

from apps.core.models import ChildOwnedModel


class LearningHistoryEntry(ChildOwnedModel):
    """One UTC calendar day of educational activity for one child.

    Created or updated when a `SkillEvidence` row is committed (via signal).  Rebuilding the
    whole entry set from scratch is safe because every field is derived from authoritative
    source records.

    ``skills_practiced`` is the set of ``learning_objective_code`` values from that day's
    evidence.  ``subjects_practiced`` is the set of catalog domain slugs for those objectives.
    ``realm_slugs`` is the set of World/region slugs from that day's adventure sessions (not
    from evidence directly — derived by joining through the session's adventure).
    """

    date = models.DateField(help_text="UTC calendar day.")
    evidence_count = models.PositiveIntegerField(default=0)
    correct_count = models.PositiveIntegerField(default=0)
    independent_count = models.PositiveIntegerField(
        default=0, help_text="Correct with no hints (support_level=0)."
    )
    adventure_completions = models.PositiveIntegerField(default=0)
    skills_practiced = ArrayField(
        models.CharField(max_length=100),
        default=list,
        blank=True,
        help_text="Distinct learning objective codes practiced on this day.",
    )
    subjects_practiced = ArrayField(
        models.CharField(max_length=80),
        default=list,
        blank=True,
        help_text="Distinct catalog domain slugs practiced on this day.",
    )
    realm_slugs = ArrayField(
        models.CharField(max_length=100),
        default=list,
        blank=True,
        help_text="World or region slugs where evidence was collected on this day.",
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["child", "date"], name="lae_history_entry_child_date"
            ),
        ]
        indexes = [
            models.Index(
                fields=["child", "date"], name="lae_history_entry_child_date_idx"
            ),
        ]
        ordering = ["-date"]

    def __str__(self) -> str:
        return f"history {self.child_id} {self.date}"


class SubjectSnapshot(ChildOwnedModel):
    """All-time subject-level learning aggregation for one child.

    Rebuilt (upserted) whenever the analytics service refreshes a child's subject view.
    ``subject_slug`` is the ``LearningObjective.domain`` value normalised to a slug
    (lower-case, hyphens).  Standard values: ``mathematics``, ``language-arts``,
    ``science``, ``geography``, ``history``, ``logic``, ``computational-thinking``,
    ``spatial-reasoning``.
    """

    subject_slug = models.CharField(max_length=80)
    evidence_count = models.PositiveIntegerField(default=0)
    correct_count = models.PositiveIntegerField(default=0)
    skills_practiced_count = models.PositiveIntegerField(default=0)
    skills_proficient_count = models.PositiveIntegerField(
        default=0,
        help_text="Skills at PROFICIENT or above.",
    )
    skills_mastered_count = models.PositiveIntegerField(default=0)
    last_practiced_at = models.DateTimeField(null=True, blank=True)
    snapshot_date = models.DateField(help_text="UTC day on which this snapshot was last rebuilt.")

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["child", "subject_slug"], name="lae_subject_snapshot_child_subject"
            ),
        ]
        indexes = [
            models.Index(
                fields=["child", "subject_slug"], name="lae_subject_snapshot_idx"
            ),
        ]
        ordering = ["subject_slug"]

    def __str__(self) -> str:
        return f"subject {self.subject_slug} {self.child_id}"


class RecommendationReason(models.TextChoices):
    PRACTICE_NEEDED = "PRACTICE_NEEDED", "Practice needed"
    REVIEW_RECOMMENDED = "REVIEW_RECOMMENDED", "Review recommended"
    NEXT_SKILL = "NEXT_SKILL", "Next skill to try"
    PREVIOUSLY_ENJOYED = "PREVIOUSLY_ENJOYED", "Previously enjoyed"


class LearningRecommendation(ChildOwnedModel):
    """An evidence-based adventure recommendation for one child.

    Computed deterministically by ``services.refresh_recommendations`` from
    ``SkillProgress`` and the catalog.  Stale rows are deactivated (``is_active=False``)
    rather than deleted, so a parent who had the dashboard open does not see a vanishing list.

    ``adventure_slug`` references ``catalog.Adventure.slug``.
    ``skill_code`` is the ``LearningObjective.code`` that the recommendation addresses.
    ``subject_slug`` is the domain of that objective.
    """

    adventure_slug = models.CharField(max_length=100)
    subject_slug = models.CharField(max_length=80)
    skill_code = models.CharField(max_length=100)
    reason_code = models.CharField(
        max_length=32, choices=RecommendationReason.choices
    )
    priority = models.PositiveSmallIntegerField(
        default=50, help_text="Lower is higher priority (0–100)."
    )
    is_active = models.BooleanField(default=True)
    generated_at = models.DateTimeField()

    class Meta:
        indexes = [
            models.Index(
                fields=["child", "is_active", "priority"],
                name="lae_recommendation_active_priority",
            ),
        ]
        ordering = ["priority", "-generated_at"]

    def __str__(self) -> str:
        return f"rec {self.adventure_slug} ({self.reason_code}) child={self.child_id}"
