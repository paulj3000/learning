"""The outbound privacy review stays vendorable into the Lambda jobs worker (LAI-09).

`providers/privacy.py` now holds the contact-detail pattern itself (the worker cannot import
`services/safety.py`); the input screen uses that same pattern object, with the JavaScript-parity
flags every other screen uses.
"""

import ast
from pathlib import Path

from apps.ai.jscompat import JS_REGEX_FLAGS
from apps.ai.providers import privacy
from apps.ai.services import safety

SOURCE = Path(privacy.__file__)


def test_the_input_screen_and_the_privacy_review_share_one_pattern():
    assert safety._CONTACT_DETAILS is privacy.CONTACT_DETAILS  # noqa: SLF001


def test_the_pattern_keeps_the_javascript_parity_flags():
    assert privacy.CONTACT_DETAILS.flags & JS_REGEX_FLAGS == JS_REGEX_FLAGS


def test_privacy_imports_only_the_standard_library_and_base():
    imported = set()
    for node in ast.walk(ast.parse(SOURCE.read_text())):
        if isinstance(node, ast.Import):
            imported |= {alias.name for alias in node.names}
        elif isinstance(node, ast.ImportFrom):
            imported.add("." * node.level + (node.module or ""))
    assert imported == {"re", ".base"}


def test_contact_details_are_still_refused():
    for text in ("parent@example.com", "555-123-4567", "42 Harbor Road"):
        assert privacy.CONTACT_DETAILS.search(text), text
    assert not privacy.CONTACT_DETAILS.search("Count 3 shells on the beach road.")
