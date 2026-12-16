"""Owner decision D-H1 (2026-12-16): no asset version is published without complete, permitted,
confirmed licence evidence, whatever its family and whoever asks.

The rule is `licence_audit.publish_problem`, applied by `licences.publish_refusal` inside
`services.publish_version` and `services.republish_version` (the only two writes of
`PUBLISHED`). Every refusal is recorded on the version (`last_publish_refusal`). There is no
bypass: not the Admin action, not a superuser, not an import flag. Files are generated here;
storage is in memory; no AWS. Uploads carry only the provenance each test names.
"""

import dataclasses
import io
import re
from pathlib import Path

import pytest
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import Client

from apps.assets import licences, model_packs, services, sound_packs
from apps.assets.licence_audit import EVIDENCE_FIELDS, ORIGINAL_EVIDENCE_FIELDS
from apps.assets.models import AssetVersion, VersionStatus
from apps.assets.services import AssetActionRefused
from apps.assets.tests.helpers import glb_bytes, make_definition
from apps.assets.tests.media_files import mp3_bytes, png_bytes, wav_bytes
from apps.users.models import ADMIN_ONLY_SUB_PREFIX, ParentAccount

from .pack_files import pack_glb

pytestmark = [pytest.mark.postgres, pytest.mark.django_db, pytest.mark.no_default_provenance]

#: Complete third-party evidence (synthetic values): confirmed, permitted, every OD-7 field.
THIRD_PARTY = {
    "licenceId": "CC0-1.0",
    "licenceStatus": "confirmed",
    "sourceUrl": "https://example.org/lai-tests/item",
    "author": "A Creator",
    "obtainedOn": "2026-08-01",
    "licenceEvidenceArchive": "tests/licence-evidence/synthetic.txt",
    "ownerConfirmation": "owner, 2026-08-02",
}
#: Complete evidence for a version made for the project.
ORIGINAL = {
    "licenceId": "original",
    "licenceStatus": "confirmed",
    "author": "Learning Adventure Island",
    "ownerConfirmation": "Made in code for the project; no source file.",
}

FAMILIES = {
    "model": (dict(kind="character", category="npc"), glb_bytes, "m.glb"),
    "image": (dict(kind="texture", category="texture"), lambda: png_bytes(4, 4), "i.png"),
    "audio": (dict(kind="audio", category="sound"), wav_bytes, "a.wav"),
}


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
    return account


def refused_publish(version, user=None) -> AssetActionRefused:
    with pytest.raises(AssetActionRefused) as refused:
        services.publish_version(version, user=user)
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED  # refused, never rejected or published
    return refused.value


def without(record, key):
    return {k: v for k, v in record.items() if k != key}


# -- refusal for each failure class --------------------------------------------------------------


@pytest.mark.parametrize("key", EVIDENCE_FIELDS)
def test_a_missing_od7_field_is_refused_and_named(storage, key):
    refusal = refused_publish(upload(provenance=without(THIRD_PARTY, key)))
    if key == "licenceId":  # no licence id is a licence failure before it is an evidence one
        assert refusal.code == "licence_required" and refusal.details["reason"] == "no_licence_id"
    else:
        assert refusal.code == "licence_evidence_required"
        assert refusal.details == {"reason": "no_archived_evidence", "missing": [key]}
        assert key in refusal.message


@pytest.mark.parametrize(
    ("licence", "reason"),
    [("CC-BY-4.0", "attribution"), ("CC-BY-SA-4.0", "attribution"), ("MIT", "not_permitted")],
)
def test_a_licence_that_is_not_permitted_is_refused(storage, licence, reason):
    refusal = refused_publish(upload(provenance={**THIRD_PARTY, "licenceId": licence}))
    assert refusal.code == "licence_required" and refusal.details["reason"] == reason


@pytest.mark.parametrize("status", ["unconfirmed", "", "verified-by-nobody"])
def test_an_unconfirmed_licence_is_refused(storage, status):
    refusal = refused_publish(upload(provenance={**THIRD_PARTY, "licenceStatus": status}))
    assert refusal.code == "licence_required" and refusal.details["reason"] == "unconfirmed"


@pytest.mark.parametrize("provenance", [None, {}])
def test_no_provenance_is_refused(storage, provenance):
    refusal = refused_publish(upload(provenance=provenance))
    assert refusal.code == "licence_required" and refusal.details["reason"] == "no_provenance"


@pytest.mark.parametrize("obtained", ["2999-01-01", "01/08/2026", "last summer"])
def test_a_future_or_malformed_obtained_on_is_refused(storage, obtained):
    refusal = refused_publish(upload(provenance={**THIRD_PARTY, "obtainedOn": obtained}))
    assert refusal.code == "licence_evidence_required"
    assert refusal.details["missing"] == ["obtainedOn"]


