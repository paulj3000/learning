"""LAE initial migration (ADR-095): LearningHistoryEntry, SubjectSnapshot, LearningRecommendation."""

import uuid

import django.contrib.postgres.fields
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("users", "0010_child_pool_deletion"),
    ]

    operations = [
        migrations.CreateModel(
            name="LearningHistoryEntry",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "child",
                    models.ForeignKey(
                        editable=False,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="+",
                        to="users.childprofile",
                    ),
                ),
                ("date", models.DateField(help_text="UTC calendar day.")),
                ("evidence_count", models.PositiveIntegerField(default=0)),
                ("correct_count", models.PositiveIntegerField(default=0)),
                (
                    "independent_count",
                    models.PositiveIntegerField(
                        default=0, help_text="Correct with no hints (support_level=0)."
                    ),
                ),
                ("adventure_completions", models.PositiveIntegerField(default=0)),
                (
                    "skills_practiced",
                    django.contrib.postgres.fields.ArrayField(
                        base_field=models.CharField(max_length=100),
                        blank=True,
                        default=list,
                        help_text="Distinct learning objective codes practiced on this day.",
                        size=None,
                    ),
                ),
                (
                    "subjects_practiced",
                    django.contrib.postgres.fields.ArrayField(
                        base_field=models.CharField(max_length=80),
                        blank=True,
                        default=list,
                        help_text="Distinct catalog domain slugs practiced on this day.",
                        size=None,
                    ),
                ),
                (
                    "realm_slugs",
                    django.contrib.postgres.fields.ArrayField(
                        base_field=models.CharField(max_length=100),
                        blank=True,
                        default=list,
                        help_text="World or region slugs where evidence was collected on this day.",
                        size=None,
                    ),
                ),
            ],
            options={
                "ordering": ["-date"],
            },
        ),
        migrations.CreateModel(
            name="SubjectSnapshot",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "child",
                    models.ForeignKey(
                        editable=False,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="+",
                        to="users.childprofile",
                    ),
                ),
                ("subject_slug", models.CharField(max_length=80)),
                ("evidence_count", models.PositiveIntegerField(default=0)),
                ("correct_count", models.PositiveIntegerField(default=0)),
                ("skills_practiced_count", models.PositiveIntegerField(default=0)),
                (
                    "skills_proficient_count",
                    models.PositiveIntegerField(
                        default=0, help_text="Skills at PROFICIENT or above."
                    ),
                ),
                ("skills_mastered_count", models.PositiveIntegerField(default=0)),
                ("last_practiced_at", models.DateTimeField(blank=True, null=True)),
                (
                    "snapshot_date",
                    models.DateField(
                        help_text="UTC day on which this snapshot was last rebuilt."
                    ),
                ),
            ],
            options={
                "ordering": ["subject_slug"],
            },
        ),
        migrations.CreateModel(
            name="LearningRecommendation",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "child",
                    models.ForeignKey(
                        editable=False,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="+",
                        to="users.childprofile",
                    ),
                ),
                ("adventure_slug", models.CharField(max_length=100)),
                ("subject_slug", models.CharField(max_length=80)),
                ("skill_code", models.CharField(max_length=100)),
                (
                    "reason_code",
                    models.CharField(
                        choices=[
                            ("PRACTICE_NEEDED", "Practice needed"),
                            ("REVIEW_RECOMMENDED", "Review recommended"),
                            ("NEXT_SKILL", "Next skill to try"),
                            ("PREVIOUSLY_ENJOYED", "Previously enjoyed"),
                        ],
                        max_length=32,
                    ),
                ),
                (
                    "priority",
                    models.PositiveSmallIntegerField(
                        default=50, help_text="Lower is higher priority (0-100)."
                    ),
                ),
                ("is_active", models.BooleanField(default=True)),
                ("generated_at", models.DateTimeField()),
            ],
            options={
                "ordering": ["priority", "-generated_at"],
            },
        ),
        migrations.AddConstraint(
            model_name="learninghistoryentry",
            constraint=models.UniqueConstraint(
                fields=["child", "date"], name="lae_history_entry_child_date"
            ),
        ),
        migrations.AddIndex(
            model_name="learninghistoryentry",
            index=models.Index(
                fields=["child", "date"], name="lae_history_entry_child_date_idx"
            ),
        ),
        migrations.AddConstraint(
            model_name="subjectsnapshot",
            constraint=models.UniqueConstraint(
                fields=["child", "subject_slug"], name="lae_subject_snapshot_child_subject"
            ),
        ),
        migrations.AddIndex(
            model_name="subjectsnapshot",
            index=models.Index(
                fields=["child", "subject_slug"], name="lae_subject_snapshot_idx"
            ),
        ),
        migrations.AddIndex(
            model_name="learningrecommendation",
            index=models.Index(
                fields=["child", "is_active", "priority"],
                name="lae_recommendation_active_priority",
            ),
        ),
    ]
