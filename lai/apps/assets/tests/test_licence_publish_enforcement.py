"""Owner decision D-H1 (2026-12-16): no asset version is published without complete, permitted,
archived licence evidence that a person the owner chose has confirmed, whatever its family and
whoever asks.

The rule is `licence_audit.publish_problem`, applied by `licences.publish_refusal` inside
`services.publish_version` and `services.republish_version` (the only two writes of
`PUBLISHED`). Every refusal is recorded on the version (`last_publish_refusal`). The confirmation
is a server record written only by `services.confirm_licence` (a holder of
`assets.confirm_licence`, which no ordinary group has), `services.confirm_licence_declared` (an
owner-approved pack registered in code) and `services.carry_licence_confirmation` (promotion).
Typed provenance (`licenceStatus`, "Licence confirmed by", `ownerConfirmation`) confirms nothing:
the self-attestation LAI-13 and LAI-09 found in review of PR #504. Files are generated here;
storage is in memory; no AWS. Uploads carry only the provenance each test names, and no version
is confirmed unless a test confirms it.
"""

import dataclasses
import hashlib
import inspect
import io
import re
from pathlib import Path

import pytest
from django.contrib.auth.models import Group, Permission
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import Client

from apps.assets import licence_audit, licences, model_packs, services, sound_packs
from apps.assets.licence_audit import EVIDENCE_FIELDS, ORIGINAL_EVIDENCE_FIELDS
from apps.assets.models import AssetVersion, ImmutableVersion, VersionStatus
from apps.assets.services import AssetActionRefused
from apps.assets.tests.helpers import (
    TEST_EVIDENCE_ARCHIVE,
    glb_bytes,
    licence_confirmer,
    make_definition,
    record_test_confirmation,
)
from apps.assets.tests.media_files import mp3_bytes, png_bytes, wav_bytes
from apps.users.models import ADMIN_ONLY_SUB_PREFIX, ParentAccount

from .pack_files import pack_glb

pytestmark = [pytest.mark.postgres, pytest.mark.django_db, pytest.mark.no_default_provenance]

#: Complete third-party evidence (synthetic values, a real archived licence file): permitted, every
#: OD-7 field. `licenceStatus` and `ownerConfirmation` are typed notes: they confirm nothing.
THIRD_PARTY = {
    "licenceId": "CC0-1.0",
    "licenceStatus": "confirmed",
    "sourceUrl": "https://example.org/lai-tests/item",
    "author": "A Creator",
    "obtainedOn": "2026-08-01",
    "licenceEvidenceArchive": TEST_EVIDENCE_ARCHIVE,
    "ownerConfirmation": "owner, 2026-08-02",
}
#: Complete evidence for a version made for the project.
ORIGINAL = {
    "licenceId": "original",
    "licenceStatus": "confirmed",
    "author": "Learning Adventure Island",
    "creationRecord": "Made in code for the project; no source file.",
    # The ownership or rights record (owner decision 2026-12-15): a real archived file in tests.
    "licenceEvidenceArchive": TEST_EVIDENCE_ARCHIVE,
}

FAMILIES = {
    "model": (dict(kind="character", category="npc"), glb_bytes, "m.glb"),
    "image": (dict(kind="texture", category="texture"), lambda: png_bytes(4, 4), "i.png"),
    "audio": (dict(kind="audio", category="sound"), wav_bytes, "a.wav"),
}
PUBLISHERS = "Asset publishers"
CONFIRMERS = "Asset licence confirmers"


def upload(asset_id="npc-orion", provenance=None, *, family="model", data=None):
    fields, make, name = FAMILIES[family]
    asset = make_definition(asset_id, **fields)
    extra = {"provenance": provenance} if provenance is not None else None
    return services.upload_version(
        asset, io.BytesIO(data or make()), original_filename=name, extra_metadata=extra
    )


def staff_user(username="pub", *, superuser=False, groups=()):
    account = ParentAccount.objects.create(
        cognito_sub=f"{ADMIN_ONLY_SUB_PREFIX}{username}",
        admin_username=username,
        is_staff=True,
        is_superuser=superuser,
    )
    account.groups.set(Group.objects.filter(name__in=groups))
    return ParentAccount.objects.get(pk=account.pk)


def admin_client(account) -> Client:
    client = Client()
    client.force_login(account, backend="apps.users.backends.AdminPasswordBackend")
    return client


def confirm(version, username="owner-confirmer"):
    return services.confirm_licence(version, licence_confirmer(username))


def refused_publish(version, user=None) -> AssetActionRefused:
    with pytest.raises(AssetActionRefused) as refused:
        services.publish_version(version, user=user)
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED  # refused, never rejected or published
    return refused.value


def refused_confirm(version, user=None) -> AssetActionRefused:
    with pytest.raises(AssetActionRefused) as refused:
        services.confirm_licence(version, user or licence_confirmer("refused-confirmer"))
    version.refresh_from_db()
    assert version.licence_confirmed_at is None and version.licence_confirmed_via == ""
    return refused.value


def without(record, key):
    return {k: v for k, v in record.items() if k != key}


def admin_action(client, action, version):
    return client.post(
        "/admin/assets/assetversion/",
        {"action": action, "_selected_action": [version.pk], "index": 0},
        follow=True,
    )


def messages_of(response) -> list[str]:
    return [str(m) for m in response.context["messages"]] if response.context else []


@pytest.fixture
def roles():
    call_command("ensure_asset_roles", verbosity=0)


# -- self-attestation is not a confirmation (LAI-13 F2 / LAI-09 F1) -------------------------------


@pytest.mark.parametrize("status", ["confirmed", "unconfirmed", "", "verified-by-nobody"])
def test_typed_provenance_alone_never_satisfies_the_gate(storage, status):
    refusal = refused_publish(upload(provenance={**THIRD_PARTY, "licenceStatus": status}))
    assert refusal.code == "licence_unconfirmed"
    assert refusal.details == {"reason": "not_confirmed", "missing": []}


