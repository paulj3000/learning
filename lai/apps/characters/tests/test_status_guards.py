"""LAI-14 defects 1 and 2: status has one writer, and approved or published content is frozen."""

import ast
from pathlib import Path

import pytest
from django.core.exceptions import PermissionDenied
from django.db import transaction

from apps.characters import publishing
from apps.characters.models import (
    AppearanceDefinition,
    AppearancePart,
    AppendOnlyViolation,
    CaeStatusEvent,
    ContentFrozen,
    Outfit,
    Rig,
    RigVersion,
    StatusWriteRefused,
)
from apps.characters.publishing import TransitionRefused
from apps.characters.tests.helpers import force_status, make
from apps.characters.tests.spec_fixtures import humanoid_spec
from apps.characters.tests.test_publishing import account, walk_to_published  # noqa: F401
from apps.users.models import ParentAccount  # noqa: F401

pytestmark = pytest.mark.django_db
APP = Path(__file__).resolve().parents[1]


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
def editor():
    return account("editor-sub")


@pytest.fixture
def publisher():
    return account("publisher-sub", publish=True)


@pytest.fixture
def hat(rig):
    part = AppearancePart.objects.create(
        key="gold-hat", display_name="Gold", slot="hat", kind="COLOUR"
    )
    part.rig_versions.add(rig)
    return part


@pytest.fixture
def published_hat(hat, editor, publisher):
    walk_to_published(hat, editor, publisher)
    hat.refresh_from_db()
    return hat


# --- defect 1: one status writer -----------------------------------------------------------------


@pytest.mark.parametrize("model", [AppearanceDefinition, AppearancePart, Outfit])
def test_a_new_row_cannot_be_created_published(model):
    fields = {"key": "x", "display_name": "X"}
    if model is AppearanceDefinition:
        fields["kind"] = "WHOLE"
    if model is AppearancePart:
        fields.update(slot="hat", kind="COLOUR")
    with pytest.raises(StatusWriteRefused):
        model.objects.create(status="PUBLISHED", **fields)
    assert not model.objects.exists()


def test_a_direct_save_cannot_publish(hat):
    hat.status = "PUBLISHED"
    with pytest.raises(StatusWriteRefused):
        hat.save()
    hat.refresh_from_db()
    assert hat.status == "DRAFT"


def test_queryset_update_cannot_publish(hat):
    with pytest.raises(StatusWriteRefused):
        AppearancePart.objects.filter(pk=hat.pk).update(status="PUBLISHED")
    assert AppearancePart.objects.get(pk=hat.pk).status == "DRAFT"


def test_bulk_update_and_bulk_create_cannot_set_status(hat):
    hat.status = "PUBLISHED"
    with pytest.raises(StatusWriteRefused):
        AppearancePart.objects.bulk_update([hat], ["status"])
    with pytest.raises(StatusWriteRefused):
        AppearancePart.objects.bulk_create(
            [
                AppearancePart(
                    key="b", display_name="B", slot="hat", kind="COLOUR", status="PUBLISHED"
                )
            ]
        )


def test_a_model_form_cannot_change_status(hat):
    """An admin form that exposes `status` still cannot move the row (the model refuses)."""
    from django.forms import modelform_factory

    form_class = modelform_factory(AppearancePart, fields=["display_name", "status"])
    form = form_class({"display_name": hat.display_name, "status": "PUBLISHED"}, instance=hat)
    assert form.is_valid()
    with pytest.raises(StatusWriteRefused):
        form.save()
    assert AppearancePart.objects.get(pk=hat.pk).status == "DRAFT"


def test_the_service_is_the_door(hat, editor, publisher):
    walk_to_published(hat, editor, publisher)
    assert AppearancePart.objects.get(pk=hat.pk).status == "PUBLISHED"


def _non_test_sources(path: Path):
    return [f for f in path.rglob("*.py") if "tests" not in f.parts and "migrations" not in f.parts]


def _status_writers(path: Path) -> list[str]:
    """Non-test places that assign `.status`, update `status=`, or import the gate itself."""
    found = []
    for file in _non_test_sources(path):
        tree = ast.parse(file.read_text())
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign) and any(
                isinstance(t, ast.Attribute) and t.attr == "status" for t in node.targets
            ):
                found.append(f"{file.name}:{node.lineno}")
            if (
                isinstance(node, ast.Call)
                and isinstance(node.func, ast.Attribute)
                and node.func.attr in ("update", "bulk_update")
                and any(k.arg == "status" for k in node.keywords)
            ):
                found.append(f"{file.name}:{node.lineno}")
            if isinstance(node, ast.ImportFrom) and any(
                a.name == "status_change_allowed" for a in node.names
            ):
                found.append(f"{file.name}:{node.lineno}")
            if isinstance(node, ast.Attribute) and node.attr == "status_change_allowed":
                found.append(f"{file.name}:{node.lineno}")
    return found


