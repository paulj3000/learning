"""Living World Engine model tests (LWE-23)."""

from django.test import TestCase

from apps.living_world.models import (
    ClockMode,
    EnvironmentalEventLog,
    PublishingStatus,
    RealmEnvironmentProfile,
)


class RealmEnvironmentProfileModelTest(TestCase):
    def _make_profile(self, realm_slug="test-realm", **kwargs):
        defaults = {
            "display_name": "Test Realm",
            "clock_mode": ClockMode.FIXED,
            "clock_initial_hours": 10.0,
        }
        defaults.update(kwargs)
        return RealmEnvironmentProfile.objects.create(realm_slug=realm_slug, **defaults)

    def test_str_returns_realm_slug(self):
        profile = self._make_profile()
        self.assertEqual(str(profile), "test-realm")

    def test_str_includes_location_when_set(self):
        profile = self._make_profile(location_slug="harbor-plaza")
        self.assertEqual(str(profile), "test-realm/harbor-plaza")

    def test_is_published_false_by_default(self):
        profile = self._make_profile()
        self.assertFalse(profile.is_published)

    def test_is_published_true_when_status_published(self):
        profile = self._make_profile(status=PublishingStatus.PUBLISHED)
        self.assertTrue(profile.is_published)

    def test_as_client_config_clock_mode(self):
        profile = self._make_profile(
            clock_mode=ClockMode.SIMULATED,
            clock_initial_hours=6.0,
            clock_realm_hours_per_second=0.5,
        )
        cfg = profile.as_client_config()
        self.assertEqual(cfg["clock"]["mode"], "SIMULATED")
        self.assertAlmostEqual(cfg["clock"]["initialHours"], 6.0)
        self.assertAlmostEqual(cfg["clock"]["realmHoursPerSecond"], 0.5)

    def test_as_client_config_weather_initial(self):
        profile = self._make_profile(weather_initial_kind="SNOW")
        cfg = profile.as_client_config()
        self.assertEqual(cfg["weather"]["initial"], "SNOW")

    def test_as_client_config_cycle_bands(self):
        bands = {"DAWN": {"lightingPreset": "DAWN", "ambientCueId": "ambient.harbor.dawn"}}
        profile = self._make_profile(cycle_enabled=True, cycle_bands_json=bands)
        cfg = profile.as_client_config()
        self.assertTrue(cfg["cycle"]["enabled"])
        self.assertEqual(cfg["cycle"]["bands"]["DAWN"]["lightingPreset"], "DAWN")

    def test_as_client_config_particle_tier_auto_maps_to_medium(self):
        profile = self._make_profile(particle_tier="AUTO")
        cfg = profile.as_client_config()
        self.assertEqual(cfg["particles"]["tier"], "MEDIUM")

    def test_as_client_config_world_change_transformations(self):
        transforms = [{"changeKey": "harbor.bridge.repaired", "description": "Bridge repaired"}]
        profile = self._make_profile(world_change_transformations_json=transforms)
        cfg = profile.as_client_config()
        self.assertEqual(len(cfg["worldChangeTransformations"]), 1)
        key = cfg["worldChangeTransformations"][0]["changeKey"]
        self.assertEqual(key, "harbor.bridge.repaired")

    def test_unique_constraint_realm_location(self):
        self._make_profile(realm_slug="firepeak", location_slug="")
        from django.db import IntegrityError

        with self.assertRaises(IntegrityError):
            self._make_profile(realm_slug="firepeak", location_slug="")

    def test_version_included_in_client_config(self):
        profile = self._make_profile(version=3)
        cfg = profile.as_client_config()
        self.assertEqual(cfg["version"], 3)


class EnvironmentalEventLogTest(TestCase):
    def test_str(self):
        log = EnvironmentalEventLog(
            realm_slug="welcome-harbor",
            event_id="firefly-gathering",
        )
        self.assertIn("welcome-harbor", str(log))
        self.assertIn("firefly-gathering", str(log))
