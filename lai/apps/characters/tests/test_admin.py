"""The Character and Avatar Manager admin (CAE-03): what it registers, what it freezes and what it
refuses to let staff type."""

import pytest
from django.contrib import admin
from django.contrib.auth.models import Permission
from django.contrib.messages.storage.fallback import FallbackStorage
from django.test import RequestFactory

from apps.characters import publishing
from apps.characters.admin import (
    AppearancePartAdmin,
    RigAdmin,
    RigVersionAdmin,
)
from apps.characters.models import (
    AppearanceDefinition,
    AppearancePart,
    CaeStatusEvent,
    ChildAvatarSelection,
    Outfit,
    Rig,
    RigVersion,
)
from apps.characters.tests.helpers import force_status
from apps.characters.tests.spec_fixtures import humanoid_spec
from apps.characters.vocabulary import RigStatus
from apps.users.models import ParentAccount

pytestmark = pytest.mark.django_db


class _Staff:
    is_active = True
    is_staff = True
    is_superuser = True

    def has_perm(self, perm, obj=None):
        return True


def _account(sub, *, publish=False):
    user = ParentAccount.objects.get_or_create_for_cognito(sub)
    user.is_staff = True
    user.save()
    if publish:
        user.user_permissions.add(Permission.objects.get(codename="publish_cae_content"))
        user = ParentAccount.objects.get(pk=user.pk)
    return user


def _request():
    request = RequestFactory().post("/admin/")
    request.user = _Staff()
    request.session = {}
    request._messages = FallbackStorage(request)
    return request


def _sent(request) -> list[str]:
    return [str(m) for m in request._messages]


@pytest.fixture
def rig():
    return Rig.objects.create(key="lai-humanoid", display_name="LAI humanoid")


def test_the_manager_registers_the_content_models_and_never_the_child_selection():
    registered = set(admin.site._registry)
    assert {Rig, RigVersion, AppearanceDefinition, AppearancePart, Outfit} <= registered
    assert ChildAvatarSelection not in registered


@pytest.mark.parametrize("model", [Rig, RigVersion, AppearanceDefinition, AppearancePart, Outfit])
def test_nothing_in_the_manager_can_be_deleted(model):
    assert admin.site._registry[model].has_delete_permission(_request()) is False


@pytest.mark.parametrize("model", [AppearanceDefinition, AppearancePart, Outfit])
def test_status_is_never_typed_by_staff(model):
    assert "status" in admin.site._registry[model].readonly_fields


def test_an_approved_rig_version_is_frozen_but_a_draft_is_editable(rig):
    draft = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    model_admin = RigVersionAdmin(RigVersion, admin.site)
    assert "spec" not in model_admin.get_readonly_fields(_request(), draft)
    draft.approve()
    frozen = model_admin.get_readonly_fields(_request(), draft)
    assert {"spec", "rig", "version", "status"} <= set(frozen)
    assert model_admin.spec_intact(draft) is True


def test_a_tampered_approved_spec_is_reported_as_not_intact(rig):
    version = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    version.approve()
    tampered = humanoid_spec()
    tampered["height_m"] = [0.1, 9.0]
    RigVersion.objects.filter(pk=version.pk).update(spec=tampered)  # a bypass the admin must flag
    version.refresh_from_db()
    assert RigVersionAdmin(RigVersion, admin.site).spec_intact(version) is False


def test_the_approve_action_freezes_a_valid_draft_and_refuses_an_invalid_one(rig):
    good = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    broken_spec = humanoid_spec()
    del broken_spec["joints"]["head"]
    bad = RigVersion.objects.create(rig=rig, version=2, spec=broken_spec)
    request = _request()
    request.user = _account("rig-publisher", publish=True)
    RigVersionAdmin(RigVersion, admin.site).approve_drafts(
        request, RigVersion.objects.filter(pk__in=[good.pk, bad.pk])
    )
    good.refresh_from_db()
    bad.refresh_from_db()
    assert good.status == RigStatus.APPROVED
    assert bad.status == RigStatus.DRAFT
    assert any("approved and frozen" in m for m in _sent(request))
    assert any("not_ready" in m for m in _sent(request))