def test_the_scanner_finds_a_status_writer(tmp_path):
    (tmp_path / "bad.py").write_text(
        "def f(p):\n    p.status = 'PUBLISHED'\n    P.objects.update(status='X')\n"
    )
    assert len(_status_writers(tmp_path)) == 2


def test_the_scanner_finds_an_import_of_the_gate(tmp_path):
    (tmp_path / "sneaky.py").write_text(
        "from apps.characters.models import status_change_allowed\n"
    )
    (tmp_path / "sneaky2.py").write_text(
        "from apps.characters import models\nmodels.status_change_allowed()\n"
    )
    assert len(_status_writers(tmp_path)) == 2


def test_only_the_publishing_service_and_the_model_guards_write_status():
    allowed = {"publishing.py", "models.py"}
    outside = [w for w in _status_writers(APP) if w.split(":")[0] not in allowed]
    # reference_seed.py may set the status of an existing PlayerAvatar, and nothing else.
    seed_lines = [w for w in outside if w.startswith("reference_seed.py:")]
    source = (APP / "reference_seed.py").read_text().splitlines()
    assert [source[int(w.split(":")[1]) - 1].strip() for w in seed_lines] == [
        "avatar.status = AvatarStatus.AVAILABLE"
    ]
    assert [w for w in outside if not w.startswith("reference_seed.py:")] == []
    assert "status_change_allowed" not in "\n".join(source)


# --- defect 2: approved and published content is frozen -----------------------------------------


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("slot", "top"),
        ("display_name", "Changed"),
        ("socket", "head"),
        ("colour", "#000000"),
        ("unlock", {"type": "ITEM", "key": "x"}),
        ("licence_ref", "x"),
    ],
)
def test_published_part_content_cannot_be_edited(published_hat, field, value):
    setattr(published_hat, field, value)
    with pytest.raises(ContentFrozen):
        published_hat.save()
    with pytest.raises(ContentFrozen):
        AppearancePart.objects.filter(pk=published_hat.pk).update(**{field: value})


def test_approved_content_is_frozen_too(hat, editor, publisher):
    publishing.submit_for_review(hat, user=editor)
    publishing.approve(hat, user=publisher)
    hat.slot = "top"
    with pytest.raises(ContentFrozen):
        hat.save()


def test_a_published_part_cannot_change_its_rig_versions(published_hat, rig):
    other = RigVersion.objects.create(
        rig=Rig.objects.create(key="other", display_name="O"), version=1, spec=humanoid_spec()
    )
    other.approve()
    with pytest.raises(ContentFrozen), transaction.atomic():
        published_hat.rig_versions.add(other)
    with pytest.raises(ContentFrozen), transaction.atomic():
        published_hat.rig_versions.remove(rig)
    with pytest.raises(ContentFrozen), transaction.atomic():
        published_hat.rig_versions.clear()
    with pytest.raises(ContentFrozen), transaction.atomic():
        other.parts.add(published_hat)  # the reverse side
    assert list(published_hat.rig_versions.all()) == [rig]


def test_a_published_outfit_cannot_change_its_parts(hat, editor, publisher, rig):
    top = AppearancePart.objects.create(
        key="red-top", display_name="Red", slot="top", kind="COLOUR"
    )
    top.rig_versions.add(rig)
    outfit = Outfit.objects.create(key="o", display_name="O")
    outfit.parts.add(hat)
    walk_to_published(hat, editor, publisher)
    walk_to_published(top, editor, publisher)
    walk_to_published(outfit, editor, publisher)
    with pytest.raises(ContentFrozen), transaction.atomic():
        outfit.parts.add(top)
    outfit.display_name = "Renamed"
    with pytest.raises(ContentFrozen):
        outfit.save()


def test_the_way_to_edit_is_rollback_reopen_then_review(published_hat, editor, publisher):
    publishing.rollback(published_hat, user=publisher)
    with pytest.raises(ContentFrozen):
        published_hat.refresh_from_db() or setattr(
            published_hat, "slot", "top"
        ) or published_hat.save()
    publishing.transition(published_hat, "DRAFT", user=publisher)
    published_hat.refresh_from_db()
    published_hat.slot = "top"
    published_hat.save()  # a draft is editable again
    assert AppearancePart.objects.get(pk=published_hat.pk).slot == "top"
    publishing.submit_for_review(published_hat, user=editor)  # and goes back through review