@pytest.mark.parametrize("superuser", [False, True])
def test_lai09_original_with_confirmed_by_me_is_refused_as_unconfirmed(storage, roles, superuser):
    """LAI-09 case 1: an "Asset publishers" member (and a superuser) uploads `original` work
    typing "me" as who confirmed it, then publishes through the Admin action: refused."""
    from django.core.files.uploadedfile import SimpleUploadedFile

    account = staff_user("lai09", superuser=superuser, groups=(PUBLISHERS,))
    client = admin_client(account)
    asset = make_definition("npc-self-attested", kind="character", category="npc")
    client.post(
        "/admin/assets/assetversion/upload/",
        {
            "asset": asset.pk,
            "file": SimpleUploadedFile("m.glb", glb_bytes(), "model/gltf-binary"),
            "author": "me",
            "licence_id": "original",
            "licence_note": "confirmed by: me",
            "creation_record": "I made it",
            # Fields a forged form might add: the form has none of them, so they are ignored.
            "licence_confirmed_by": "me",
            "licence_confirmed_at": "2026-12-16T00:00:00Z",
            "licence_confirmed_via": "code_pack",
            "licence_confirmation": '{"confirmer": "me"}',
        },
        follow=True,
    )
    version = asset.versions.get()
    assert version.licence_confirmed_at is None and version.licence_confirmed_via == ""
    assert version.licence_confirmed_by is None and version.licence_confirmation == {}
    response = admin_action(client, "publish_versions", version)
    assert any("licence" in m and "confirm" in m for m in messages_of(response))
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED
    assert version.last_publish_refusal["code"] == "licence_unconfirmed"


def test_lai09_cc0_with_a_made_up_archive_is_refused_as_unconfirmed(storage, roles):
    """LAI-09 case 2: CC0 with every OD-7 field typed, the archive path invented."""
    from django.core.files.uploadedfile import SimpleUploadedFile

    client = admin_client(staff_user("lai09b", groups=(PUBLISHERS,)))
    asset = make_definition("npc-made-up", kind="character", category="npc")
    client.post(
        "/admin/assets/assetversion/upload/",
        {
            "asset": asset.pk,
            "file": SimpleUploadedFile("m.glb", glb_bytes(), "model/gltf-binary"),
            "source_url": "https://example.org/anything",
            "author": "Someone",
            "licence_id": "CC0-1.0",
            "licence_note": "checked by me",
            "obtained_on": "2026-01-01",
            "licence_evidence_archive": "docs/assets/licence-evidence/made-up/License.txt",
        },
        follow=True,
    )
    version = asset.versions.get()
    admin_action(client, "publish_versions", version)
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED
    assert version.last_publish_refusal["code"] == "licence_unconfirmed"
    # And the owner's confirmer cannot confirm it either: the archive does not exist.
    refusal = refused_confirm(version)
    assert refusal.code == "licence_evidence_required"
    assert refusal.details == {"reason": "archive_missing", "missing": ["licenceEvidenceArchive"]}


# -- who may confirm (the permission, checked on the server) -------------------------------------


def test_a_publisher_without_the_permission_cannot_confirm_through_the_service(storage, roles):
    publisher = staff_user("pub-svc", groups=(PUBLISHERS,))
    version = upload(provenance=THIRD_PARTY)
    refusal = refused_confirm(version, publisher)
    assert refusal.code == "permission_denied"
    assert refused_publish(version, publisher).code == "licence_unconfirmed"


@pytest.mark.parametrize("user", [None, "inactive", "editor"])
def test_no_permission_no_confirmation(storage, roles, user):
    if user == "inactive":
        user = licence_confirmer("gone")
        ParentAccount.objects.filter(pk=user.pk).update(is_active=False)
        user = ParentAccount.objects.get(pk=user.pk)
    elif user == "editor":
        user = staff_user("ed", groups=("Asset editors",))
    version = upload(provenance=THIRD_PARTY)
    with pytest.raises(AssetActionRefused) as refused:
        services.confirm_licence(version, user)
    assert refused.value.code == "permission_denied"


def test_a_publisher_cannot_see_or_run_the_admin_confirm_action(storage, roles):
    client = admin_client(staff_user("pub-adm", groups=(PUBLISHERS,)))
    version = upload(provenance=THIRD_PARTY)
    page = client.get("/admin/assets/assetversion/")
    assert "confirm_licences" not in page.content.decode()
    admin_action(client, "confirm_licences", version)
    version.refresh_from_db()
    assert version.licence_confirmed_at is None


def test_a_confirmer_confirms_and_a_publisher_then_publishes(storage, roles):
    """The two permissions are separate: the confirmer cannot publish, the publisher cannot
    confirm, and together they publish. The confirmer may be the uploader (not required to
    differ: the act is explicit, permissioned and recorded)."""
    confirmer = licence_confirmer("owner-c", groups=(CONFIRMERS,))
    publisher = staff_user("pub-c", groups=(PUBLISHERS,))
    version = upload(provenance=THIRD_PARTY)

    confirmer_client = admin_client(confirmer)
    page = confirmer_client.get("/admin/assets/assetversion/")
    assert page.status_code == 403  # the confirmer alone cannot even view versions
    confirmed = services.confirm_licence(version, confirmer)  # the service is the gate
    assert confirmed.licence_confirmed_via == "admin_action"
    assert confirmed.licence_confirmed_by_id == confirmer.pk
    assert confirmed.licence_confirmation["confirmer"] == str(confirmer.pk)
    assert confirmed.licence_confirmed_at is not None
    assert (
        confirmed.licence_confirmation["evidenceSha256"]
        == hashlib.sha256(
            (Path(__file__).resolve().parents[4] / TEST_EVIDENCE_ARCHIVE).read_bytes()
        ).hexdigest()
    )
    assert not confirmer.has_perm("assets.publish_assetversion")
    assert admin_action(confirmer_client, "publish_versions", version).status_code == 403
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED

    response = admin_action(admin_client(publisher), "publish_versions", version)
    assert any("Published 1" in m for m in messages_of(response)), messages_of(response)
    version.refresh_from_db()
    assert version.status == VersionStatus.PUBLISHED and version.published_by_id == publisher.pk


def test_the_admin_confirm_action_records_the_confirmation_for_a_confirmer_with_view(
    storage, roles
):
    confirmer = licence_confirmer("owner-v", groups=("Asset editors",))
    version = upload(provenance=ORIGINAL)
    response = admin_action(admin_client(confirmer), "confirm_licences", version)
    assert any("Licence confirmed for 1" in m for m in messages_of(response)), messages_of(response)
    version.refresh_from_db()
    assert version.licence_confirmed_via == "admin_action"
    assert version.licence_confirmed_by_id == confirmer.pk
    assert version.licence_confirmation["evidenceSha256"]  # original: its ownership record
    from django.contrib.admin.models import LogEntry

    assert LogEntry.objects.filter(object_id=str(version.pk), user=confirmer).exists()