def test_a_user_without_the_publish_permission_cannot_approve_or_publish(rig):
    version = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    request = _request()
    request.user = _account("plain-editor")
    RigVersionAdmin(RigVersion, admin.site).approve_drafts(
        request, RigVersion.objects.filter(pk=version.pk)
    )
    version.refresh_from_db()
    assert version.status == RigStatus.DRAFT
    assert "You may not make that change." in _sent(request)


def _ready_colour_part(rig):
    version = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    version.approve()
    part = AppearancePart.objects.create(
        key="red", display_name="Red", slot="tone", kind="COLOUR", colour="#cc0000"
    )
    part.rig_versions.add(version)
    return part


def test_a_ready_part_walks_review_approve_publish_and_rollback_through_the_service(rig):
    part = _ready_colour_part(rig)
    model_admin = admin.site._registry[AppearancePart]
    request = _request()
    request.user = _account("part-publisher", publish=True)
    queryset = AppearancePart.objects.filter(pk=part.pk)
    for action, expected in (
        ("submit_for_review", "IN_REVIEW"),
        ("approve", "APPROVED"),
        ("publish", "PUBLISHED"),
        ("rollback", "APPROVED"),
        ("archive", "ARCHIVED"),
    ):
        getattr(model_admin, action)(request, queryset)
        part.refresh_from_db()
        assert part.status == expected, (action, _sent(request))


def test_a_part_that_is_not_ready_never_reaches_review_and_says_why(rig):
    part = AppearancePart.objects.create(key="bare", display_name="Bare", slot="hat", kind="MESH")
    request = _request()
    request.user = _account("part-editor")
    admin.site._registry[AppearancePart].submit_for_review(
        request, AppearancePart.objects.filter(pk=part.pk)
    )
    part.refresh_from_db()
    assert part.status == "DRAFT"
    assert any("not_ready" in m for m in _sent(request))


def test_a_moved_part_links_to_its_capes_registry_row(rig):
    part = _ready_colour_part(rig)
    model_admin = admin.site._registry[AppearancePart]
    assert "Not in CAPE yet" in str(model_admin.cape_entry(part))
    request = _request()
    request.user = _account("link-editor")
    model_admin.submit_for_review(request, AppearancePart.objects.filter(pk=part.pk))
    assert "cae/appearance-part/red" in str(model_admin.cape_entry(part))


def test_a_part_shows_what_blocks_publishing_and_its_unlock_rule():
    part = AppearancePart.objects.create(
        key="sun-hat",
        display_name="Sun hat",
        slot="hat",
        kind="MESH",
        unlock={"type": "QUEST", "key": "castle"},
    )
    model_admin = AppearancePartAdmin(AppearancePart, admin.site)
    assert model_admin.unlock_rule(part) == "QUEST castle"
    assert model_admin.readiness(part).endswith("to fix")  # no asset and no rig version yet
    assert "part_asset_missing" in str(model_admin.blockers(part))


def test_rig_admin_lists_the_latest_version(rig):
    RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    assert RigAdmin(Rig, admin.site).latest_version(rig) == "v1 (draft)"


def test_a_colour_part_previews_its_colour_and_lists_the_rigs_it_fits(rig):
    version = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    part = AppearancePart.objects.create(
        key="red", display_name="Red", slot="tone", kind="COLOUR", colour="#cc0000"
    )
    part.rig_versions.add(version)
    model_admin = AppearancePartAdmin(AppearancePart, admin.site)
    assert model_admin.preview(part) == "#cc0000"
    assert model_admin.fits(part) == "lai-humanoid v1 (draft)"


def test_a_part_with_no_asset_says_so_instead_of_linking():
    part = AppearancePart.objects.create(key="sun", display_name="Sun", slot="hat", kind="MESH")
    assert "No version uploaded" in str(
        AppearancePartAdmin(AppearancePart, admin.site).preview(part)
    )


