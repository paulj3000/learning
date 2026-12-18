"""Living World Engine Django models (ADR-093, LWE-00).

Provides server-authoritative environment profiles, world-clock configuration,
and environmental event definitions for the Living World Engine.

Authorization:
  - RealmEnvironmentProfile: authored by staff only; read by authenticated clients.
  - EnvironmentalEventLog: append-only audit of activated environmental events.

Presentation events (clock, weather, lighting) are never stored per child.
Server-authoritative progression consequences (world changes, rewards) remain in
apps.progression.WorldChange and apps.quests respectively.
"""

from django.conf import settings
from django.contrib.postgres.fields import ArrayField
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class ClockMode(models.TextChoices):
    FIXED = "FIXED", "Fixed (no progression)"
    SIMULATED = "SIMULATED", "Simulated (accelerated game time)"
    REAL = "REAL", "Real-world synchronized"
    AUTHORED = "AUTHORED", "Adventure-controlled"


class ParticleTier(models.TextChoices):
    OFF = "OFF", "Off"
    LOW = "LOW", "Low"
    MEDIUM = "MEDIUM", "Medium"
    HIGH = "HIGH", "High"
    AUTO = "AUTO", "Auto (device-matched)"


class PublishingStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    REVIEW = "REVIEW", "Under review"
    PUBLISHED = "PUBLISHED", "Published"
    ARCHIVED = "ARCHIVED", "Archived"


class RealmEnvironmentProfile(models.Model):
    """Full environment configuration for one realm or location.

    A realm with no published profile falls back to safe defaults in the client
    (FIXED clock, DAY lighting, CLEAR weather).  Publishing status is explicit:
    only PUBLISHED profiles are served to clients.
    """

    realm_slug = models.SlugField(max_length=100, db_index=True)
    location_slug = models.SlugField(max_length=100, blank=True)
    display_name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    status = models.CharField(
        max_length=12, choices=PublishingStatus.choices, default=PublishingStatus.DRAFT
    )

    # World clock
    clock_mode = models.CharField(max_length=9, choices=ClockMode.choices, default=ClockMode.FIXED)
    clock_initial_hours = models.FloatField(
        default=10.0, validators=[MinValueValidator(0), MaxValueValidator(24)]
    )
    clock_realm_hours_per_second = models.FloatField(
        default=0.1, validators=[MinValueValidator(0.0001), MaxValueValidator(100)]
    )
    clock_paused = models.BooleanField(default=False)

    # Day/night cycle
    cycle_enabled = models.BooleanField(default=False)
    cycle_default_transition_seconds = models.FloatField(
        default=30.0, validators=[MinValueValidator(0.5), MaxValueValidator(300)]
    )
    cycle_weather_transition_seconds = models.FloatField(
        default=10.0, validators=[MinValueValidator(0.5), MaxValueValidator(120)]
    )
    # Band overrides as JSON: {"DAWN": {"lightingPreset": "DAWN", "ambientCueId": "..."}, ...}
    cycle_bands_json = models.JSONField(default=dict, blank=True)

    # Lighting
    lighting_initial_preset = models.CharField(max_length=50, default="DAY")
    lighting_transition_seconds = models.FloatField(
        default=4.0, validators=[MinValueValidator(0.5), MaxValueValidator(60)]
    )
    # Custom lighting presets as JSON
    lighting_presets_json = models.JSONField(default=dict, blank=True)

    # Weather
    weather_initial_kind = models.CharField(max_length=50, default="CLEAR")
    weather_transition_seconds = models.FloatField(
        default=3.0, validators=[MinValueValidator(0.5), MaxValueValidator(60)]
    )
    # Custom weather kinds as JSON list
    weather_kinds_json = models.JSONField(default=list, blank=True)
    # Weather area override as JSON
    weather_area_json = models.JSONField(null=True, blank=True)

    # Particles
    particle_tier = models.CharField(
        max_length=6, choices=ParticleTier.choices, default=ParticleTier.AUTO
    )
    # Emitter specs as JSON list
    particle_emitters_json = models.JSONField(default=list, blank=True)

    # Environmental audio profile as JSON
    audio_profile_json = models.JSONField(default=dict, blank=True)

    # Environmental event definitions as JSON list
    events_json = models.JSONField(default=list, blank=True)

    # World-change transformation declarations as JSON list
    world_change_transformations_json = models.JSONField(default=list, blank=True)

    # Performance
    shadows_enabled = models.BooleanField(default=False)

    # Version for client cache-busting
    version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    published_at = models.DateTimeField(null=True, blank=True)
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="lwe_profiles_published",
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["realm_slug", "location_slug"],
                name="lwe_profile_realm_location_unique",
            )
        ]
        ordering = ["realm_slug", "location_slug"]

    def __str__(self) -> str:
        if self.location_slug:
            return f"{self.realm_slug}/{self.location_slug}"
        return self.realm_slug

    @property
    def is_published(self) -> bool:
        return self.status == PublishingStatus.PUBLISHED

    def as_client_config(self) -> dict:
        """Serialises this profile to the structure the client JS expects."""
        particle_tier = self.particle_tier if self.particle_tier != "AUTO" else "MEDIUM"
        return {
            "realmSlug": self.realm_slug,
            "locationSlug": self.location_slug or None,
            "displayName": self.display_name,
            "version": self.version,
            "published": self.is_published,
            "clock": {
                "mode": self.clock_mode,
                "initialHours": self.clock_initial_hours,
                "realmHoursPerSecond": self.clock_realm_hours_per_second,
                "paused": self.clock_paused,
            },
            "cycle": {
                "enabled": self.cycle_enabled,
                "defaultTransitionSeconds": self.cycle_default_transition_seconds,
                "weatherTransitionSeconds": self.cycle_weather_transition_seconds,
                "bands": self.cycle_bands_json or {},
            },
            "lighting": {
                "initial": self.lighting_initial_preset,
                "transitionSeconds": self.lighting_transition_seconds,
                "presets": self.lighting_presets_json or {},
            },
            "weather": {
                "initial": self.weather_initial_kind,
                "transitionSeconds": self.weather_transition_seconds,
                "kinds": self.weather_kinds_json or [],
                **({"area": self.weather_area_json} if self.weather_area_json else {}),
            },
            "particles": {
                "tier": particle_tier,
                "emitters": self.particle_emitters_json or [],
            },
            "audio": self.audio_profile_json or {},
            "events": self.events_json or [],
            "worldChangeTransformations": self.world_change_transformations_json or [],
            "performance": {
                "particleTier": self.particle_tier,
                "shadowsEnabled": self.shadows_enabled,
                "reducedMotionParticleScale": 0.4,
            },
        }


class EnvironmentalEventLog(models.Model):
    """Append-only audit log of environmental event activations (non-child-specific).

    Tracks presentation events for admin review.  Never contains child progression data.
    """

    realm_slug = models.SlugField(max_length=100)
    event_id = models.CharField(max_length=100)
    activated_at = models.DateTimeField(auto_now_add=True)
    trigger_source = models.CharField(max_length=50, default="SCHEDULED")
    # Whether this was triggered by a world-change key
    world_change_key = models.CharField(max_length=100, blank=True)

    class Meta:
        ordering = ["-activated_at"]
        indexes = [
            models.Index(fields=["realm_slug", "event_id"], name="lwe_event_log_realm_event")
        ]

    def __str__(self) -> str:
        return f"{self.realm_slug}/{self.event_id} @ {self.activated_at}"
