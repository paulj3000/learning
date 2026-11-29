# TR2-06 (#135): the per-child platforming setting, parent-owned (owner decision O-3).

import uuid

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("game_sessions", "0009_puzzle_attempt_commit_method"),
        ("users", "0008_merge_amplify_exit"),
    ]

    operations = [
        migrations.CreateModel(
            name="ChildGameplaySettings",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "platforming",
                    models.CharField(
                        choices=[
                            ("RELAXED", "Relaxed"),
                            ("STANDARD", "Standard"),
                            ("CHALLENGE", "Challenge"),
                        ],
                        default="STANDARD",
                        max_length=12,
                    ),
                ),
                (
                    "easiest_allowed",
                    models.CharField(
                        choices=[
                            ("RELAXED", "Relaxed"),
                            ("STANDARD", "Standard"),
                            ("CHALLENGE", "Challenge"),
                        ],
                        default="RELAXED",
                        help_text="The easiest setting the child may choose for one visit (never saved). Equal to `platforming` means the child cannot make jumps easier.",
                        max_length=12,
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
                "verbose_name": "child gameplay settings",
                "verbose_name_plural": "child gameplay settings",
                "constraints": [
                    models.UniqueConstraint(
                        fields=("child",), name="game_sessions_childgameplaysettings_one_per_child"
                    ),
                    models.CheckConstraint(
                        condition=models.Q(
                            ("platforming__in", ["RELAXED", "STANDARD", "CHALLENGE"]),
                            ("easiest_allowed__in", ["RELAXED", "STANDARD", "CHALLENGE"]),
                        ),
                        name="game_sessions_childgameplaysettings_known_values",
                    ),
                    models.CheckConstraint(
                        condition=models.Q(
                            models.Q(
                                ("easiest_allowed", "CHALLENGE"),
                                ("platforming__in", ["RELAXED", "STANDARD"]),
                                _negated=True,
                            ),
                            models.Q(
                                ("easiest_allowed", "STANDARD"),
                                ("platforming", "RELAXED"),
                                _negated=True,
                            ),
                        ),
                        name="game_sessions_childgameplaysettings_range",
                    ),
                ],
            },
        ),
    ]