def test_an_approved_part_shows_every_field_read_only_and_a_draft_does_not(rig):
    part = _ready_colour_part(rig)
    model_admin = admin.site._registry[AppearancePart]
    request = _request()
    request.user = _account("freeze-editor", publish=True)
    assert "display_name" not in model_admin.get_readonly_fields(request, part)
    model_admin.submit_for_review(request, AppearancePart.objects.filter(pk=part.pk))
    model_admin.approve(request, AppearancePart.objects.filter(pk=part.pk))
    part.refresh_from_db()
    frozen = set(model_admin.get_readonly_fields(request, part))
    assert {"display_name", "colour", "rig_versions", "unlock", "slot"} <= frozen


def test_reopen_puts_a_rolled_back_part_back_to_draft_for_editing(rig):
    part = _ready_colour_part(rig)
    model_admin = admin.site._registry[AppearancePart]
    request = _request()
    request.user = _account("reopen-editor", publish=True)
    queryset = AppearancePart.objects.filter(pk=part.pk)
    for action in ("submit_for_review", "approve", "reopen"):
        getattr(model_admin, action)(request, queryset)
    part.refresh_from_db()
    assert part.status == "DRAFT"


def test_the_status_event_log_is_read_only(rig):
    event_admin = admin.site._registry[CaeStatusEvent]
    request = _request()
    assert event_admin.has_add_permission(request) is False
    assert event_admin.has_delete_permission(request) is False
    assert event_admin.has_change_permission(request, object()) is False


def test_the_existing_avatar_and_npc_variant_admins_can_assign_an_appearance():
    from apps.avatars.models import PlayerAvatar
    from apps.npcs.models import NpcModelVariant

    avatar_admin = admin.site._registry[PlayerAvatar]
    variant_admin = admin.site._registry[NpcModelVariant]
    request = _request()
    assert "appearance" in avatar_admin.autocomplete_fields
    assert "appearance" in variant_admin.get_fields(request, None)
    assert "appearance" in variant_admin.autocomplete_fields


def test_a_player_avatar_says_when_its_appearance_is_not_yet_published(rig):
    from apps.avatars.models import PlayerAvatar

    avatar_admin = admin.site._registry[PlayerAvatar]
    avatar = PlayerAvatar.objects.get(avatar_key="FOX")
    assert "None" in avatar_admin.appearance_state(avatar)
    avatar.appearance = AppearanceDefinition.objects.create(
        key="fox-whole", display_name="Fox", kind="WHOLE"
    )
    assert "only once PUBLISHED" in avatar_admin.appearance_state(avatar)


def test_a_save_that_loses_the_race_with_an_approval_changes_nothing_and_says_so(rig):
    part = _ready_colour_part(rig)
    model_admin = admin.site._registry[AppearancePart]
    stale = AppearancePart.objects.get(pk=part.pk)  # the form was opened on a draft
    publisher = _account("race-publisher", publish=True)
    request = _request()
    request.user = publisher
    model_admin.submit_for_review(request, AppearancePart.objects.filter(pk=part.pk))
    model_admin.approve(request, AppearancePart.objects.filter(pk=part.pk))
    stale.display_name = "Edited too late"
    model_admin.save_model(request, stale, form=None, change=True)
    model_admin.save_related(request, type("F", (), {"instance": stale})(), [], True)
    part.refresh_from_db()
    assert part.display_name == "Red"
    assert any("approved while you were editing" in m for m in _sent(request))


# --- swap back (revert_to) from the admin --------------------------------------------------------


def _published_and_approved(rig):
    """Two colour parts in one slot: `red` is published, `blue` is approved."""
    first = _ready_colour_part(rig)
    second = AppearancePart.objects.create(
        key="blue", display_name="Blue", slot="tone", kind="COLOUR", colour="#0000cc"
    )
    second.rig_versions.set(first.rig_versions.all())
    publisher = _account("swap-publisher", publish=True)
    for part in (first, second):
        publishing.submit_for_review(part, user=publisher)
        publishing.approve(part, user=publisher)
    publishing.publish(first, user=publisher)
    return first, second, publisher


