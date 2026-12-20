import pytest

from apps.characters import appearance
from apps.characters.models import AppearanceDefinition, AppearancePart, Outfit, Rig, RigVersion
from apps.characters.tests.helpers import make
from apps.characters.tests.spec_fixtures import humanoid_spec
from apps.characters.vocabulary import RigStatus


def codes(issues):
    return {i["code"] for i in issues}


@pytest.mark.parametrize(
    "rule",
    [{"type": "FREE"}, {"type": "ITEM", "key": "gold-hat"}, {"type": "QUEST", "key": "bay-bridge"}],
)
def test_valid_unlock_rules(rule):
    assert appearance.validate_unlock(rule) == []


@pytest.mark.parametrize(
    "rule",
    [
        None,
        [],
        {},
        {"type": "BUY"},
        {"type": "FREE", "key": "x"},
        {"type": "ITEM"},
        {"type": "ITEM", "key": " "},
        {"type": "QUEST", "key": 5},
        {"type": "ITEM", "key": "a", "price": 3},
    ],
)
def test_invalid_unlock_rules(rule):
    assert codes(appearance.validate_unlock(rule)) == {"unlock_invalid"}


def part(**over):
    base = {"slot": "hat", "kind": "MESH", "has_asset": True, "socket": "head", "rig_count": 1}
    return appearance.validate_part(**{**base, **over})


def test_a_hat_mesh_on_the_head_fits():
    assert part() == []


def test_a_mesh_part_needs_an_asset_a_rig_and_its_socket():
    assert codes(part(has_asset=False)) == {"part_asset_missing"}
    assert codes(part(rig_count=0)) == {"part_rig_missing"}
    assert codes(part(socket="")) == {"socket_required"}
    assert codes(part(socket="feet")) == {"socket_not_allowed"}


def test_a_non_attaching_slot_takes_no_socket():
    assert part(slot="top", socket="") == []
    assert codes(part(slot="top", socket="back")) == {"socket_not_allowed"}


def test_a_colour_part_needs_no_asset_and_no_socket():
    assert part(slot="skin", kind="COLOUR", has_asset=False, socket="") == []


def test_an_unknown_slot_is_refused():
    assert codes(part(slot="cape")) == {"slot_unknown"}


def test_an_outfit_has_one_part_per_slot():
    assert appearance.validate_outfit(["top", "pants", "hat"]) == []
    assert codes(appearance.validate_outfit(["top", "top"])) == {"outfit_slot_duplicate"}


def test_default_parts_must_use_allowed_slots():
    assert appearance.validate_default_parts({"hat": "gold"}, ["hat", "top"]) == []
    assert codes(appearance.validate_default_parts({"shoes": "x"}, ["hat"])) == {
        "default_slot_not_allowed"
    }
    assert codes(appearance.validate_default_parts({}, ["cape"])) == {"allowed_slots_invalid"}
    assert codes(appearance.validate_default_parts({"hat": ""}, ["hat"])) == {
        "default_parts_invalid"
    }


@pytest.fixture
def rig_version(db):
    rig = Rig.objects.create(key="lai-humanoid", display_name="LAI humanoid")
    version = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    version.approve()
    return version


@pytest.mark.django_db
def test_a_part_declares_the_rig_versions_it_fits(rig_version):
    other = Rig.objects.create(key="dragon", display_name="Dragon", kind="dragon")
    other_v = RigVersion.objects.create(
        rig=other,
        version=1,
        spec={"joints": {"r": "R"}, "clips": {"required": ["idle"], "optional": []}},
    )
    other_v.approve()
    hat = AppearancePart.objects.create(
        key="gold-hat", display_name="Gold hat", slot="hat", kind="COLOUR"
    )
    hat.rig_versions.add(rig_version)
    assert hat.fits(rig_version.pk) and not hat.fits(other_v.pk)
    assert codes(hat.problems()) == set()


@pytest.mark.django_db
def test_a_draft_rig_version_does_not_fit(db):
    rig = Rig.objects.create(key="r2", display_name="R2")
    draft = RigVersion.objects.create(rig=rig, version=1, spec=humanoid_spec())
    hat = AppearancePart.objects.create(key="h2", display_name="H2", slot="hat", kind="COLOUR")
    hat.rig_versions.add(draft)
    assert draft.status == RigStatus.DRAFT and not hat.fits(draft.pk)


@pytest.mark.django_db
def test_a_part_without_a_rig_reports_it():
    hat = AppearancePart.objects.create(key="h3", display_name="H3", slot="hat", kind="COLOUR")
    assert "part_rig_missing" in codes(hat.problems())


@pytest.mark.django_db
def test_an_outfit_reports_two_parts_in_one_slot(rig_version):
    a = AppearancePart.objects.create(key="t1", display_name="T1", slot="top", kind="COLOUR")
    b = AppearancePart.objects.create(key="t2", display_name="T2", slot="top", kind="COLOUR")
    outfit = Outfit.objects.create(key="red", display_name="Red")
    outfit.parts.add(a, b)
    assert codes(outfit.problems()) == {"outfit_slot_duplicate"}


@pytest.mark.django_db
def test_a_composed_appearance_needs_an_approved_rig_and_a_base(rig_version):
    from django.db import IntegrityError, transaction

    with pytest.raises(IntegrityError), transaction.atomic():
        AppearanceDefinition.objects.create(key="x", display_name="X", kind="COMPOSED")
    ap = AppearanceDefinition.objects.create(
        key="finn",
        display_name="Finn",
        kind="COMPOSED",
        rig_version=rig_version,
        allowed_slots=["hat"],
    )
    assert "base_asset_missing" in codes(ap.problems())


@pytest.mark.django_db
def test_a_whole_appearance_needs_no_rig():
    ap = AppearanceDefinition.objects.create(key="w", display_name="W", kind="WHOLE")
    assert ap.problems() == []


@pytest.mark.django_db
def test_the_status_values_are_enforced_by_the_database(rig_version):
    from django.db import IntegrityError, transaction

    with pytest.raises(IntegrityError), transaction.atomic():
        make(
            AppearancePart, key="bad", display_name="B", slot="hat", kind="COLOUR", status="RETIRED"
        )
