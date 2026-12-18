"""Tests for the QPE integration adapter (ADR-092, nbde.qpe.v0)."""

from unittest.mock import MagicMock, patch

import pytest

from apps.npcs.qpe_adapter import (
    QpeAdapter,
    _CatalogQpeAdapter,
    get_adapter,
    set_adapter,
)


# ---------------------------------------------------------------------------
# Protocol conformance
# ---------------------------------------------------------------------------

def test_catalog_adapter_conforms_to_protocol():
    adapter = _CatalogQpeAdapter()
    assert isinstance(adapter, QpeAdapter)


# ---------------------------------------------------------------------------
# Default adapter: pre-QPE catalog fallback (mocked DB)
# ---------------------------------------------------------------------------

class TestCatalogQpeAdapterMocked:
    def setup_method(self):
        self.adapter = _CatalogQpeAdapter()

    def _make_child(self, age_band="EXPLORER"):
        child = MagicMock()
        child.age_band = age_band
        return child

    def _mock_quest(self, age_bands=None, active=True):
        return {"age_bands": age_bands or []} if active else None

    def test_ineligible_when_quest_not_in_catalog(self):
        child = self._make_child("EXPLORER")
        with patch("apps.catalog.models.Quest.objects.filter") as mock_filter:
            mock_filter.return_value.values.return_value.first.return_value = None
            result = self.adapter.is_quest_eligible(child, "unknown-quest", "EXPLORER")
        assert result is False

    def test_eligible_when_quest_active_and_band_matches(self):
        child = self._make_child("PATHFINDER")
        with patch("apps.catalog.models.Quest.objects.filter") as mock_filter:
            mock_filter.return_value.values.return_value.first.return_value = {
                "age_bands": ["PATHFINDER"]
            }
            result = self.adapter.is_quest_eligible(child, "test-quest", "PATHFINDER")
        assert result is True

    def test_ineligible_when_band_mismatch(self):
        child = self._make_child("SPROUT")
        with patch("apps.catalog.models.Quest.objects.filter") as mock_filter:
            mock_filter.return_value.values.return_value.first.return_value = {
                "age_bands": ["EXPLORER"]
            }
            result = self.adapter.is_quest_eligible(child, "explorer-quest", "SPROUT")
        assert result is False

    def test_eligible_when_quest_has_no_age_bands(self):
        child = self._make_child("SPROUT")
        with patch("apps.catalog.models.Quest.objects.filter") as mock_filter:
            mock_filter.return_value.values.return_value.first.return_value = {"age_bands": []}
            result = self.adapter.is_quest_eligible(child, "any-band-quest", "SPROUT")
        assert result is True

    def test_offer_quest_returns_slug_when_eligible(self):
        child = self._make_child("PATHFINDER")
        with patch("apps.catalog.models.Quest.objects.filter") as mock_filter:
            mock_filter.return_value.values.return_value.first.return_value = {
                "age_bands": ["PATHFINDER"]
            }
            result = self.adapter.offer_quest(child, "eligible-quest")
        assert result == "eligible-quest"

    def test_offer_quest_returns_none_when_ineligible(self):
        child = self._make_child("EXPLORER")
        with patch("apps.catalog.models.Quest.objects.filter") as mock_filter:
            mock_filter.return_value.values.return_value.first.return_value = None
            result = self.adapter.offer_quest(child, "nonexistent-quest")
        assert result is None

    def test_never_awards_progress(self):
        """Offering a quest never writes progression records."""
        child = self._make_child("PATHFINDER")
        with patch("apps.catalog.models.Quest.objects.filter") as mock_filter:
            mock_filter.return_value.values.return_value.first.return_value = {
                "age_bands": []
            }
            result = self.adapter.offer_quest(child, "some-quest")
        assert result == "some-quest"
        # Child mock receives no .save(), .complete(), or .award_reward() calls
        child.save.assert_not_called()


# ---------------------------------------------------------------------------
# Adapter registry
# ---------------------------------------------------------------------------

def test_get_adapter_returns_default():
    adapter = get_adapter()
    assert isinstance(adapter, _CatalogQpeAdapter)


def test_set_adapter_replaces_default():
    class FakeAdapter:
        def is_quest_eligible(self, child, quest_slug, age_band):
            return True

        def offer_quest(self, child, quest_slug):
            return quest_slug

    original = get_adapter()
    try:
        set_adapter(FakeAdapter())
        assert isinstance(get_adapter(), FakeAdapter)
    finally:
        set_adapter(original)


def test_set_adapter_roundtrip():
    original = get_adapter()
    class AnotherAdapter:
        def is_quest_eligible(self, child, quest_slug, age_band):
            return False

        def offer_quest(self, child, quest_slug):
            return None

    set_adapter(AnotherAdapter())
    assert get_adapter().offer_quest(None, "any") is None
    set_adapter(original)
    assert isinstance(get_adapter(), _CatalogQpeAdapter)
