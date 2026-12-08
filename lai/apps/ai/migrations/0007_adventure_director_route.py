# LAI-AI-02: the AI Adventure Engine's audit route name. Choices and the check constraint only;
# no data changes, no new table.

from django.db import migrations, models

ROUTES = [
    ("generateCompanionTurn", "Companion"),
    ("generateTutorTurn", "Tutor"),
    ("generateNpcHint", "Npc Hint"),
    ("generateCastleDirector", "Castle Director"),
    ("generateAdventureDirector", "Adventure Director"),
]


class Migration(migrations.Migration):
    dependencies = [
        ("ai", "0006_castle_director"),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="aiinteractionaudit",
            name="ai_audit_route_valid",
        ),
        migrations.AlterField(
            model_name="aiinteractionaudit",
            name="route_name",
            field=models.CharField(choices=ROUTES, max_length=32),
        ),
        migrations.AlterField(
            model_name="safetyevent",
            name="route_name",
            field=models.CharField(choices=ROUTES, max_length=32),
        ),
        migrations.AddConstraint(
            model_name="aiinteractionaudit",
            constraint=models.CheckConstraint(
                condition=models.Q(("route_name__in", [value for value, _label in ROUTES])),
                name="ai_audit_route_valid",
            ),
        ),
    ]
