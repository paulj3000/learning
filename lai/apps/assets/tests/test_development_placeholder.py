"""MLI-06 (owner decision D5): the placeholder lighthouse never becomes a library version.

It is in the real content export like every generated model. These tests show that the content
import makes a definition only, that the bundled import refuses it (dry run and real), and that
the resolver serves no URL for it.
"""

import pytest

from apps.assets import resolver
from apps.assets.importer import DEVELOPMENT_PLACEHOLDERS, import_bundled
from apps.assets.models import AssetVersion
from apps.catalog.importer import import_content
from apps.catalog.models import ContentAsset

PLACEHOLDER = "island-lighthouse-placeholder"

pytestmark = [
    pytest.mark.postgres,
    pytest.mark.django_db,
    pytest.mark.usefixtures("module_content"),
]


def test_the_denylist_names_the_placeholder():
    assert PLACEHOLDER in DEVELOPMENT_PLACEHOLDERS


def test_content_import_makes_a_definition_with_no_version():
    import_content()
    asset = ContentAsset.objects.get(asset_id=PLACEHOLDER)
    assert asset.licence == ""
    assert asset.default_version is None
    assert not AssetVersion.objects.filter(asset=asset).exists()


def test_the_bundled_import_lists_it_as_unresolved_and_creates_no_version(tmp_path):
    import_content()
    dry = import_bundled(dry_run=True)
    assert {
        "source": "bundled",
        "path": ContentAsset.objects.get(asset_id=PLACEHOLDER).bundled_path,
        "asset": PLACEHOLDER,
        "reason": "development_placeholder",
    } in dry.unresolved
    assert PLACEHOLDER not in {str(entry.get("asset")) for entry in dry.imported}
    assert not AssetVersion.objects.filter(asset__asset_id=PLACEHOLDER).exists()


def test_naming_it_in_ids_does_not_import_it_either():
    import_content()
    report = import_bundled(ids=[PLACEHOLDER])
    assert [u["reason"] for u in report.unresolved] == ["development_placeholder"]
    assert report.imported == []
    assert not AssetVersion.objects.filter(asset__asset_id=PLACEHOLDER).exists()


def test_the_resolver_serves_no_url_for_it():
    import_content()
    (entry,) = resolver.resolve([(PLACEHOLDER, PLACEHOLDER, None)])
    assert entry["status"] == "unavailable"
    assert "url" not in entry