def test_a_draft_stays_editable(hat):
    hat.display_name = "Changed"
    hat.save()
    AppearancePart.objects.filter(pk=hat.pk).update(slot="top")


def test_reopen_needs_the_publish_permission(hat, editor, publisher):
    publishing.submit_for_review(hat, user=editor)
    publishing.approve(hat, user=publisher)
    with pytest.raises(Exception, match="publish_permission_required"):
        publishing.transition(hat, "DRAFT", user=editor)


# --- the audit trail ----------------------------------------------------------------------------


def test_every_move_leaves_an_append_only_event(hat, editor, publisher):
    walk_to_published(hat, editor, publisher)
    publishing.rollback(hat, user=publisher)
    events = list(CaeStatusEvent.objects.filter(stable_id="cae/appearance-part/gold-hat"))
    assert [(e.from_status, e.to_status) for e in events] == [
        ("DRAFT", "IN_REVIEW"),
        ("IN_REVIEW", "APPROVED"),
        ("APPROVED", "PUBLISHED"),
        ("PUBLISHED", "APPROVED"),
    ]
    assert events[0].actor == editor and events[1].actor == publisher
    assert all(len(e.content_hash) == 64 for e in events)
    assert events[0].content_hash == events[2].content_hash  # unchanged content, same hash


def test_events_cannot_be_edited_or_deleted(hat, editor):
    publishing.submit_for_review(hat, user=editor)
    event = CaeStatusEvent.objects.get()
    event.to_status = "PUBLISHED"
    with pytest.raises(AppendOnlyViolation):
        event.save()
    with pytest.raises(AppendOnlyViolation):
        event.delete()


def test_rig_moves_are_recorded_too(publisher):
    version = RigVersion.objects.create(
        rig=Rig.objects.create(key="r9", display_name="R9"), version=1, spec=humanoid_spec()
    )
    publishing.approve_rig(version, user=publisher)
    publishing.archive_rig(version, user=publisher)
    moves = CaeStatusEvent.objects.filter(stable_id=f"cae/rig-version/{version.pk}")
    assert [(e.from_status, e.to_status) for e in moves] == [
        ("DRAFT", "APPROVED"),
        ("APPROVED", "ARCHIVED"),
    ]


def test_the_status_guard_does_not_touch_fixtures_that_build_a_state():
    row = make(
        AppearancePart, key="f", display_name="F", slot="hat", kind="COLOUR", status="ARCHIVED"
    )
    force_status(AppearancePart.objects.filter(pk=row.pk), "DRAFT")
    assert AppearancePart.objects.get(pk=row.pk).status == "DRAFT"


# --- minimal P0 rollback -------------------------------------------------------------------------


def test_revert_republishes_the_previous_row_with_two_audited_events(
    published_hat, editor, publisher, rig
):
    newer = AppearancePart.objects.create(
        key="blue-hat", display_name="Blue", slot="hat", kind="COLOUR"
    )
    newer.rig_versions.add(rig)
    publishing.submit_for_review(newer, user=editor)
    publishing.approve(newer, user=publisher)
    # the older hat is published; swap to the newer one, then revert back
    publishing.revert_to(published_hat, newer, user=publisher)
    publishing.revert_to(newer, published_hat, user=publisher)
    assert AppearancePart.objects.get(key="gold-hat").status == "PUBLISHED"
    assert AppearancePart.objects.get(key="blue-hat").status == "APPROVED"
    moves = CaeStatusEvent.objects.filter(stable_id="cae/appearance-part/blue-hat")
    assert [(e.from_status, e.to_status) for e in moves][-2:] == [
        ("APPROVED", "PUBLISHED"),
        ("PUBLISHED", "APPROVED"),
    ]


def test_revert_is_all_or_nothing(published_hat, publisher, rig):
    broken = AppearancePart.objects.create(key="bare", display_name="B", slot="hat", kind="COLOUR")
    force_status(AppearancePart.objects.filter(pk=broken.pk), "APPROVED")  # approved, no rig
    broken.refresh_from_db()
    with pytest.raises(TransitionRefused):
        publishing.revert_to(published_hat, broken, user=publisher)
    assert AppearancePart.objects.get(pk=published_hat.pk).status == "PUBLISHED"


