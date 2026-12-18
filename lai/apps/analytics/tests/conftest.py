"""Fixtures shared across analytics engine tests (LAE-00)."""

from types import SimpleNamespace

import pytest


@pytest.fixture
def auth_clients(api, families):
    """Pre-authenticated Django test clients for both test families.

    Uses the global `api` fixture so JWT setup is handled by the root conftest.
    Returns a namespace with `.a` (parent A) and `.b` (parent B) clients.
    """
    return SimpleNamespace(a=api(families.a), b=api(families.b))
