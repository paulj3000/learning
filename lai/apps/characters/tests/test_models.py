import pytest
from django.core.exceptions import ValidationError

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
    with pytest.raises(Exception):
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