def test_a_superuser_must_still_confirm_explicitly(storage):
    root = staff_user("root", superuser=True)
    version = upload(provenance=THIRD_PARTY)
    assert refused_publish(version, root).code == "licence_unconfirmed"
    services.confirm_licence(version, root)
    version.refresh_from_db()
    assert version.licence_confirmed_by_id == root.pk
    assert services.publish_version(version, user=root).status == VersionStatus.PUBLISHED


def test_the_confirmation_is_server_set_and_the_upload_form_cannot_set_it():
    from apps.assets.admin import UploadForm

    names = set(UploadForm.base_fields)
    assert not {n for n in names if re.search(r"bypass|override|force|skip|confirm", n)}
    assert "licence_confirmed_by" not in names  # the old self-attestation field is gone
    readonly = {
        f.name for f in AssetVersion._meta.get_fields() if f.name.startswith("licence_confirm")
    }
    assert readonly == {
        "licence_confirmed_by",
        "licence_confirmed_at",
        "licence_confirmed_via",
        "licence_confirmation",
    }
    assert all(not AssetVersion._meta.get_field(n).editable for n in readonly)


def test_no_admin_path_records_a_code_pack_confirmation():
    source = (Path(__file__).resolve().parents[1] / "admin.py").read_text()
    assert "confirm_licence_declared" not in source and "CODE_PACK" not in source
    assert "code_pack" not in source and "_confirm_model_pack_import" not in source
    assert list(inspect.signature(services.confirm_licence_declared).parameters) == ["version"]
    # LAI-09 H1: the model-pack path is reached only from `model_packs.import_pack`.
    apps_dir = Path(__file__).resolve().parents[3] / "apps"
    callers = {
        str(path.relative_to(apps_dir))
        for path in apps_dir.rglob("*.py")
        if "/tests/" not in str(path) and "_confirm_model_pack_import(" in path.read_text()
    }
    assert callers == {"assets/services.py", "assets/model_packs.py"}  # its definition, one call


# -- what confirming needs -----------------------------------------------------------------------


@pytest.mark.parametrize("key", EVIDENCE_FIELDS)
def test_confirming_refuses_a_missing_od7_field_and_names_it(storage, key):
    refusal = refused_confirm(upload(provenance=without(THIRD_PARTY, key)))
    if key == "licenceId":  # no licence id is a licence failure before it is an evidence one
        assert refusal.code == "licence_required" and refusal.details["reason"] == "no_licence_id"
    else:
        assert refusal.code == "licence_evidence_required"
        assert refusal.details == {"reason": "no_archived_evidence", "missing": [key]}
        assert key in refusal.message


@pytest.mark.parametrize("key", ORIGINAL_EVIDENCE_FIELDS)
def test_confirming_original_work_needs_its_author_and_how_it_was_made(storage, key):
    refusal = refused_confirm(upload(provenance=without(ORIGINAL, key)))
    assert refusal.code == "licence_evidence_required" and refusal.details["missing"] == [key]


@pytest.mark.parametrize("obtained", ["2999-01-01", "01/08/2026", "last summer"])
def test_confirming_refuses_a_future_or_malformed_obtained_on(storage, obtained):
    refusal = refused_confirm(upload(provenance={**THIRD_PARTY, "obtainedOn": obtained}))
    assert refusal.code == "licence_evidence_required"
    assert refusal.details["missing"] == ["obtainedOn"]


def test_confirming_refuses_a_quarantined_asset(storage):
    asset_id = next(iter(licences.QUARANTINED))
    refusal = refused_confirm(upload(asset_id, THIRD_PARTY))
    assert refusal.code == "provenance_required"


@pytest.mark.parametrize(
    "archive",
    [
        "tests/licence-evidence/synthetic.txt",  # not under the archive
        "docs/assets/licence-evidence/../../../lai/manage.py",  # escapes it
        "/etc/hostname",
        "docs/assets/licence-evidence/README.md",
        "s3://bucket/evidence.txt",  # no object-store evidence yet
    ],
)
def test_confirming_refuses_an_archive_that_is_not_an_archived_file(storage, archive):
    refusal = refused_confirm(upload(provenance={**THIRD_PARTY, "licenceEvidenceArchive": archive}))
    assert refusal.code == "licence_evidence_required"
    assert refusal.details["reason"] == "archive_not_in_repository"


def test_confirming_refuses_a_missing_archive_file(storage):
    missing = "docs/assets/licence-evidence/kenney-castle-kit/Missing.txt"
    refusal = refused_confirm(upload(provenance={**THIRD_PARTY, "licenceEvidenceArchive": missing}))
    assert refusal.details == {"reason": "archive_missing", "missing": ["licenceEvidenceArchive"]}


@pytest.fixture
def evidence_dir(settings, tmp_path):
    """A throwaway archive: `listed.txt` is in the README hash table with the wrong SHA-256,
    `unlisted.txt` is not listed."""
    (tmp_path / "pack").mkdir()
    (tmp_path / "pack" / "listed.txt").write_text("licence text\n")
    (tmp_path / "pack" / "unlisted.txt").write_text("other licence text\n")
    (tmp_path / "README.md").write_text(
        "# Evidence\n\n### Hashes\n\n| File | SHA-256 |\n|---|---|\n"
        f"| `pack/listed.txt` | `{'0' * 64}` |\n"
    )
    settings.LAI_LICENCE_EVIDENCE_DIR = tmp_path
    return tmp_path


def test_a_mismatched_archive_checksum_is_refused_at_confirm_and_at_publish(storage, evidence_dir):
    record = {
        **THIRD_PARTY,
        "licenceEvidenceArchive": "docs/assets/licence-evidence/pack/listed.txt",
    }
    version = upload(provenance=record)
    assert refused_confirm(version).details["reason"] == "archive_mismatch"
    record_test_confirmation(version)  # as if confirmed before the archive went wrong
    refusal = refused_publish(version)
    assert refusal.code == "licence_evidence_required"
    assert version.last_publish_refusal["reason"] == "archive_mismatch"


