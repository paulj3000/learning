"""The only status writer: allowed moves, guards, permission, CAPE mirror (ADR-097)."""

import pytest
from django.contrib.auth.models import Permission
from django.core.exceptions import PermissionDenied

from apps.cape.models import ContentRegistryEntry
from apps.characters import publishing
from apps.characters.models import AppearanceDefinition, AppearancePart, Outfit, Rig, RigVersion
from apps.characters.publishing import TransitionRefused
from apps.characters.tests.helpers import force_status
from apps.characters.tests.spec_fixtures import humanoid_spec
from apps.users.models import ParentAccount

pytestmark = pytest.mark.django_db


def account(sub, *, publish=False, superuser=False):
    user = ParentAccount.objects.get_or_create_for_cognito(sub)
    user.is_staff = True
    user.is_superuser = superuser
    user.save()
    if publish:
        user.user_permissions.add(Permission.objects.get(codename="publish_cae_content"))
        user = ParentAccount.objects.get(pk=user.pk)  # drop the permission cache
    return user


@pytest.fixture
def editor():
    return account("editor-sub")


@pytest.fixture
def publisher():
    return account("publisher-sub", publish=True)


@pytest.fixture
def rig():
    version = RigVersion.objects.create(
        rig=Rig.objects.create(key="lai-humanoid", display_name="H"),
        version=1,
        spec=humanoid_spec(),
    )
    version.approve()
    return version


@pytest.fixture
def hat(rig):
    part = AppearancePart.objects.create(
        key="gold-hat", display_name="Gold", slot="hat", kind="COLOUR"
    )
    part.rig_versions.add(rig)
    return part


def walk_to_published(obj, editor, publisher):
    publishing.submit_for_review(obj, user=editor)
    publishing.approve(obj, user=publisher)
    return publishing.publish(obj, user=publisher)


def test_the_full_lifecycle_and_the_capes_mirror(hat, editor, publisher):
    walk_to_published(hat, editor, publisher)
    hat.refresh_from_db()
    assert hat.status == "PUBLISHED"
    entry = ContentRegistryEntry.objects.get(stable_id="cae/appearance-part/gold-hat")
    assert entry.publication_status == "PUBLISHED" and entry.engine_id == "cae"
    assert entry.kind == "appearance-part" and entry.object_id == str(hat.pk)
    publishing.rollback(hat, user=publisher)
    publishing.archive(hat, user=publisher)
    entry.refresh_from_db()
    assert entry.publication_status == "ARCHIVED"


def test_an_editor_can_submit_and_withdraw_but_nothing_more(hat, editor):
    publishing.submit_for_review(hat, user=editor)
    publishing.withdraw(hat, user=editor)
    publishing.submit_for_review(hat, user=editor)
    for step in (publishing.approve, publishing.archive):
        with pytest.raises(PermissionDenied):
            step(hat, user=editor)
    hat.refresh_from_db()
    assert hat.status == "IN_REVIEW"


def test_an_anonymous_caller_is_refused(hat):
    from django.contrib.auth.models import AnonymousUser

    with pytest.raises(PermissionDenied):
        publishing.submit_for_review(hat, user=AnonymousUser())


def test_a_superuser_may_publish(hat, editor):
    boss = account("boss-sub", superuser=True)
    walk_to_published(hat, editor, boss)
    hat.refresh_from_db()
    assert hat.status == "PUBLISHED"


@pytest.mark.parametrize(
    ("start", "target"),
    [
        ("DRAFT", "PUBLISHED"),
        ("DRAFT", "APPROVED"),
        ("IN_REVIEW", "PUBLISHED"),
        ("ARCHIVED", "DRAFT"),
        ("ARCHIVED", "PUBLISHED"),
        ("PUBLISHED", "DRAFT"),
    ],
)
def test_a_move_outside_the_table_is_refused(hat, publisher, start, target):
    force_status(AppearancePart.objects.filter(pk=hat.pk), start)
    hat.refresh_from_db()
    with pytest.raises(TransitionRefused) as refused:
        publishing.transition(hat, target, user=publisher)
    assert refused.value.code == "move_not_allowed"


def test_a_part_with_problems_cannot_enter_review(rig, editor):
    bare = AppearancePart.objects.create(key="bare", display_name="Bare", slot="hat", kind="COLOUR")
    with pytest.raises(TransitionRefused) as refused:
        publishing.submit_for_review(bare, user=editor)  # no rig declared
    assert refused.value.code == "not_ready"
    assert {i["code"] for i in refused.value.issues} == {"part_rig_missing"}


def test_a_part_on_a_draft_or_archived_rig_cannot_move_forward(editor):
    version = RigVersion.objects.create(
        rig=Rig.objects.create(key="r2", display_name="R2"), version=1, spec=humanoid_spec()
    )
    part = AppearancePart.objects.create(key="p2", display_name="P2", slot="hat", kind="COLOUR")
    part.rig_versions.add(version)
    with pytest.raises(TransitionRefused) as refused:
        publishing.submit_for_review(part, user=editor)
    assert "rig_not_approved" in {i["code"] for i in refused.value.issues}


def test_a_tampered_rig_blocks_publishing(hat, editor, publisher, rig):
    publishing.submit_for_review(hat, user=editor)
    publishing.approve(hat, user=publisher)
    RigVersion.objects.filter(pk=rig.pk).update(spec={"joints": {"x": "y"}})
    with pytest.raises(TransitionRefused):
        publishing.publish(hat, user=publisher)
    hat.refresh_from_db()
    assert hat.status == "APPROVED"


