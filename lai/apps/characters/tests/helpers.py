"""Test-only ways to build a row already in a given state (production uses `publishing`)."""

from apps.characters.models import status_change_allowed


def make(model, **fields):
    """Create a row directly in any state, as a fixture (the guard allows this only here)."""
    with status_change_allowed():
        return model.objects.create(**fields)


def force_status(queryset, status):
    """Set the state of rows by queryset, bypassing the guard on purpose."""
    with status_change_allowed():
        return queryset.update(status=status)