def test_a_missing_archive_is_refused_at_publish_and_recorded(storage, evidence_dir):
    record = {
        **THIRD_PARTY,
        "licenceEvidenceArchive": "docs/assets/licence-evidence/pack/unlisted.txt",
    }
    version = confirm(upload(provenance=record))
    (evidence_dir / "pack" / "unlisted.txt").unlink()
    refusal = refused_publish(version)
    assert refusal.code == "licence_evidence_required"
    assert version.last_publish_refusal["reason"] == "archive_missing"
    assert version.last_publish_refusal["missing"] == ["licenceEvidenceArchive"]


def test_an_archive_changed_after_confirmation_is_refused(storage, evidence_dir):
    record = {
        **THIRD_PARTY,
        "licenceEvidenceArchive": "docs/assets/licence-evidence/pack/unlisted.txt",
    }
    version = confirm(upload(provenance=record))
    (evidence_dir / "pack" / "unlisted.txt").write_text("a different licence\n")
    assert refused_publish(version).details["reason"] == "archive_changed"


def test_provenance_edited_after_confirmation_makes_it_stale(storage):
    version = confirm(upload(provenance=THIRD_PARTY))
    AssetVersion.objects.filter(pk=version.pk).update(
        metadata={**version.metadata, "provenance": {**THIRD_PARTY, "author": "Someone else"}}
    )
    refusal = refused_publish(version)
    assert (
        refusal.code == "licence_unconfirmed" and refusal.details["reason"] == "confirmation_stale"
    )


# -- the confirmation record: closed vocabulary and immutability ---------------------------------


def test_an_unknown_confirmation_source_is_refused_by_the_gate_and_the_database(storage):
    version = confirm(upload(provenance=THIRD_PARTY))
    version.licence_confirmed_via = "manual"  # in memory: the gate reads only known values
    problem = licence_audit.publish_problem(version.asset.asset_id, version)
    assert problem is not None and problem[0] == "unknown_confirmation_source"
    with pytest.raises(IntegrityError), transaction.atomic():
        AssetVersion.objects.filter(pk=version.pk).update(licence_confirmed_via="manual")


def test_an_admin_confirmation_without_a_confirmer_is_refused(storage):
    version = confirm(upload(provenance=THIRD_PARTY))
    AssetVersion.objects.filter(pk=version.pk).update(
        licence_confirmation={**version.licence_confirmation, "confirmer": ""}
    )
    assert refused_publish(version).details["reason"] == "no_confirmer"


def test_a_code_pack_confirmation_naming_an_unapproved_pack_is_refused(storage):
    version = confirm(upload(provenance=THIRD_PARTY))
    AssetVersion.objects.filter(pk=version.pk).update(
        licence_confirmed_via="code_pack",
        licence_confirmation={**version.licence_confirmation, "pack": "quaternius-palm-trees"},
    )
    assert refused_publish(version).details["reason"] == "pack_not_approved"


@pytest.mark.parametrize("status", [VersionStatus.PUBLISHED, VersionStatus.RETIRED])
def test_a_published_or_retired_version_cannot_be_confirmed(storage, status):
    from django.utils.timezone import now

    version = upload(provenance=THIRD_PARTY)
    stamp = now()
    AssetVersion.objects.filter(pk=version.pk).update(
        status=status, published_at=stamp, retired_at=stamp if status == "RETIRED" else None
    )
    refusal = refused_confirm(version)
    assert refusal.code == "not_confirmable"
    # And the model's own immutability check refuses a direct write as well.
    version = AssetVersion.objects.get(pk=version.pk)
    version.licence_confirmed_via = "admin_action"
    version.licence_confirmed_at = stamp
    with pytest.raises(ImmutableVersion):
        version.save(update_fields=["licence_confirmed_via", "licence_confirmed_at"])


def test_writing_a_confirmation_on_a_validated_version_goes_through_the_model(storage, monkeypatch):
    calls = []
    original_save = AssetVersion.save

    def spy(self, *args, **kwargs):
        calls.append(kwargs.get("update_fields"))
        return original_save(self, *args, **kwargs)

    monkeypatch.setattr(AssetVersion, "save", spy)
    confirm(upload(provenance=THIRD_PARTY))
    assert any(fields and "licence_confirmation" in fields for fields in calls)


def test_the_confirmation_survives_the_confirmers_deletion(storage):
    confirmer = licence_confirmer("leaver")
    confirmer_id = str(confirmer.pk)
    version = services.confirm_licence(upload(provenance=THIRD_PARTY), confirmer)
    confirmer.delete()
    version.refresh_from_db()
    assert version.licence_confirmed_by is None
    assert version.licence_confirmation["confirmer"] == confirmer_id
    assert services.publish_version(version).status == VersionStatus.PUBLISHED


# -- the group: created empty, never granted by default ------------------------------------------


def test_the_confirmers_group_is_created_empty_and_holds_only_the_permission(storage):
    call_command("ensure_asset_roles", verbosity=0)
    group = Group.objects.get(name=CONFIRMERS)
    assert [p.codename for p in group.permissions.all()] == ["confirm_licence"]
    assert not group.user_set.exists()
    perm = Permission.objects.get(codename="confirm_licence")
    assert list(perm.group_set.values_list("name", flat=True)) == [CONFIRMERS]
    assert not ParentAccount.objects.filter(user_permissions=perm).exists()
    assert not ParentAccount.objects.filter(groups__permissions=perm).exists()
    # Re-running never touches members the owner added by hand.
    owner = staff_user("owner-added", groups=(CONFIRMERS,))
    call_command("ensure_asset_roles", verbosity=0)
    assert list(group.user_set.all()) == [owner]


# -- the refusal is recorded ---------------------------------------------------------------------


def test_the_refusal_reason_is_recorded_on_the_version(storage):
    user = staff_user()
    version = upload(provenance=without(THIRD_PARTY, "licenceEvidenceArchive"))
    record_test_confirmation(version)  # a confirmation whose evidence the gate re-checks
    refused_publish(version, user=user)
    record = AssetVersion.objects.get(pk=version.pk).last_publish_refusal
    assert record["code"] == "licence_evidence_required"
    assert record["reason"] == "no_archived_evidence"
    assert record["missing"] == ["licenceEvidenceArchive"]
    assert record["refusedBy"] == str(user.pk) and record["refusedAt"]
    assert "licenceEvidenceArchive" in record["message"]
    # Ids, codes and key names only: no provenance values (nothing a person typed) are copied.
    assert "A Creator" not in str(record) and "example.org" not in str(record)