def _swap(user, *parts):
    request = _request()
    request.user = user
    queryset = AppearancePart.objects.filter(pk__in=[p.pk for p in parts])
    admin.site._registry[AppearancePart].revert_to(request, queryset)
    return request


def test_the_swap_action_is_offered_on_every_status_managed_model():
    for model in (AppearanceDefinition, AppearancePart, Outfit):
        assert "revert_to" in admin.site._registry[model].actions


def test_swap_back_publishes_the_approved_row_and_rolls_back_the_published_one(rig):
    first, second, publisher = _published_and_approved(rig)
    request = _swap(publisher, first, second)
    first.refresh_from_db()
    second.refresh_from_db()
    assert (first.status, second.status) == ("APPROVED", "PUBLISHED"), _sent(request)
    events = CaeStatusEvent.objects.filter(
        stable_id__in=[f"cae/appearance-part/{k}" for k in ("red", "blue")]
    )
    assert {(e.from_status, e.to_status) for e in events} >= {
        ("PUBLISHED", "APPROVED"),
        ("APPROVED", "PUBLISHED"),
    }


@pytest.mark.parametrize("pick", ["one", "same_status", "three"])
def test_swap_back_refuses_a_selection_that_is_not_one_published_and_one_approved(rig, pick):
    first, second, publisher = _published_and_approved(rig)
    extra = AppearancePart.objects.create(key="x", display_name="X", slot="tone", kind="COLOUR")
    chosen = {
        "one": (first,),
        "same_status": (second, extra),
        "three": (first, second, extra),
    }[pick]
    request = _swap(publisher, *chosen)
    first.refresh_from_db()
    second.refresh_from_db()
    assert (first.status, second.status) == ("PUBLISHED", "APPROVED")
    assert any("Select exactly two rows" in m for m in _sent(request))


def test_swap_back_without_the_publish_permission_changes_nothing(rig):
    first, second, _ = _published_and_approved(rig)
    request = _swap(_account("swap-editor"), first, second)
    first.refresh_from_db()
    second.refresh_from_db()
    assert (first.status, second.status) == ("PUBLISHED", "APPROVED")
    assert any("may not" in m for m in _sent(request))


def test_swap_back_across_slots_is_refused_and_changes_nothing(rig):
    first, second, publisher = _published_and_approved(rig)
    other = AppearancePart.objects.create(
        key="cap", display_name="Cap", slot="hat", kind="COLOUR", colour="#111111"
    )
    other.rig_versions.set(first.rig_versions.all())
    publishing.submit_for_review(other, user=publisher)
    publishing.approve(other, user=publisher)
    request = _swap(publisher, first, other)
    first.refresh_from_db()
    other.refresh_from_db()
    assert (first.status, other.status) == ("PUBLISHED", "APPROVED")
    assert any("revert_needs_same_slot" in m for m in _sent(request))


def test_swap_back_to_a_row_that_fails_readiness_leaves_the_published_row_published(rig):
    """The republish is refused after the rollback ran: the transaction must undo the rollback."""
    first, _second, publisher = _published_and_approved(rig)
    broken = AppearancePart.objects.create(
        key="bare", display_name="Bare", slot="tone", kind="COLOUR", colour="#123456"
    )
    force_status(AppearancePart.objects.filter(pk=broken.pk), "APPROVED")  # approved, fits no rig
    broken.refresh_from_db()
    request = _swap(publisher, first, broken)
    first.refresh_from_db()
    broken.refresh_from_db()
    assert (first.status, broken.status) == ("PUBLISHED", "APPROVED"), _sent(request)
    assert any("not changed" in m for m in _sent(request))
    # no half-move left an audit event behind
    assert not CaeStatusEvent.objects.filter(
        stable_id="cae/appearance-part/red", from_status="PUBLISHED", to_status="APPROVED"
    ).exists()
