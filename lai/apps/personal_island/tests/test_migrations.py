"""The island migrations reverse and re-apply cleanly (run on the test database)."""

import pytest
from django.core.management import call_command
from django.db import connection


@pytest.mark.django_db(transaction=True)
def test_migrations_reverse_to_zero_and_forward_again():
    def tables():
        return {
            t for t in connection.introspection.table_names() if t.startswith("personal_island_")
        }

    assert len(tables()) == 5
    call_command("migrate", "personal_island", "zero", verbosity=0)
    assert tables() == set()
    call_command("migrate", "personal_island", verbosity=0)
    assert len(tables()) == 5
