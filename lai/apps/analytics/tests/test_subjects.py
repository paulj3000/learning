"""LAE subject taxonomy tests (ADR-095)."""

import pytest

from apps.analytics.subjects import display_name, domain_to_slug, known_subjects


def test_domain_to_slug_lowercase():
    assert domain_to_slug("Mathematics") == "mathematics"


def test_domain_to_slug_spaces_to_hyphens():
    assert domain_to_slug("Language Arts") == "language-arts"


def test_domain_to_slug_already_slug():
    assert domain_to_slug("language-arts") == "language-arts"


def test_domain_to_slug_empty_gives_other():
    assert domain_to_slug("") == "other"


def test_display_name_known():
    assert display_name("mathematics") == "Mathematics"
    assert display_name("language-arts") == "Language Arts"
    assert display_name("science") == "Science"


def test_display_name_unknown_capitalises():
    result = display_name("custom-subject")
    assert "Custom" in result


def test_known_subjects_non_empty():
    subjects = known_subjects()
    assert "mathematics" in subjects
    assert "language-arts" in subjects
    assert "science" in subjects
    assert len(subjects) >= 3
