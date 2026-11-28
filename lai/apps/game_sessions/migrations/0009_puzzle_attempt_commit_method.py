# TR2-06 (#135): how a gameplay commit chose a puzzle answer. Analytics only.

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("game_sessions", "0008_puzzle_attempt_hints_used"),
    ]

    operations = [
        migrations.AddField(
            model_name="puzzleattempt",
            name="commit_method",
            field=models.CharField(
                blank=True,
                choices=[
                    ("LAND", "Land"),
                    ("BOUNCE", "Bounce"),
                    ("BUMP", "Bump"),
                    ("CARRY", "Carry"),
                    ("PRESS", "Press"),
                    ("ACTION", "Action"),
                ],
                default="",
                help_text="How a gameplay commit chose the answer (TR2-06); blank when the client did not say (every row before it, and the panel UI). Analytics only: grading, evidence, rewards and XP never read it.",
                max_length=8,
            ),
        ),
    ]
