from django.conf import settings
from django.db import migrations, models
import django.core.validators
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="RealmEnvironmentProfile",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                    ),
                ),
                ("realm_slug", models.SlugField(max_length=100)),
                ("location_slug", models.SlugField(blank=True, max_length=100)),
                ("display_name", models.CharField(max_length=200)),
                ("description", models.TextField(blank=True)),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("DRAFT", "Draft"),
                            ("REVIEW", "Under review"),
                            ("PUBLISHED", "Published"),
                            ("ARCHIVED", "Archived"),
                        ],
                        default="DRAFT",
                        max_length=12,
                    ),
                ),
                (
                    "clock_mode",
                    models.CharField(
                        choices=[
                            ("FIXED", "Fixed (no progression)"),
                            ("SIMULATED", "Simulated (accelerated game time)"),
                            ("REAL", "Real-world synchronized"),
                            ("AUTHORED", "Adventure-controlled"),
                        ],
                        default="FIXED",
                        max_length=9,
                    ),
                ),
                (
                    "clock_initial_hours",
                    models.FloatField(
                        default=10.0,
                        validators=[
                            django.core.validators.MinValueValidator(0),
                            django.core.validators.MaxValueValidator(24),
                        ],
                    ),
                ),
                (
                    "clock_realm_hours_per_second",
                    models.FloatField(
                        default=0.1,
                        validators=[
                            django.core.validators.MinValueValidator(0.0001),
                            django.core.validators.MaxValueValidator(100),
                        ],
                    ),
                ),
                ("clock_paused", models.BooleanField(default=False)),
                ("cycle_enabled", models.BooleanField(default=False)),
                (
                    "cycle_default_transition_seconds",
                    models.FloatField(
                        default=30.0,
                        validators=[
                            django.core.validators.MinValueValidator(0.5),
                            django.core.validators.MaxValueValidator(300),
                        ],
                    ),
                ),
                (
                    "cycle_weather_transition_seconds",
                    models.FloatField(
                        default=10.0,
                        validators=[
                            django.core.validators.MinValueValidator(0.5),
                            django.core.validators.MaxValueValidator(120),
                        ],
                    ),
                ),
                ("cycle_bands_json", models.JSONField(blank=True, default=dict)),
                ("lighting_initial_preset", models.CharField(default="DAY", max_length=50)),
                (
                    "lighting_transition_seconds",
                    models.FloatField(
                        default=4.0,
                        validators=[
                            django.core.validators.MinValueValidator(0.5),
                            django.core.validators.MaxValueValidator(60),
                        ],
                    ),
                ),
                ("lighting_presets_json", models.JSONField(blank=True, default=dict)),
                ("weather_initial_kind", models.CharField(default="CLEAR", max_length=50)),
                (
                    "weather_transition_seconds",
                    models.FloatField(
                        default=3.0,
                        validators=[
                            django.core.validators.MinValueValidator(0.5),
                            django.core.validators.MaxValueValidator(60),
                        ],
                    ),
                ),
                ("weather_kinds_json", models.JSONField(blank=True, default=list)),
                ("weather_area_json", models.JSONField(blank=True, null=True)),
                (
                    "particle_tier",
                    models.CharField(
                        choices=[
                            ("OFF", "Off"),
                            ("LOW", "Low"),
                            ("MEDIUM", "Medium"),
                            ("HIGH", "High"),
                            ("AUTO", "Auto (device-matched)"),
                        ],
                        default="AUTO",
                        max_length=6,
                    ),
                ),
                ("particle_emitters_json", models.JSONField(blank=True, default=list)),
                ("audio_profile_json", models.JSONField(blank=True, default=dict)),
                ("events_json", models.JSONField(blank=True, default=list)),
                (
                    "world_change_transformations_json",
                    models.JSONField(blank=True, default=list),
                ),
                ("shadows_enabled", models.BooleanField(default=False)),
                ("version", models.PositiveIntegerField(default=1)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("published_at", models.DateTimeField(blank=True, null=True)),
                (
                    "published_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="lwe_profiles_published",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["realm_slug", "location_slug"],
            },
        ),
        migrations.AddConstraint(
            model_name="realmEnvironmentProfile",
            constraint=models.UniqueConstraint(
                fields=["realm_slug", "location_slug"],
                name="lwe_profile_realm_location_unique",
            ),
        ),
        migrations.CreateModel(
            name="EnvironmentalEventLog",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                    ),
                ),
                ("realm_slug", models.SlugField(max_length=100)),
                ("event_id", models.CharField(max_length=100)),
                ("activated_at", models.DateTimeField(auto_now_add=True)),
                ("trigger_source", models.CharField(default="SCHEDULED", max_length=50)),
                ("world_change_key", models.CharField(blank=True, max_length=100)),
            ],
            options={
                "ordering": ["-activated_at"],
            },
        ),
        migrations.AddIndex(
            model_name="environmentaleventlog",
            index=models.Index(
                fields=["realm_slug", "event_id"], name="lwe_event_log_realm_event"
            ),
        ),
    ]
