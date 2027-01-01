"""An NPC variant with a published composed appearance names its rig and default parts in the
release snapshot (flag on); everything else is exactly as before (flag off, no appearance,
unpublished appearance, tampered rig, locked default part)."""

import json

import pytest

from apps.characters import publishing
from apps.characters.models import AppearanceDefinition, AppearancePart, Rig, RigVersion
from apps.characters.selection import resolved_default
from apps.characters.tests.helpers import force_status, make
from apps.characters.tests.spec_fixtures import humanoid_spec
from apps.npcs.models import NpcModelVariant
from apps.npcs.publishing.snapshot import Built, _variant
from apps.npcs.tests.helpers import make_character
from apps.users.models import ParentAccount

pytestmark = [pytest.mark.django_db, pytest.mark.postgres]


@pytest.fixture
def world():
    user = ParentAccount.objects.get_or_create_for_cognito("pub-sub")
    user.is_staff = True
    user.save()
    from django.contrib.auth.models import Permission

    user.user_permissions.add(Permission.objects.get(codename="publish_cae_content"))
    user = ParentAccount.objects.get(pk=user.pk)
    rig = RigVersion.objects.create(
        rig=Rig.objects.create(key="lai-humanoid", display_name="H"),
        version=1,
        spec=humanoid_spec(),
    )
    publishing.approve_rig(rig, user=user)
    hat = AppearancePart.objects.create(
        key="red-hat", display_name="Red", slot="hat", kind="COLOUR", colour="#c00000"
    )
    hat.rig_versions.add(rig)
    for row in (hat,):
        publishing.submit_for_review(row, user=user)
        publishing.approve(row, user=user)
        publishing.publish(row, user=user)
    character = make_character("cae-npc")
    appearance = AppearanceDefinition.objects.create(
        key="npc-look",
        base_asset=character.variants.get().model_asset,
        display_name="Look",
        kind="COMPOSED",
        rig_version=rig,
        allowed_slots=["hat"],
        default_parts={"hat": "red-hat"},
    )
    publishing.submit_for_review(appearance, user=user)
    publishing.approve(appearance, user=user)
    publishing.publish(appearance, user=user)
    variant = character.variants.get()
    variant.appearance = appearance
    variant.save()
    return {"user": user, "rig": rig, "appearance": appearance, "variant": variant}


def snapshot_of(variant):
    variant = NpcModelVariant.objects.get(pk=variant.pk)
    return _variant(variant, "cae-npc", Built(snapshot={}))


def test_flag_on_the_snapshot_names_the_rig_and_the_free_default_parts(world, settings):
    settings.LAI_CAE_ENABLED = True
    document = snapshot_of(world["variant"])["appearance"]
    assert document["key"] == "npc-look" and document["rig"]["key"] == "lai-humanoid"
    assert [p["key"] for p in document["parts"]] == [
        "red-hat"
    ]  # a default must be free (validated at publish)


def test_flag_off_the_snapshot_is_exactly_what_it_was(world, settings):
    settings.LAI_CAE_ENABLED = False
    assert "appearance" not in snapshot_of(world["variant"])


def test_flag_off_the_snapshot_is_byte_identical_to_a_variant_with_no_appearance(world, settings):
    """Not just "no appearance key": the whole served document is the same bytes as before CAE."""
    settings.LAI_CAE_ENABLED = False
    with_look = json.dumps(snapshot_of(world["variant"]), sort_keys=True, default=str)
    NpcModelVariant.objects.filter(pk=world["variant"].pk).update(appearance=None)
    without = json.dumps(snapshot_of(world["variant"]), sort_keys=True, default=str)
    assert with_look == without


def test_a_variant_without_an_appearance_is_unchanged(world, settings):
    settings.LAI_CAE_ENABLED = True
    NpcModelVariant.objects.filter(pk=world["variant"].pk).update(appearance=None)
    assert "appearance" not in snapshot_of(world["variant"])


def test_an_unpublished_appearance_is_not_served(world, settings):
    settings.LAI_CAE_ENABLED = True
    force_status(AppearanceDefinition.objects.filter(pk=world["appearance"].pk), "APPROVED")
    assert "appearance" not in snapshot_of(world["variant"])


def test_a_tampered_rig_is_not_served(world, settings):
    settings.LAI_CAE_ENABLED = True
    RigVersion.objects.filter(pk=world["rig"].pk).update(spec={"joints": {"x": "y"}})
    assert resolved_default(AppearanceDefinition.objects.get(pk=world["appearance"].pk)) is None


def test_a_retired_default_part_drops_out(world, settings):
    settings.LAI_CAE_ENABLED = True
    force_status(AppearancePart.objects.filter(key="red-hat"), "ARCHIVED")
    assert snapshot_of(world["variant"])["appearance"]["parts"] == []


def test_a_whole_model_appearance_is_not_a_composed_one(world):
    whole = make(
        AppearanceDefinition, key="whole", display_name="W", kind="WHOLE", status="PUBLISHED"
    )
    assert resolved_default(whole) is None
    assert resolved_default(None) is None
