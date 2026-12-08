# LAI-AI-17: AI cost management and caching. New closed-vocabulary choices (a cache provider, two
# failure categories, two token-budget usage scopes) and two runtime switches on the singleton
# kill-switch row. No data changes, no new table.

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("ai", "0007_adventure_director_route"),
    ]

    operations = [
        migrations.AddField(
            model_name="aiservicecontrol",
            name="disabled_routes",
            field=models.CharField(
                blank=True,
                help_text="Comma-separated route names whose model calls are off, e.g. "
                "generateCastleDirector. Empty means none.",
                max_length=200,
            ),
        ),
        migrations.AddField(
            model_name="aiservicecontrol",
            name="response_cache_enabled",
            field=models.BooleanField(
                default=True,
                help_text="Serve reusable cached AI replies (only when the deploy setting "
                "allows it).",
            ),
        ),
        migrations.AlterField(
            model_name="aiinteractionaudit",
            name="provider",
            field=models.CharField(
                choices=[
                    ("bedrock", "Bedrock"),
                    ("fake", "Fake"),
                    ("none", "None"),
                    ("cache", "Cache"),
                ],
                max_length=16,
            ),
        ),
        migrations.AlterField(
            model_name="aiinteractionaudit",
            name="failure_category",
            field=models.CharField(
                blank=True,
                choices=[
                    ("", "None"),
                    ("TIMEOUT", "Timeout"),
                    ("THROTTLED", "Throttled"),
                    ("ACCESS_DENIED", "Access Denied"),
                    ("UNAVAILABLE", "Unavailable"),
                    ("CONFIGURATION", "Configuration"),
                    ("REQUEST_REJECTED", "Request Rejected"),
                    ("INVALID_RESPONSE", "Invalid Response"),
                    ("TRUNCATED", "Truncated"),
                    ("RATE_LIMIT_UNAVAILABLE", "Rate Limit Unavailable"),
                    ("KILL_SWITCH", "Kill Switch"),
                    ("BUDGET_EXHAUSTED", "Budget Exhausted"),
                    ("CIRCUIT_OPEN", "Circuit Open"),
                    ("UNKNOWN", "Unknown"),
                ],
                max_length=24,
            ),
        ),
        migrations.AlterField(
            model_name="aiusagecounter",
            name="scope",
            field=models.CharField(
                choices=[
                    ("child-minute", "Child Minute"),
                    ("child-day", "Child Day"),
                    ("family-day", "Family Day"),
                    ("session-day", "Session Day"),
                    ("global-day", "Global Day"),
                    ("child-inflight", "Child Inflight"),
                    ("session-tokens", "Session Tokens"),
                    ("child-tokens", "Child Tokens"),
                ],
                max_length=16,
            ),
        ),
    ]