def test_a_mesh_part_needs_a_published_asset_to_be_published(rig, editor, publisher):
    from apps.avatars.tests.test_avatars import ready_fox

    asset = ready_fox().model_asset
    mesh = AppearancePart.objects.create(
        key="cap", display_name="Cap", slot="hat", kind="MESH", asset=asset, socket="head"
    )
    mesh.rig_versions.add(rig)
    publishing.submit_for_review(mesh, user=editor)
    publishing.approve(mesh, user=publisher)
    publishing.publish(mesh, user=publisher)  # the fox model is published, so it resolves
    broken = AppearancePart.objects.create(
        key="cap2", display_name="Cap2", slot="hat", kind="MESH", asset=asset, socket="head"
    )
    broken.rig_versions.add(rig)
    AppearancePart.objects.filter(pk=broken.pk).update(asset=None)
    broken.refresh_from_db()
    with pytest.raises(TransitionRefused):
        publishing.submit_for_review(broken, user=editor)


def test_an_outfit_publishes_only_when_every_part_is(hat, editor, publisher, rig):
    top = AppearancePart.objects.create(
        key="red-top", display_name="Red", slot="top", kind="COLOUR"
    )
    top.rig_versions.add(rig)
    outfit = Outfit.objects.create(key="red-outfit", display_name="Red outfit")
    outfit.parts.add(hat, top)
    publishing.submit_for_review(outfit, user=editor)
    publishing.approve(outfit, user=publisher)
    with pytest.raises(TransitionRefused) as refused:
        publishing.publish(outfit, user=publisher)
    assert {i["code"] for i in refused.value.issues} == {"outfit_part_not_published"}
    walk_to_published(hat, editor, publisher)
    walk_to_published(top, editor, publisher)
    publishing.publish(outfit, user=publisher)


def test_an_appearance_follows_the_same_lifecycle(rig, editor, publisher):
    appearance = AppearanceDefinition.objects.create(
        key="fox-look", display_name="Fox", kind="WHOLE", base_asset=None
    )
    walk_to_published(appearance, editor, publisher)
    assert ContentRegistryEntry.objects.get(stable_id="cae/appearance-definition/fox-look")


def test_rollback_withdraws_a_published_part_to_approved(hat, editor, publisher):
    """APPROVED is not offered to children (test_selection_api gates), so this stops delivery."""
    walk_to_published(hat, editor, publisher)
    publishing.rollback(hat, user=publisher)
    hat.refresh_from_db()
    assert hat.status == "APPROVED"
    entry = ContentRegistryEntry.objects.get(stable_id="cae/appearance-part/gold-hat")
    assert entry.publication_status == "APPROVED"


def test_rigs_go_through_approve_rig_and_archive_rig_and_sync_cape(editor, publisher):
    version = RigVersion.objects.create(
        rig=Rig.objects.create(key="r3", display_name="R3"), version=1, spec=humanoid_spec()
    )
    with pytest.raises(PermissionDenied):
        publishing.approve_rig(version, user=editor)
    publishing.approve_rig(version, user=publisher)
    entry = ContentRegistryEntry.objects.get(stable_id=f"cae/rig-version/{version.pk}")
    assert entry.publication_status == "APPROVED"
    publishing.archive_rig(version, user=publisher)
    entry.refresh_from_db()
    assert entry.publication_status == "ARCHIVED"
    with pytest.raises(TransitionRefused):
        publishing.archive_rig(version, user=publisher)


def test_an_invalid_rig_cannot_be_approved_through_the_service(publisher):
    version = RigVersion.objects.create(
        rig=Rig.objects.create(key="r4", display_name="R4"), version=1, spec={"joints": {}}
    )
    with pytest.raises(TransitionRefused) as refused:
        publishing.approve_rig(version, user=publisher)
    assert refused.value.code == "not_ready"


def test_transition_refuses_a_rig_version(publisher, rig):
    with pytest.raises(TransitionRefused):
        publishing.transition(rig, "ARCHIVED", user=publisher)


def test_a_rig_cannot_be_approved_or_used_while_its_clip_library_is_unpublished(publisher):
    from apps.assets.tests.helpers import make_definition

    make_definition("lib-draft", kind="character", category="character")  # no published version
    spec = humanoid_spec()
    spec["clips"]["library_ref"] = "lib-draft"
    version = RigVersion.objects.create(
        rig=Rig.objects.create(key="r-lib", display_name="R"), version=1, spec=spec
    )
    with pytest.raises(TransitionRefused) as refused:
        publishing.approve_rig(version, user=publisher)
    assert {i["code"] for i in refused.value.issues} == {"clip_library_unpublished"}
    assert RigVersion.objects.get(pk=version.pk).status == "DRAFT"


def test_a_rig_with_a_published_clip_library_is_approved_and_publishes_parts(editor, publisher):
    from apps.avatars.tests.test_avatars import ready_fox

    library = ready_fox().model_asset  # a published model asset stands in for the clip file
    spec = humanoid_spec()
    spec["clips"]["library_ref"] = library.asset_id
    version = RigVersion.objects.create(
        rig=Rig.objects.create(key="r-lib2", display_name="R"), version=1, spec=spec
    )
    publishing.approve_rig(version, user=publisher)
    part = AppearancePart.objects.create(key="p-lib", display_name="P", slot="hat", kind="COLOUR")
    part.rig_versions.add(version)
    walk_to_published(part, editor, publisher)
    assert AppearancePart.objects.get(pk=part.pk).status == "PUBLISHED"