def test_an_unconfirmed_refusal_names_the_missing_evidence_too(storage):
    version = upload(provenance=without(THIRD_PARTY, "obtainedOn"))
    refusal = refused_publish(version)
    assert refusal.details == {"reason": "not_confirmed", "missing": ["obtainedOn"]}
    assert "obtainedOn" in refusal.message


def test_each_refusal_replaces_the_last_and_a_publish_keeps_the_history(storage):
    version = upload(provenance={**THIRD_PARTY, "licenceId": "CC-BY-4.0"})
    refused_publish(version)
    assert version.last_publish_refusal["reason"] == "attribution"
    other = confirm(upload("npc-two", THIRD_PARTY))
    assert services.publish_version(other).last_publish_refusal == {}


def test_a_refused_rollback_is_recorded_too(storage):
    """A retired version published before D-H1 without evidence cannot be republished."""
    from django.utils.timezone import now

    version = upload(provenance=None)
    stamp = now()
    AssetVersion.objects.filter(pk=version.pk).update(
        status=VersionStatus.RETIRED, published_at=stamp, retired_at=stamp
    )
    with pytest.raises(AssetActionRefused) as refused:
        services.rollback_to_version(version)
    assert refused.value.code == "licence_required"
    version.refresh_from_db()
    assert version.status == VersionStatus.RETIRED
    assert version.last_publish_refusal["code"] == "licence_required"


def test_a_retired_version_with_evidence_but_no_confirmation_cannot_be_rolled_back(storage):
    """Republication is gated like publication, and a retired version's record is frozen, so
    one published before the confirmation record existed is replaced by a new version."""
    from django.utils.timezone import now

    version = upload(provenance=THIRD_PARTY)
    stamp = now()
    AssetVersion.objects.filter(pk=version.pk).update(
        status=VersionStatus.RETIRED, published_at=stamp, retired_at=stamp
    )
    with pytest.raises(AssetActionRefused) as refused:
        services.rollback_to_version(version)
    assert refused.value.code == "licence_unconfirmed"


def test_a_confirmed_version_can_be_retired_and_rolled_back(storage):
    first = services.publish_version(confirm(upload(provenance=THIRD_PARTY)))
    second = services.upload_version(
        first.asset,
        io.BytesIO(glb_bytes(half_size=(0.6, 1.0, 0.25))),
        original_filename="m2.glb",
        extra_metadata={"provenance": THIRD_PARTY},
    )
    second = services.publish_version(confirm(second, "owner-2"))
    services.retire_version(first, replacement=second)
    asset = services.rollback_to_version(first)
    assert asset.default_version_id == first.pk


def test_the_admin_publishing_notice_names_the_refusal(storage):
    from apps.assets.admin import _publishing_notice

    version = upload(provenance=without(THIRD_PARTY, "sourceUrl"))
    assert "licence_unconfirmed" in _publishing_notice(version)


# -- what stays allowed --------------------------------------------------------------------------


def test_upload_and_validation_are_never_refused_for_a_licence(storage):
    version = upload(provenance=None)
    assert version.status == VersionStatus.VALIDATED
    assert version.last_publish_refusal == {}


def test_a_quarantined_asset_still_uploads_and_validates(storage):
    asset_id = next(iter(licences.QUARANTINED))
    assert upload(asset_id, None).status == VersionStatus.VALIDATED


def test_a_quarantined_asset_is_refused_whatever_its_evidence(storage):
    asset_id = next(iter(licences.QUARANTINED))
    version = upload(asset_id, THIRD_PARTY)
    record_test_confirmation(version)
    refusal = refused_publish(version)
    assert refusal.code == "provenance_required" and refusal.details["reason"] == "quarantined"


@pytest.mark.parametrize(
    ("licence", "reason"),
    [("CC-BY-4.0", "attribution"), ("CC-BY-SA-4.0", "attribution"), ("MIT", "not_permitted")],
)
def test_a_licence_that_is_not_permitted_is_refused_even_if_confirmed(storage, licence, reason):
    version = upload(provenance={**THIRD_PARTY, "licenceId": licence})
    record_test_confirmation(version)
    refusal = refused_publish(version)
    assert refusal.code == "licence_required" and refusal.details["reason"] == reason


@pytest.mark.parametrize("provenance", [None, {}])
def test_no_provenance_is_refused(storage, provenance):
    refusal = refused_publish(upload(provenance=provenance))
    assert refusal.code == "licence_required" and refusal.details["reason"] == "no_provenance"


def test_a_draft_is_refused_as_before_and_nothing_is_recorded(storage):
    from apps.assets.tests.helpers import make_version

    draft = make_version(make_definition("npc-draft"), status=VersionStatus.DRAFT, metadata={})
    with pytest.raises(AssetActionRefused) as refused:
        services.publish_version(draft)
    assert refused.value.code == "not_validated"
    draft.refresh_from_db()
    assert draft.status == VersionStatus.DRAFT and draft.last_publish_refusal == {}


def test_a_version_published_before_d_h1_stays_published_and_can_be_retired(storage):
    from apps.assets.tests.helpers import published_before_d_h1

    legacy = published_before_d_h1(upload(provenance=None))
    assert legacy.status == VersionStatus.PUBLISHED  # D-H1 never unpublishes anything
    assert legacy.licence_confirmed_at is None  # and nothing is written to it
    replacement = services.upload_version(
        legacy.asset,
        io.BytesIO(glb_bytes(half_size=(0.6, 1.0, 0.25))),
        original_filename="m2.glb",
        extra_metadata={"provenance": THIRD_PARTY},
    )
    replacement = services.publish_version(confirm(replacement))
    retired = services.retire_version(legacy, replacement=replacement)
    assert retired.status == VersionStatus.RETIRED


# -- complete, confirmed evidence publishes ------------------------------------------------------


@pytest.mark.parametrize("family", sorted(FAMILIES))
@pytest.mark.parametrize("licence", ["CC0-1.0", "proprietary", "OFL-1.1"])
def test_complete_third_party_evidence_publishes_in_every_family(storage, family, licence):
    version = upload(f"x-{family}", {**THIRD_PARTY, "licenceId": licence}, family=family)
    assert services.publish_version(confirm(version)).status == VersionStatus.PUBLISHED


