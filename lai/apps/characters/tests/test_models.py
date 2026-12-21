import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError

from apps.characters.models import ImmutableRigVersion, Rig, RigVersion
from apps.characters.tests.spec_fixtures import humanoid_spec
from apps.characters.vocabulary import RigStatus

pytestmark = pytest.mark.django_db


@pytest.fixture
def rig():
    return Rig.objects.create(key="lai-humanoid", display_name="LAI humanoid")


def draft(rig, version=1, spec=None):
    return RigVersion.objects.create(rig=rig, version=version, spec=spec or humanoid_spec())


def test_approve_records_hash_and_report_and_locks_the_version(rig):
    v = draft(rig)
    v.approve()
    v.refresh_from_db()
    assert v.status == RigStatus.APPROVED
    assert v.hash_matches() and v.validation_report == []


def test_an_invalid_spec_cannot_be_approved(rig):
    spec = humanoid_spec()
    del spec["joints"]["head"]
    v = draft(rig, spec=spec)
    with pytest.raises(ValidationError):
        v.approve()
    v.refresh_from_db()
    assert v.status == RigStatus.DRAFT


def test_an_approved_spec_cannot_be_edited(rig):
    v = draft(rig)
    v.approve()
    v.spec["height_m"] = [1.0, 2.0]
    with pytest.raises(ImmutableRigVersion):
        v.save()


def test_an_approved_version_cannot_be_reopened_or_rehashed(rig):
    v = draft(rig)
    v.approve()
    v.status = RigStatus.DRAFT
    with pytest.raises(ImmutableRigVersion):
        v.save()
    v.refresh_from_db()
    v.content_hash = "0" * 64
    with pytest.raises(ImmutableRigVersion):
        v.save()


def test_an_approved_version_can_be_archived_and_not_deleted(rig):
    v = draft(rig)
    v.approve()
    with pytest.raises(ImmutableRigVersion):
        v.delete()
    v.status = RigStatus.ARCHIVED
    v.save()
    v.refresh_from_db()
    assert v.status == RigStatus.ARCHIVED and v.hash_matches()


def test_a_tampered_spec_fails_the_hash_check(rig):
    v = draft(rig)
    v.approve()
    RigVersion.objects.filter(pk=v.pk).update(spec={**v.spec, "height_m": [0.5, 0.6]})
    v.refresh_from_db()
    assert not v.hash_matches()


def test_a_draft_can_still_be_edited_and_deleted(rig):
    v = draft(rig)
    v.spec["height_m"] = [1.1, 1.4]
    v.save()
    v.delete()
    assert not RigVersion.objects.exists()


def test_a_rig_and_version_number_is_unique(rig):
    draft(rig)
    with pytest.raises(IntegrityError):
        draft(rig)


def test_a_dragon_rig_registers_without_humanoid_joints(rig):
    dragon = Rig.objects.create(key="dragon", display_name="Dragon", kind="dragon")
    v = RigVersion.objects.create(
        rig=dragon,
        version=1,
        spec={
            "joints": {"root": "Root", "wing": "Wing_L"},
            "clips": {"required": ["idle"], "optional": []},
        },
    )
    v.approve()
    assert v.status == RigStatus.APPROVED


def test_the_rig_registry_stores_no_child_data():
    fields = {f.name for m in (Rig, RigVersion) for f in m._meta.get_fields()}
    assert not {"child", "user", "parent"} & fields


def test_archived_is_terminal_and_the_spec_stays_frozen(rig):
    """LAI-14 finding 1: archive, edit, then re-approve must all be refused."""
    v = draft(rig)
    v.approve()
    v.status = RigStatus.ARCHIVED
    v.save()
    v.spec = {**v.spec, "height_m": [0.1, 0.2]}
    with pytest.raises(ImmutableRigVersion):
        v.save()
    v.refresh_from_db()
    v.status = RigStatus.APPROVED
    with pytest.raises(ImmutableRigVersion):
        v.save()
    v.refresh_from_db()
    assert v.status == RigStatus.ARCHIVED and v.spec["height_m"] == [1.2, 1.5] and v.hash_matches()


def test_an_archived_version_cannot_be_deleted(rig):
    v = draft(rig)
    v.approve()
    v.status = RigStatus.ARCHIVED
    v.save()
    with pytest.raises(ImmutableRigVersion):
        v.delete()


def test_the_validation_report_is_frozen_after_approval(rig):
    v = draft(rig)
    v.approve()
    v.validation_report = [{"code": "x", "severity": "warning", "subject": ""}]
    with pytest.raises(ImmutableRigVersion):
        v.save()


def test_a_version_cannot_be_created_approved_or_archived(rig):
    """LAI-14 finding 2: approve() is the only door to APPROVED."""
    for status in (RigStatus.APPROVED, RigStatus.ARCHIVED):
        with pytest.raises(ImmutableRigVersion):
            RigVersion.objects.create(
                rig=rig, version=1, spec={"joints": {"a": "b"}}, status=status
            )
    assert not RigVersion.objects.exists()


def test_flipping_a_valid_draft_by_hand_is_the_same_as_approve(rig):
    """Whatever the caller sets, the hash and report are recomputed from the spec."""
    v = draft(rig)
    v.status = RigStatus.APPROVED
    v.content_hash = "a" * 64
    v.save()
    v.refresh_from_db()
    assert v.status == RigStatus.APPROVED and v.hash_matches() and v.validation_report == []


def test_the_database_refuses_an_approved_row_without_a_hash(rig):
    v = draft(rig)
    with pytest.raises(IntegrityError):
        RigVersion.objects.filter(pk=v.pk).update(status=RigStatus.APPROVED)


def test_an_empty_animal_rig_cannot_be_approved():
    """LAI-14 finding 3."""
    animal = Rig.objects.create(key="cat", display_name="Cat", kind="animal")
    v = RigVersion.objects.create(rig=animal, version=1, spec={"joints": {}})
    with pytest.raises(ValidationError):
        v.approve()


def test_a_humanoid_without_hierarchy_cannot_be_approved(rig):
    """LAI-14 finding 4."""
    spec = humanoid_spec()
    del spec["hierarchy"]
    v = draft(rig, spec=spec)
    with pytest.raises(ValidationError):
        v.approve()
    v.refresh_from_db()
    assert v.status == RigStatus.DRAFT


def test_a_tampered_row_is_detected_so_readers_can_refuse_it(rig):
    v = draft(rig)
    v.approve()
    RigVersion.objects.filter(pk=v.pk).update(spec={"joints": {"x": "y"}})
    v.refresh_from_db()
    assert v.hash_matches() is False


def test_a_forged_hash_and_report_cannot_approve_an_invalid_spec(rig):
    """LAI-14's forged sequence: valid-looking hash and an empty report on an invalid spec."""
    from apps.characters import rigs

    spec = {"joints": {"a": "b"}}
    v = draft(rig, spec=spec)
    v.content_hash = rigs.content_hash(spec)
    v.validation_report = []
    v.status = RigStatus.APPROVED
    with pytest.raises(ImmutableRigVersion):
        v.save()
    v.refresh_from_db()
    assert v.status == RigStatus.DRAFT


def test_a_forged_report_on_a_valid_spec_is_replaced_by_the_real_one(rig):
    v = draft(rig)
    v.validation_report = [{"code": "forged", "severity": "warning", "subject": ""}]
    v.status = RigStatus.APPROVED
    v.save()
    v.refresh_from_db()
    assert v.validation_report == [] and v.hash_matches()
