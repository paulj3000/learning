"""The objective-to-subject cache must not leak between tests (baseline fix, test only).

The first test fills the cache; the second seeds the same code with another domain and expects
the fresh value. Run in file order, the second fails without the autouse reset in conftest.py.
"""

import pytest

from apps.analytics import services
from apps.catalog.models import ContentRelease, LearningObjective

pytestmark = pytest.mark.django_db


def _objective(domain):
    release = ContentRelease.objects.create(
        content_digest="c" * 64, schema_version=1, export_tool="test", files=[], report={}
    )
    LearningObjective.objects.create(
        code="cache-leak-probe", domain=domain, title="Probe", source={}, last_seen_release=release
    )


def test_first_reads_a_numeracy_objective_and_fills_the_cache():
    _objective("numeracy")
    assert services._objective_to_subject("cache-leak-probe") == "numeracy"


def test_second_sees_its_own_domain_not_the_earlier_one():
    _objective("mathematics")
    assert services._objective_to_subject("cache-leak-probe") == "mathematics"