def test_original_without_an_ownership_archive_is_refused_at_confirm(storage):
    """Owner decision 2026-12-15 (LAI-13's review of #504): choosing `original` alone never
    satisfies the evidence rule; an Admin-path `original` version needs its ownership or rights
    record archived like any other."""
    refusal = refused_confirm(upload(provenance=without(ORIGINAL, "licenceEvidenceArchive")))
    assert refusal.code == "licence_evidence_required"
    assert refusal.details["missing"] == ["licenceEvidenceArchive"]


def test_original_without_an_ownership_archive_is_refused_at_publish_even_if_confirmed(storage):
    version = upload(provenance=without(ORIGINAL, "licenceEvidenceArchive"))
    record_test_confirmation(version)  # stands for a confirmation recorded before the rule
    refusal = refused_publish(version)
    assert refusal.code == "licence_evidence_required"
    assert refusal.details["missing"] == ["licenceEvidenceArchive"]


def test_original_with_an_archive_that_does_not_resolve_is_refused(storage):
    record = {**ORIGINAL, "licenceEvidenceArchive": "docs/assets/licence-evidence/no-such.txt"}
    refusal = refused_confirm(upload(provenance=record))
    assert refusal.code == "licence_evidence_required"
    assert refusal.details["missing"] == ["licenceEvidenceArchive"]


@pytest.mark.parametrize("family", sorted(FAMILIES))
def test_complete_original_evidence_publishes_in_every_family(storage, family):
    version = upload(f"o-{family}", ORIGINAL, family=family)
    assert services.publish_version(confirm(version)).status == VersionStatus.PUBLISHED


# -- no bypass -----------------------------------------------------------------------------------


def test_a_superuser_calling_the_service_is_refused(storage):
    root = staff_user("root", superuser=True)
    refusal = refused_publish(upload(provenance={**THIRD_PARTY, "licenceId": "CC-BY-4.0"}), root)
    assert refusal.code == "licence_required"
    assert AssetVersion.objects.get().last_publish_refusal["refusedBy"] == str(root.pk)


@pytest.mark.parametrize("superuser", [False, True])
def test_the_admin_publish_action_is_refused_for_a_publisher_and_a_superuser(
    storage, roles, superuser
):
    account = staff_user("admin", superuser=superuser, groups=(PUBLISHERS,))
    version = upload(provenance=without(THIRD_PARTY, "obtainedOn"))
    response = admin_action(admin_client(account), "publish_versions", version)
    shown = messages_of(response)
    assert any("obtainedOn" in m for m in shown), shown
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED
    assert version.last_publish_refusal["refusedBy"] == str(account.pk)


@pytest.fixture
def local_dev(settings):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    return settings


#: The downloaded source of the test pack, and its digest (what a pack pins in code).
LOG_GLB = pack_glb({"Log": (0.5, 3.0, 0.5)})
LOG_SOURCE_SHA256 = hashlib.sha256(LOG_GLB).hexdigest()

#: A model pack whose definition is not confirmed and which lacks the OD-7 date and archive.
UNEVIDENCED_PACK = model_packs.ModelPack(
    pack_id="test-unevidenced",
    group="logs",
    title="Unevidenced",
    author="Test Author",
    licence="CC0 1.0 Universal",
    licence_url="https://creativecommons.org/publicdomain/zero/1.0/",
    licence_evidence="Made for the tests.",
    licence_confirmed=False,
    licence_id="CC0-1.0",
    kind="prop",
    category="prop",
    tags=("test",),
    models=(
        model_packs.PackModel(
            "test-unevidenced-log",
            "Log",
            "Log",
            "A log.",
            source_url="https://example.invalid/log",
            known_source_sha256=LOG_SOURCE_SHA256,
            fit=("x", 2.0),
        ),
    ),
)
#: The same pack with complete evidence and an owner approval, as a reviewed code change would
#: declare it.
APPROVED_PACK = dataclasses.replace(
    UNEVIDENCED_PACK,
    licence_confirmed=True,
    owner_confirmation="Owner approval for the tests (synthetic)",
    obtained_on="2026-01-01",
    licence_evidence_archive=TEST_EVIDENCE_ARCHIVE,
)


@pytest.fixture
def pack_source(tmp_path) -> Path:
    (tmp_path / "log.glb").write_bytes(LOG_GLB)
    return tmp_path


@pytest.mark.parametrize(
    "command", ["import_treasure_rush_environment", "import_treasure_rush_palm_trees"]
)
def test_the_licence_confirmed_flag_is_gone(command):
    """LAI-11: the `--licence-confirmed` note was inert under D-H1, so it was removed: no flag or
    free text on the command line touches a licence."""
    from django.core.management import get_commands, load_command_class

    parser = load_command_class(get_commands()[command], command).create_parser(
        "manage.py", command
    )
    options = {o for action in parser._actions for o in action.option_strings}
    assert not {o for o in options if "licence" in o or "confirm" in o}
    with pytest.raises(TypeError, match="Unknown option"):
        call_command(command, source="unused", licence_confirmed=True)
    assert "licence_confirmed" not in inspect.signature(model_packs.import_pack).parameters
    assert "licence_confirmation" not in inspect.signature(model_packs.import_pack).parameters


def test_a_pack_object_not_registered_in_code_is_not_confirmed(storage, local_dev, pack_source):
    """A caller-built pack claiming `licence_confirmed=True` is not the code declaration."""
    report = model_packs.import_pack(APPROVED_PACK, pack_source, publish=True)
    assert report.published == []
    assert [u["reason"] for u in report.unpublished] == ["licence_unconfirmed"]
    (version,) = AssetVersion.objects.filter(asset__asset_id="test-unevidenced-log")
    assert version.licence_confirmed_at is None


def test_an_owner_approved_pack_registered_in_code_confirms_and_publishes(
    storage, local_dev, pack_source, monkeypatch
):
    monkeypatch.setitem(model_packs.PACKS, APPROVED_PACK.pack_id, APPROVED_PACK)
    report = model_packs.import_pack(APPROVED_PACK, pack_source, publish=True)
    assert [p["asset"] for p in report.published] == ["test-unevidenced-log"]
    (version,) = AssetVersion.objects.filter(asset__asset_id="test-unevidenced-log")
    assert version.licence_confirmed_via == "code_pack"
    assert version.licence_confirmation["pack"] == APPROVED_PACK.pack_id
    assert version.licence_confirmed_by is None and version.licence_confirmed_at is not None
    # LAI-09 H1: bound to the bytes this import prepared and to the source digest pinned in code.
    assert version.licence_confirmation["sha256"] == version.sha256
    assert version.licence_confirmation["sourceSha256"] == LOG_SOURCE_SHA256


