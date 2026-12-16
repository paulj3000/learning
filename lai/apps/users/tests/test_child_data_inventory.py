"""The G9 child-data inventory stays complete (LAI-0308).

Gate G9 asks the owner and legal review to approve consent for every kind of child data the
platform stores. The inventory they review is section 3 of
docs/platform/PARENT_CONSENT_PRIVACY_DESIGN.md. This test fails when a model that holds data about
a child is added without a row there, so the reviewed list cannot silently fall behind the schema.

No database is needed: the check reads the model registry only.
"""

from pathlib import Path

from django.apps import apps
from django.db import models

from apps.core.models import ChildOwnedModel
from apps.users.models import ChildProfile

DESIGN_DOC = Path(__file__).resolve().parents[4] / "docs/platform/PARENT_CONSENT_PRIVACY_DESIGN.md"


def _concrete_models():
    for model in apps.get_models():
        meta = model._meta
        if meta.abstract or meta.proxy or not meta.managed:
            continue
        if not model.__module__.startswith("apps."):
            continue  # Django's own and third-party tables are not product child data
        yield model


def _points_to(model, targets) -> bool:
    return any(
        isinstance(field, models.ForeignKey | models.OneToOneField)
        and field.related_model in targets
        for field in model._meta.get_fields()
        if getattr(field, "concrete", False)
    )


def _names_a_child(model) -> bool:
    """A plain child id column (for example `SpeechClip.owner_child_id`), not a foreign key."""
    return any(
        isinstance(field, models.UUIDField) and field.name.endswith("child_id")
        for field in model._meta.concrete_fields
    )


def child_linked_models() -> set[str]:
    """Every product model that holds a row about one child, directly or one hop away."""
    concrete = list(_concrete_models())
    direct = {
        model
        for model in concrete
        if model is ChildProfile
        or issubclass(model, ChildOwnedModel)
        or _points_to(model, {ChildProfile})
        or _names_a_child(model)
    }
    one_hop = {model for model in concrete if model not in direct and _points_to(model, direct)}
    return {f"{m._meta.app_label}.{m.__name__}" for m in direct | one_hop}


def test_child_data_inventory_lists_every_child_linked_model():
    text = DESIGN_DOC.read_text(encoding="utf-8")
    missing = sorted(label for label in child_linked_models() if f"`{label}`" not in text)
    assert not missing, (
        "Child-linked models missing from the G9 inventory (section 3 of "
        f"{DESIGN_DOC.name}); add a row for each and say what it holds: {missing}"
    )


def test_inventory_detection_finds_the_known_child_data():
    found = child_linked_models()
    # One of each detection route: the profile, a ChildOwnedModel, a plain child id, one hop.
    assert {
        "users.ChildProfile",
        "users.ChildPhoto",
        "speech.SpeechClip",
        "game_sessions.AdventureAction",
    } <= found
    # Authored content is not child data.
    assert "catalog.ContentRelease" not in found
