"""MLI-02 admin: publishing needs its own permission, and published content is frozen."""

import pytest
from django.contrib import admin
from django.contrib.auth.models import Permission
from django.contrib.messages.storage.fallback import FallbackStorage
from django.db import IntegrityError, transaction
from django.test import RequestFactory

from apps.personal_island import slots
from apps.personal_island.models import (
    ContentFrozen,
    IslandImprovementDefinition,
    IslandTemplate,
    Status,
)
from apps.personal_island.seed import seed_island
from apps.users.models import ParentAccount

pytestmark = pytest.mark.django_db


def staff(sub, *codenames):
    user = ParentAccount.objects.get_or_create_for_cognito(sub)
    user.is_staff = True
    user.save()
    for codename in codenames:
        user.user_permissions.add(*Permission.objects.filter(codename=codename))
    return ParentAccount.objects.get(pk=user.pk)


def request_for(user):
    request = RequestFactory().post("/admin/")
    request.user = user
    request.session = {}
    request._messages = FallbackStorage(request)
    return request


def definition_admin():
    return admin.site._registry[IslandImprovementDefinition]


def template_admin():
    return admin.site._registry[IslandTemplate]


def run_action(model_admin, name, user, queryset):
    request = request_for(user)
    allowed = model_admin.get_actions(request)
    if name not in allowed:
        return False
    getattr(model_admin, name)(request, queryset)
    return True


def test_a_view_only_account_cannot_publish_or_retire():
    seed_island()
    viewer = staff("viewer", "view_islandimprovementdefinition", "view_islandtemplate")
    row = IslandImprovementDefinition.objects.get(slot_id="lighthouse", variant_key="variant-a")
    queryset = IslandImprovementDefinition.objects.filter(pk=row.pk)
    assert not run_action(definition_admin(), "retire", viewer, queryset)
    assert not run_action(template_admin(), "publish", viewer, IslandTemplate.objects.all())
    row.refresh_from_db()
    assert row.status == Status.PUBLISHED


def test_change_permission_alone_is_not_enough_to_publish():
    seed_island()
    editor = staff(
        "editor", "view_islandimprovementdefinition", "change_islandimprovementdefinition"
    )
    queryset = IslandImprovementDefinition.objects.filter(variant_key="variant-a")
    assert not run_action(definition_admin(), "retire", editor, queryset)
    assert queryset.get().status == Status.PUBLISHED


def test_the_publish_permission_allows_retire_and_template_publish():
    seed_island()
    publisher = staff(
        "publisher",
        "view_islandimprovementdefinition",
        "view_islandtemplate",
        "publish_island_content",
    )
    queryset = IslandImprovementDefinition.objects.filter(variant_key="variant-a")
    assert run_action(definition_admin(), "retire", publisher, queryset)
    assert queryset.get().status == Status.RETIRED
    draft = IslandTemplate.objects.create(template_version=2, slot_ids=list(slots.SLOT_IDS))
    assert run_action(
        template_admin(), "publish", publisher, IslandTemplate.objects.filter(pk=draft.pk)
    )
    draft.refresh_from_db()
    assert draft.status == Status.PUBLISHED


def test_anonymous_is_redirected_from_the_admin(client):
    response = client.get("/admin/personal_island/islandimprovementdefinition/")
    assert response.status_code == 302


def test_published_content_cannot_be_edited_by_save():
    seed_island()
    row = IslandImprovementDefinition.objects.get(slot_id="lighthouse", variant_key="variant-a")
    row.eligibility = [{"kind": "bogus"}]
    row.retirement_fallback = "nonexistent"
    with pytest.raises(ContentFrozen):
        row.save()
    row.refresh_from_db()
    assert row.eligibility[0]["kind"] == "world_change" and row.status == Status.PUBLISHED


def test_a_draft_may_still_be_edited_and_status_moves_are_not_content_edits():
    draft = IslandImprovementDefinition.objects.create(
        slot_id="library", variant_key="default", pending_reason=slots.PENDING_NOT_AUTHORED
    )
    draft.eligibility = []
    draft.is_default = True
    draft.save()
    draft.status = Status.RETIRED
    draft.save()
    assert IslandImprovementDefinition.objects.get(pk=draft.pk).status == Status.RETIRED


def test_the_change_form_makes_published_content_read_only():
    seed_island()
    row = IslandImprovementDefinition.objects.get(slot_id="lighthouse", variant_key="variant-a")
    request = request_for(staff("s", "view_islandimprovementdefinition"))
    readonly = definition_admin().get_readonly_fields(request, row)
    for field in ("eligibility", "retirement_fallback", "asset", "pending_reason", "slot_id"):
        assert field in readonly
    draft = IslandImprovementDefinition(slot_id="museum", variant_key="x")
    assert "eligibility" not in definition_admin().get_readonly_fields(request, None)
    assert "slot_id" not in definition_admin().get_readonly_fields(request, None)
    assert draft.status == Status.DRAFT


def test_nothing_is_deletable_in_the_admin():
    request = request_for(staff("d", "delete_islandimprovementdefinition"))
    assert not definition_admin().has_delete_permission(request)
    assert not template_admin().has_delete_permission(request)


def test_the_database_allows_one_published_default_per_slot():
    seed_island()
    with pytest.raises(IntegrityError), transaction.atomic():
        IslandImprovementDefinition.objects.create(
            slot_id="library",
            variant_key="second",
            is_default=True,
            status=Status.PUBLISHED,
            pending_reason=slots.PENDING_NOT_AUTHORED,
        )


def test_one_permission_row_carries_the_publish_codename():
    assert Permission.objects.filter(codename="publish_island_content").count() == 1


def test_no_island_code_bulk_updates_or_deletes_definitions():
    """`QuerySet.update` and `delete` skip `save()` and so the frozen-content guard: only the
    tests may use them on definitions."""
    import re
    from pathlib import Path

    root = Path(__file__).resolve().parents[1]
    pattern = re.compile(
        r"(IslandImprovementDefinition|IslandTemplate)\.objects[^\n]*\.(update|delete)\("
    )
    offenders = [
        str(path.relative_to(root))
        for path in root.rglob("*.py")
        if "tests" not in path.parts
        and "migrations" not in path.parts
        and pattern.search(path.read_text())
    ]
    assert offenders == []


def test_child_owned_island_tables_are_not_registered_in_the_admin():
    """Only content (definitions, template) is staff-administered; a child's selection, the
    settings and the settings audit are child data and must never appear in the admin."""
    from django.contrib import admin

    from apps.personal_island.models import (
        ChildIslandSelection,
        ChildIslandSettings,
        ChildIslandSettingsAudit,
        IslandImprovementDefinition,
        IslandTemplate,
    )

    registered = {m for m in admin.site._registry if m._meta.app_label == "personal_island"}
    assert registered == {IslandImprovementDefinition, IslandTemplate}
    assert not registered & {ChildIslandSelection, ChildIslandSettings, ChildIslandSettingsAudit}
