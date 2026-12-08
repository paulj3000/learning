# Hand-written for LAI-AI-03 (child learning profiles): one parent-owned preferences row per child.

import uuid

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("education", "0009_skillevidence_puzzle_attempt"),
        ("users", "0008_merge_amplify_exit"),
    ]

    operations = [
        migrations.CreateModel(
            name="LearningPreferences",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("adaptive_enabled", models.BooleanField(default=True)),
                (
                    "preferred_modality",
                    models.CharField(
                        choices=[
                            ("NO_PREFERENCE", "No preference"),
                            ("LISTENING", "Listening"),
                            ("PICTURES", "Pictures"),
                            ("HANDS_ON", "Hands-on"),
                        ],
                        default="NO_PREFERENCE",
                        max_length=16,
                    ),
                ),
                (
                    "session_pace",
                    models.CharField(
                        choices=[
                            ("NO_PREFERENCE", "No preference"),
                            ("SHORT", "Short visits"),
                            ("LONGER", "Longer visits"),
                        ],
                        default="NO_PREFERENCE",
                        max_length=16,
                    ),
                ),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "child",
                    models.ForeignKey(
                        editable=False,
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="+",
                        to="users.childprofile",
                    ),
                ),
            ],
            options={
                "verbose_name_plural": "learning preferences",
                "constraints": [
                    models.UniqueConstraint(fields=("child",), name="learning_preferences_once"),
                    models.CheckConstraint(
                        condition=models.Q(
                            preferred_modality__in=[
                                "NO_PREFERENCE",
                                "LISTENING",
                                "PICTURES",
                                "HANDS_ON",
                            ]
                        ),
                        name="learning_preferences_modality_valid",
                    ),
                    models.CheckConstraint(
                        condition=models.Q(session_pace__in=["NO_PREFERENCE", "SHORT", "LONGER"]),
                        name="learning_preferences_pace_valid",
                    ),
                ],
            },
        ),
    ]
