"""AM-8/AM-9: every model the game ships today passes the asset library's validation.

Imports the real content export, then dry-runs the bundled import against the real
`react/public` files. Writes nothing to storage.
"""

import pytest

from apps.assets.importer import DEVELOPMENT_PLACEHOLDERS, import_bundled
from apps.catalog.importer import import_content

pytestmark = [
    pytest.mark.postgres,
    pytest.mark.django_db,
    # One content import for the module (lai/conftest.py, "Module content baseline").
    pytest.mark.usefixtures("module_content"),
]


def test_every_shipped_bundled_model_validates():
    import_content()
    report = import_bundled(dry_run=True)
    assert report.imported, "the export should name bundled models"
    # Only the development placeholder is refused (MLI-06, D5); every other model validates.
    assert [u for u in report.unresolved if u.get("reason") != "development_placeholder"] == []
    assert {u["asset"] for u in report.unresolved} <= DEVELOPMENT_PLACEHOLDERS