def test_a_quarantined_asset_is_refused_whatever_its_evidence(storage):
    asset_id = next(iter(licences.QUARANTINED))
    refusal = refused_publish(upload(asset_id, THIRD_PARTY))
    assert refusal.code == "provenance_required" and refusal.details["reason"] == "quarantined"


@pytest.mark.parametrize("key", ORIGINAL_EVIDENCE_FIELDS)
def test_an_original_version_needs_its_author_and_the_statement_of_how_it_was_made(storage, key):
    refusal = refused_publish(upload(provenance=without(ORIGINAL, key)))
    assert refusal.code == "licence_evidence_required" and refusal.details["missing"] == [key]


def test_an_original_version_with_a_future_obtained_on_is_refused(storage):
    refusal = refused_publish(upload(provenance={**ORIGINAL, "obtainedOn": "2999-01-01"}))
    assert refusal.details["missing"] == ["obtainedOn"]


# -- the refusal is recorded ---------------------------------------------------------------------


def test_the_refusal_reason_is_recorded_on_the_version(storage):
    user = staff_user()
    version = upload(provenance=without(THIRD_PARTY, "licenceEvidenceArchive"))
    refused_publish(version, user=user)
    record = AssetVersion.objects.get(pk=version.pk).last_publish_refusal
    assert record["code"] == "licence_evidence_required"
    assert record["reason"] == "no_archived_evidence"
    assert record["missing"] == ["licenceEvidenceArchive"]
    assert record["refusedBy"] == str(user.pk) and record["refusedAt"]
    assert "licenceEvidenceArchive" in record["message"]
    # Ids, codes and key names only: no provenance values (nothing a person typed) are copied.
    assert "A Creator" not in str(record) and "example.org" not in str(record)


def test_each_refusal_replaces_the_last_and_a_publish_keeps_the_history(storage):
    version = upload(provenance={**THIRD_PARTY, "licenceId": "CC-BY-4.0"})
    refused_publish(version)
    assert version.last_publish_refusal["reason"] == "attribution"
    other = upload("npc-two", THIRD_PARTY)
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


def test_the_admin_publishing_notice_names_the_refusal(storage):
    from apps.assets.admin import _publishing_notice

    version = upload(provenance=without(THIRD_PARTY, "sourceUrl"))
    assert "licence_evidence_required" in _publishing_notice(version)


# -- what stays allowed --------------------------------------------------------------------------


def test_upload_and_validation_are_never_refused_for_a_licence(storage):
    version = upload(provenance=None)
    assert version.status == VersionStatus.VALIDATED
    assert version.last_publish_refusal == {}


def test_a_quarantined_asset_still_uploads_and_validates(storage):
    asset_id = next(iter(licences.QUARANTINED))
    assert upload(asset_id, None).status == VersionStatus.VALIDATED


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
    replacement = services.upload_version(
        legacy.asset,
        io.BytesIO(glb_bytes(half_size=(0.6, 1.0, 0.25))),
        original_filename="m2.glb",
        extra_metadata={"provenance": THIRD_PARTY},
    )
    replacement = services.publish_version(replacement)
    retired = services.retire_version(legacy, replacement=replacement)
    assert retired.status == VersionStatus.RETIRED


# -- complete evidence publishes -----------------------------------------------------------------


@pytest.mark.parametrize("family", sorted(FAMILIES))
@pytest.mark.parametrize("licence", ["CC0-1.0", "proprietary", "OFL-1.1"])
def test_complete_third_party_evidence_publishes_in_every_family(storage, family, licence):
    version = upload(f"x-{family}", {**THIRD_PARTY, "licenceId": licence}, family=family)
    assert services.publish_version(version).status == VersionStatus.PUBLISHED


@pytest.mark.parametrize("family", sorted(FAMILIES))
def test_complete_original_evidence_publishes_in_every_family(storage, family):
    version = upload(f"o-{family}", ORIGINAL, family=family)
    assert services.publish_version(version).status == VersionStatus.PUBLISHED


# -- no bypass -----------------------------------------------------------------------------------


def test_a_superuser_calling_the_service_is_refused(storage):
    root = staff_user("root", superuser=True)
    refusal = refused_publish(upload(provenance={**THIRD_PARTY, "licenceId": "CC-BY-4.0"}), root)
    assert refusal.code == "licence_required"
    assert AssetVersion.objects.get().last_publish_refusal["refusedBy"] == str(root.pk)