def test_a_registered_pack_from_a_source_other_than_the_pinned_one_is_not_confirmed(
    storage, local_dev, tmp_path, monkeypatch
):
    """LAI-09 H1: the pack's approval covers the owner-downloaded source the code pins, not any
    file that holds a node of the same name."""
    monkeypatch.setitem(model_packs.PACKS, APPROVED_PACK.pack_id, APPROVED_PACK)
    (tmp_path / "log.glb").write_bytes(pack_glb({"Log": (0.6, 2.5, 0.6)}))
    report = model_packs.import_pack(APPROVED_PACK, tmp_path, publish=True)
    assert report.published == []
    assert [u["reason"] for u in report.unpublished] == ["licence_unconfirmed"]
    (version,) = AssetVersion.objects.filter(asset__asset_id="test-unevidenced-log")
    assert version.licence_confirmed_at is None
    with pytest.raises(AssetActionRefused) as refused:
        services.confirm_licence_declared(version)
    assert refused.value.details["reason"] == "pack_bytes_mismatch"


def test_a_registered_pack_without_an_owner_confirmation_is_not_confirmed(
    storage, local_dev, pack_source, monkeypatch
):
    unapproved = dataclasses.replace(APPROVED_PACK, owner_confirmation="")
    monkeypatch.setitem(model_packs.PACKS, unapproved.pack_id, unapproved)
    report = model_packs.import_pack(unapproved, pack_source, publish=True)
    assert report.published == []
    (version,) = AssetVersion.objects.filter(asset__asset_id="test-unevidenced-log")
    assert version.licence_confirmed_at is None


def test_the_declared_packs_without_an_in_code_owner_confirmation_are_known():
    """Reported in the status file: their versions wait for the owner's Admin confirmation."""
    lacking = sorted(
        pack.pack_id
        for pack in model_packs.PACKS.values()
        for model in pack.models[:1]
        if licence_audit.declared_approval(pack.pack_id, model.asset_id) is None
    )
    lacking += sorted(
        pack.pack_id
        for pack in sound_packs.SOUND_PACKS.values()
        if licence_audit.declared_approval(pack.pack_id, pack.files[0].asset_id) is None
    )
    assert lacking == ["dudecon-light-princess-feather", "kenney-survival-campfire"]


def test_a_sound_pack_not_registered_in_code_is_not_published(storage, local_dev, tmp_path):
    data = mp3_bytes(10)
    (tmp_path / "test-chime.mp3").write_bytes(data)
    pack = dataclasses.replace(
        sound_packs.TR2_CREEK_SOUNDS,
        pack_id="test-unevidenced-sounds",
        obtained_on="",
        licence_evidence_archive="",
        files=(
            sound_packs.SoundFile(
                asset_id="test-chime",
                cue_id="sfx.test.chime",
                display_name="test-chime",
                source_url="https://freesound.org/people/test/sounds/1/",
                author="test",
                source_sha256="0" * 64,
                prepared_sha256=hashlib.sha256(data).hexdigest(),
                modifications="none",
            ),
        ),
    )
    report = sound_packs.import_sound_pack(pack, tmp_path, publish=True)
    assert report.published == []
    assert [u["reason"] for u in report.unresolved] == ["licence_unconfirmed"]
    (version,) = AssetVersion.objects.filter(asset__asset_id="test-chime")
    assert version.status == VersionStatus.VALIDATED
    assert version.last_publish_refusal["code"] == "licence_unconfirmed"
    assert set(version.last_publish_refusal["missing"]) == {"obtainedOn", "licenceEvidenceArchive"}


def test_the_environment_fixture_still_publishes_its_original_images(storage, local_dev):
    from apps.assets import environment_fixture

    report = environment_fixture.seed()
    published = {i["asset"] for i in report.images if i["status"] == VersionStatus.PUBLISHED}
    assert environment_fixture.CHECKER in published
    version = AssetVersion.objects.get(asset__asset_id=environment_fixture.CHECKER)
    assert version.licence_confirmed_via == "code_pack"
    assert version.licence_confirmation["pack"] == environment_fixture.PACK_ID
    assert version.sha256 == hashlib.sha256(environment_fixture.checker_png()).hexdigest()


def test_an_approved_sound_pack_confirms_and_publishes_its_declared_bytes(
    storage, local_dev, tmp_path, monkeypatch
):
    data = mp3_bytes(10)
    (tmp_path / "test-chime.mp3").write_bytes(data)
    pack = dataclasses.replace(
        sound_packs.TR2_CREEK_SOUNDS,
        pack_id="test-approved-sounds",
        obtained_on="2026-08-01",
        licence_evidence_archive=TEST_EVIDENCE_ARCHIVE,
        files=(
            sound_packs.SoundFile(
                asset_id="test-chime",
                cue_id="sfx.test.chime",
                display_name="test-chime",
                source_url="https://freesound.org/people/test/sounds/1/",
                author="test",
                source_sha256="0" * 64,
                prepared_sha256=hashlib.sha256(data).hexdigest(),
                modifications="none",
            ),
        ),
    )
    monkeypatch.setitem(sound_packs.SOUND_PACKS, pack.pack_id, pack)
    report = sound_packs.import_sound_pack(pack, tmp_path, publish=True)
    assert [p["asset"] for p in report.published] == ["test-chime"]
    (version,) = AssetVersion.objects.filter(asset__asset_id="test-chime")
    assert version.licence_confirmed_via == "code_pack"
    assert version.licence_confirmation["pack"] == pack.pack_id


# -- LAI-09 H1: a code-pack confirmation is bound to the declared bytes --------------------------
#
# The approval text a pack records is public in code, so a staff upload can type it into the
# provenance next to any file. These reproduce LAI-09's probe: such an upload is never confirmed
# through the pack path, and is refused at publish.


def _fixture_probe():
    from apps.assets import environment_fixture

    asset_id = environment_fixture.CHECKER
    return asset_id, dict(environment_fixture.PROVENANCE), "image", png_bytes(4, 4)


def _sound_probe():
    pack = sound_packs.TR2_CREEK_SOUNDS
    sound = pack.files[0]
    return sound.asset_id, pack.provenance(sound), "audio", wav_bytes()