def test_revert_needs_permission_same_slot_and_kind(published_hat, editor, publisher, rig):
    top = AppearancePart.objects.create(key="red-top", display_name="R", slot="top", kind="COLOUR")
    top.rig_versions.add(rig)
    force_status(AppearancePart.objects.filter(pk=top.pk), "APPROVED")
    top.refresh_from_db()
    with pytest.raises(TransitionRefused, match="revert_needs_same_slot"):
        publishing.revert_to(published_hat, top, user=publisher)
    with pytest.raises(TransitionRefused, match="revert_needs_same_kind"):
        publishing.revert_to(published_hat, Outfit(key="o", display_name="O"), user=publisher)
    other = AppearancePart.objects.create(key="g2", display_name="G2", slot="hat", kind="COLOUR")
    other.rig_versions.add(rig)
    force_status(AppearancePart.objects.filter(pk=other.pk), "APPROVED")
    other.refresh_from_db()
    with pytest.raises(PermissionDenied):
        publishing.revert_to(published_hat, other, user=editor)


# --- LAI-14 re-review: delete, append-only querysets, typed member refusal ------------------------


@pytest.mark.parametrize("state", ["APPROVED", "PUBLISHED", "ARCHIVED", "IN_REVIEW"])
def test_only_a_draft_can_be_deleted(hat, state):
    force_status(AppearancePart.objects.filter(pk=hat.pk), state)
    hat.refresh_from_db()
    with pytest.raises(ContentFrozen):
        hat.delete()
    with pytest.raises(ContentFrozen):
        AppearancePart.objects.filter(pk=hat.pk).delete()
    with pytest.raises(ContentFrozen):
        AppearancePart.objects.all().delete()
    assert AppearancePart.objects.filter(pk=hat.pk).exists()


@pytest.mark.parametrize("model", [AppearanceDefinition, Outfit])
def test_a_published_appearance_or_outfit_cannot_be_deleted(model):
    fields = {"key": "k", "display_name": "K"}
    if model is AppearanceDefinition:
        fields["kind"] = "WHOLE"
    row = make(model, status="PUBLISHED", **fields)
    with pytest.raises(ContentFrozen):
        row.delete()
    with pytest.raises(ContentFrozen):
        model.objects.all().delete()


def test_a_draft_can_still_be_deleted(hat):
    hat.delete()
    assert not AppearancePart.objects.exists()


def test_status_events_cannot_be_rewritten_or_emptied_by_queryset(hat, editor):
    publishing.submit_for_review(hat, user=editor)
    with pytest.raises(AppendOnlyViolation):
        CaeStatusEvent.objects.filter(stable_id="cae/appearance-part/gold-hat").update(
            to_status="X"
        )
    with pytest.raises(AppendOnlyViolation):
        CaeStatusEvent.objects.all().delete()
    with pytest.raises(AppendOnlyViolation):
        CaeStatusEvent.objects.bulk_update(list(CaeStatusEvent.objects.all()), ["to_status"])
    assert CaeStatusEvent.objects.count() == 1


def test_deleting_a_staff_account_keeps_the_event_trail(hat, editor):
    publishing.submit_for_review(hat, user=editor)
    ParentAccount.objects.filter(pk=editor.pk).delete()
    assert CaeStatusEvent.objects.get().actor is None


def test_change_members_refuses_cleanly_and_keeps_the_transaction_usable(published_hat, rig):
    other = RigVersion.objects.create(
        rig=Rig.objects.create(key="other2", display_name="O"), version=1, spec=humanoid_spec()
    )
    other.approve()
    for kwargs in ({"add": [other]}, {"remove": [rig]}, {"clear": True}):
        with pytest.raises(ContentFrozen):
            published_hat.change_members("rig_versions", **kwargs)
    assert list(published_hat.rig_versions.all()) == [rig]  # no TransactionManagementError


def test_change_members_edits_a_draft_and_rejects_unknown_sets(hat, rig):
    other = RigVersion.objects.create(
        rig=Rig.objects.create(key="other3", display_name="O"), version=1, spec=humanoid_spec()
    )
    other.approve()
    hat.change_members("rig_versions", add=[other])
    assert set(hat.rig_versions.all()) == {rig, other}
    hat.change_members("rig_versions", remove=[other])
    assert list(hat.rig_versions.all()) == [rig]
    with pytest.raises(ValueError, match="not a guarded set"):
        hat.change_members("outfits")


def test_an_outfit_refuses_part_changes_cleanly_when_frozen(hat, editor, publisher):
    outfit = Outfit.objects.create(key="oo", display_name="O")
    outfit.parts.add(hat)
    walk_to_published(hat, editor, publisher)
    walk_to_published(outfit, editor, publisher)
    with pytest.raises(ContentFrozen):
        outfit.change_members("parts", clear=True)
    assert list(outfit.parts.all()) == [hat]