@pytest.mark.parametrize("superuser", [False, True])
def test_the_admin_publish_action_is_refused_for_a_publisher_and_a_superuser(storage, superuser):
    call_command("ensure_asset_roles", verbosity=0)
    account = staff_user("admin", superuser=superuser, groups=("Asset publishers",))
    client = Client()
    client.force_login(account, backend="apps.users.backends.AdminPasswordBackend")
    version = upload(provenance=without(THIRD_PARTY, "obtainedOn"))
    response = client.post(
        "/admin/assets/assetversion/",
        {"action": "publish_versions", "_selected_action": [version.pk], "index": 0},
        follow=True,
    )
    shown = [str(m) for m in response.context["messages"]]
    assert any("obtainedOn" in m for m in shown), shown
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED
    assert version.last_publish_refusal["refusedBy"] == str(account.pk)


def test_the_admin_upload_form_has_no_override_field():
    from apps.assets.admin import UploadForm

    names = set(UploadForm.base_fields)
    assert not {n for n in names if re.search(r"bypass|override|force|skip", n)}


@pytest.fixture
def local_dev(settings):
    settings.DEBUG = True
    settings.LAI_ASSET_STORAGE = "memory"
    return settings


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
            known_source_sha256="0" * 64,
            fit=("x", 2.0),
        ),
    ),
)


@pytest.fixture
def pack_source(tmp_path) -> Path:
    (tmp_path / "log.glb").write_bytes(pack_glb({"Log": (0.5, 3.0, 0.5)}))
    return tmp_path


def test_the_licence_confirmed_flag_records_a_confirmation_but_publishes_nothing_incomplete(
    storage, local_dev, pack_source, monkeypatch
):
    from apps.assets.management.commands import import_treasure_rush_environment as command

    monkeypatch.setattr(command, "packs_for", lambda category: [UNEVIDENCED_PACK])
    call_command(
        "import_treasure_rush_environment",
        source=str(pack_source),
        publish=True,
        licence_confirmed=True,
        licence_confirmation="Owner, 2026-12-16, test",
        stdout=io.StringIO(),
    )
    (version,) = AssetVersion.objects.filter(asset__asset_id="test-unevidenced-log")
    assert version.metadata["provenance"]["licenceStatus"] == "confirmed"  # recorded
    assert version.status == VersionStatus.VALIDATED  # and still not published
    assert version.last_publish_refusal["code"] == "licence_evidence_required"
    assert set(version.last_publish_refusal["missing"]) == {"obtainedOn", "licenceEvidenceArchive"}


def test_the_same_pack_with_complete_evidence_publishes(storage, local_dev, pack_source):
    complete = dataclasses.replace(
        UNEVIDENCED_PACK,
        licence_confirmed=True,
        obtained_on="2026-01-01",
        licence_evidence_archive="tests/licence-evidence/synthetic.txt",
    )
    report = model_packs.import_pack(complete, pack_source, publish=True)
    assert [p["asset"] for p in report.published] == ["test-unevidenced-log"]


def test_a_sound_pack_without_archived_evidence_is_not_published(storage, local_dev, tmp_path):
    import hashlib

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
    assert [u["reason"] for u in report.unresolved] == ["licence_evidence_required"]
    (version,) = AssetVersion.objects.filter(asset__asset_id="test-chime")
    assert version.status == VersionStatus.VALIDATED
    assert version.last_publish_refusal["code"] == "licence_evidence_required"


def test_the_environment_fixture_still_publishes_its_original_images(storage, local_dev):
    from apps.assets import environment_fixture

    report = environment_fixture.seed()
    published = {i["asset"] for i in report.images if i["status"] == VersionStatus.PUBLISHED}
    assert environment_fixture.CHECKER in published


# -- one choke point -----------------------------------------------------------------------------


def test_only_the_publish_service_moves_a_version_to_published():
    """Every Admin action, import, seed and command publishes through `services.publish_version`
    or `services.republish_version`; no other module writes the PUBLISHED status."""
    root = Path(__file__).resolve().parents[2]  # lai/apps
    # An attribute write (`x.status = ...`) or a queryset `update(status=...)`; a filter that
    # reads the status is not a write.
    pattern = re.compile(
        r"\.status\s*=\s*VersionStatus\.PUBLISHED\b|update\([^)]*status\s*=\s*VersionStatus\.PUBLISHED"
    )
    writers = {}
    for path in root.rglob("*.py"):
        if "tests" in path.parts or "migrations" in path.parts:
            continue
        hits = pattern.findall(path.read_text())
        if hits:
            writers[str(path.relative_to(root))] = len(hits)
    assert writers == {"assets/services.py": 2}
    source = (root / "assets" / "services.py").read_text()
    assert source.count("licence_refusal(version, asset)") == 2  # publish_refusal and republish