def _model_probe():
    pack = model_packs.QUATERNIUS_PALM_TREES
    model = pack.models[0]
    # Everything an uploader can type: the approval and even the pinned source digest.
    record = pack.provenance(model, model.known_source_sha256, confirmed=True)
    return model.asset_id, record, "model", glb_bytes()


PROBES = {
    "environment_fixture": _fixture_probe,
    "sound_pack": _sound_probe,
    "model_pack": _model_probe,
}


def _probe_upload(family_name):
    asset_id, record, family, data = PROBES[family_name]()
    assert licence_audit.declared_pack_for(asset_id, record) is not None  # the typed approval
    return upload(asset_id, record, family=family, data=data)


@pytest.mark.parametrize("probe", sorted(PROBES))
def test_lai09_h1_arbitrary_bytes_with_a_typed_pack_approval_are_not_confirmed(storage, probe):
    version = _probe_upload(probe)
    with pytest.raises(AssetActionRefused) as refused:
        services.confirm_licence_declared(version)
    assert refused.value.code == "licence_unconfirmed"
    assert refused.value.details["reason"] == "pack_bytes_mismatch"
    version.refresh_from_db()
    assert version.licence_confirmed_at is None and version.licence_confirmed_via == ""
    assert model_packs.confirm_declared(version).licence_confirmed_at is None  # importer wrapper
    assert refused_publish(version).code == "licence_unconfirmed"


def _code_pack_confirmation(version, **record):
    """Rewrite a confirmation as a code-pack one (as a forged or stale row would be). Written
    straight to the row: the Admin path would refuse a fixture record with no ownership archive."""
    record_test_confirmation(version)
    version = AssetVersion.objects.get(pk=version.pk)
    AssetVersion.objects.filter(pk=version.pk).update(
        licence_confirmed_via="code_pack",
        licence_confirmation={**version.licence_confirmation, **record},
    )
    return AssetVersion.objects.get(pk=version.pk)


@pytest.mark.parametrize("probe", ["environment_fixture", "sound_pack"])
def test_a_code_pack_confirmation_on_bytes_other_than_the_pinned_ones_is_refused_at_publish(
    storage, probe
):
    asset_id, record, _family, _data = PROBES[probe]()
    version = _code_pack_confirmation(
        _probe_upload(probe), pack=licence_audit.declared_pack_for(asset_id, record)
    )
    refusal = refused_publish(version)
    assert refusal.code == "licence_unconfirmed"
    assert refusal.details["reason"] == "pack_bytes_mismatch"


@pytest.mark.parametrize(
    ("recorded", "verdict"),
    [
        ({"sha256": "0" * 64, "sourceSha256": "known"}, "pack_bytes_mismatch"),
        ({"sha256": "version", "sourceSha256": "1" * 64}, "pack_bytes_mismatch"),
        ({"sha256": "version"}, "pack_bytes_mismatch"),
        ({}, "pack_bytes_mismatch"),
        ({"sha256": "version", "sourceSha256": "known"}, None),
    ],
)
def test_a_model_pack_confirmation_must_record_this_files_digest_and_the_pinned_source(
    storage, recorded, verdict
):
    pack = model_packs.QUATERNIUS_PALM_TREES
    version = _probe_upload("model_pack")
    values = {"version": version.sha256, "known": pack.models[0].known_source_sha256}
    record = {key: values.get(value, value) for key, value in recorded.items()}
    version = _code_pack_confirmation(version, pack=pack.pack_id, **record)
    assert licence_audit.confirmation_problem(version.asset.asset_id, version) == verdict


# -- one choke point -----------------------------------------------------------------------------

#: Writes of the PUBLISHED status (LAI-13 nit 3, widened): an attribute write, a queryset
#: `update(...)` spanning lines, `.create(... status=...PUBLISHED`, a "PUBLISHED" string literal
#: assigned as a status, `setattr(x, "status", ...)` and `bulk_update`. A filter that only reads
#: the status (`filter(status=...)`, `status__in`) is not a write.
PUBLISHED_WRITE = re.compile(
    r"\.status\s*=\s*(?:VersionStatus\.PUBLISHED\b|['\"]PUBLISHED['\"])"
    # Arguments may hold one level of parentheses (`published_at=now()`).
    r"|\b(?:update|create)\((?:[^()]|\([^()]*\))*?\bstatus\s*=\s*"
    r"(?:VersionStatus\.PUBLISHED\b|['\"]PUBLISHED['\"])"
    r"|setattr\([^)]*['\"]status['\"]"
    r"|\bbulk_update\(",
    re.DOTALL,
)


def test_the_published_write_guard_catches_each_form():
    samples = [
        "version.status = VersionStatus.PUBLISHED",
        'version.status = "PUBLISHED"',
        "AssetVersion.objects.filter(pk=1).update(\n    status=VersionStatus.PUBLISHED,\n)",
        "AssetVersion.objects.update(published_at=now(), status='PUBLISHED')",
        "AssetVersion.objects.create(asset=a,\n    status=VersionStatus.PUBLISHED)",
        'setattr(version, "status", VersionStatus.PUBLISHED)',
        'AssetVersion.objects.bulk_update(rows, ["status"])',
    ]
    assert all(PUBLISHED_WRITE.search(sample) for sample in samples)
    reads = [
        "AssetVersion.objects.filter(status=VersionStatus.PUBLISHED)",
        "versions.filter(status__in=[VersionStatus.PUBLISHED])",
        "if version.status == VersionStatus.PUBLISHED:",
    ]
    assert not any(PUBLISHED_WRITE.search(sample) for sample in reads)


def test_only_the_publish_service_moves_a_version_to_published():
    """Every Admin action, import, seed and command publishes through `services.publish_version`
    or `services.republish_version`; no other module writes the PUBLISHED status."""
    root = Path(__file__).resolve().parents[2]  # lai/apps
    writers = {}
    for path in root.rglob("*.py"):
        if "tests" in path.parts or "migrations" in path.parts:
            continue
        hits = PUBLISHED_WRITE.findall(path.read_text())
        if hits:
            writers[str(path.relative_to(root))] = len(hits)
    # characters/models.py: CAE's own queryset guards define and call `bulk_update` for CAE rows
    # (appearances, parts, outfits, status events); they never touch an AssetVersion.
    assert writers == {"assets/services.py": 2, "characters/models.py": 3}
    source = (root / "assets" / "services.py").read_text()
    assert source.count("licence_refusal(version, asset)") == 2  # publish_refusal and republish
