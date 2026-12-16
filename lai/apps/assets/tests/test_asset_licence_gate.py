"""ASSET-LIC-02 (owner decision D-LIC-3, 2026-12-07): the upload licence warnings for model and
audio versions, the read-only `asset_licence_audit`, and the code-declared pack inventory.

An unlicensed model or audio version gets `licence_*` warnings in its validation report and the
upload is kept. Since owner decision D-H1 (2026-12-16) publishing it is refused
(`test_licence_publish_enforcement.py`); a quarantined asset (ASSET-LIC-01) is refused as before.
Files are generated in the test; storage is in memory; the usage registry is replaced per test.
Uploads here carry only the provenance each test names (`no_default_provenance`)."""

import io
import json
from types import SimpleNamespace

import pytest
from django.core.management import call_command

from apps.assets import dependencies, licence_audit, licences, model_packs, services
from apps.assets.dependencies import Usage, register_usage_provider
from apps.assets.licence_audit import (
    GATE_REASONS,
    REASONS,
    audit_image_licences,
    audit_licences,
    declared_pack_rows,
    gate_problem,
    gate_reason,
    licence_gate_findings,
    licence_reason,
)
from apps.assets.models import AssetVersion, VersionStatus
from apps.assets.services import AssetActionRefused
from apps.assets.storage import get_storage
from apps.assets.tests.helpers import glb_bytes, make_definition, published_before_d_h1
from apps.assets.tests.media_files import mp3_bytes, png_bytes

pytestmark = pytest.mark.no_default_provenance

CC0 = {"licenceStatus": "confirmed", "licenceId": "CC0-1.0", "ownerConfirmation": "owner"}
CC_BY = {"licenceStatus": "confirmed", "licenceId": "CC-BY-4.0"}
#: The Quaternius nature pack, quarantined by owner decision OD-18 (ASSET-LIC-07).
NATURE_PACK = sorted(
    model.asset_id
    for group in ("bushes", "flowers", "grass")
    for pack in model_packs.packs_for(group)
    for model in pack.models
)


@pytest.fixture(autouse=True)
def registry(monkeypatch):
    monkeypatch.setattr(dependencies, "_PROVIDERS", {})
    return dependencies._PROVIDERS


def _extra(provenance):
    return {"provenance": provenance} if provenance is not None else None


def upload_model(asset, provenance=None, *, size=(0.5, 1.0, 0.25)):
    return services.upload_version(
        asset,
        io.BytesIO(glb_bytes(half_size=size)),
        original_filename="m.glb",
        extra_metadata=_extra(provenance),
    )


def upload_audio(asset, provenance=None, *, frames=10):
    return services.upload_version(
        asset,
        io.BytesIO(mp3_bytes(frames)),
        original_filename="s.mp3",
        extra_metadata=_extra(provenance),
    )


def model(asset_id="npc-orion"):
    return make_definition(asset_id)


def sound(asset_id="chime"):
    return make_definition(asset_id, kind="audio", category="sound")


def codes(version):
    return [f["code"] for f in version.validation_report if f["code"].startswith("licence_")]


# -- The rule ------------------------------------------------------------------------------------


def test_the_gate_reasons_are_the_image_reasons_after_quarantine():
    assert GATE_REASONS == ("quarantined", *REASONS)


@pytest.mark.parametrize(
    ("asset_id", "metadata", "reason"),
    [
        ("npc-orion", {}, "no_provenance"),
        ("npc-orion", {"provenance": {"licenceId": "CC0-1.0"}}, "unconfirmed"),
        ("npc-orion", {"provenance": {"licenceStatus": "confirmed"}}, "no_licence_id"),
        ("npc-orion", {"provenance": CC_BY}, "attribution"),
        ("npc-orion", {"provenance": {**CC0, "licenceId": "MIT"}}, "not_permitted"),
        ("npc-orion", {"provenance": CC0}, None),
        # Quarantine wins over a licence record, however good it looks.
        ("npc-pip-pirate", {"provenance": CC0}, "quarantined"),
        ("npc-pip-pirate", {}, "quarantined"),
    ],
)
def test_gate_reason_and_problem_agree(asset_id, metadata, reason):
    version = SimpleNamespace(metadata=metadata)
    assert gate_reason(asset_id, version) == reason
    assert (gate_problem(asset_id, version) is None) == (reason is None)
    if reason not in (None, "quarantined"):
        assert licence_reason(version) == reason  # the image rule, unchanged


@pytest.mark.parametrize("file_format", ["png", "jpg", "webp", None, "unknown"])
def test_the_gate_ignores_other_families(file_format):
    assert licence_gate_findings("npc-pip-pirate", file_format, None) == []


@pytest.mark.parametrize("file_format", ["glb", "gltf", "mp3", "ogg", "wav"])
def test_the_gate_covers_every_model_and_audio_format(file_format):
    ((code, message),) = licence_gate_findings("npc-orion", file_format, None)
    assert code == "licence_no_provenance"
    assert message.startswith(
        "Licence report (the upload is kept; publishing will be refused until it is fixed): "
    )
    assert licence_gate_findings("npc-orion", file_format, {"provenance": CC0}) == []


# -- The report-only gate on upload -------------------------------------------------------------


@pytest.mark.postgres
@pytest.mark.django_db
@pytest.mark.parametrize(
    ("provenance", "expected"),
    [
        (None, ["licence_no_provenance"]),
        ({"licenceId": "CC0-1.0", "licenceStatus": "unconfirmed"}, ["licence_unconfirmed"]),
        (CC_BY, ["licence_attribution"]),
        ({**CC0, "licenceId": "GPL-3.0"}, ["licence_not_permitted"]),
        (CC0, []),
    ],
)
def test_a_model_upload_records_a_warning_and_is_still_validated(provenance, expected):
    version = upload_model(model(), provenance)
    assert version.status == VersionStatus.VALIDATED
    assert codes(version) == expected
    assert all(
        f["severity"] == "warning" for f in version.validation_report if f["code"] in expected
    )


@pytest.mark.postgres
@pytest.mark.django_db
def test_an_audio_upload_records_a_warning_and_is_still_validated():
    version = upload_audio(sound())
    assert version.status == VersionStatus.VALIDATED
    assert codes(version) == ["licence_no_provenance"]
    assert codes(upload_audio(sound("bell"), CC0)) == []


@pytest.mark.postgres
@pytest.mark.django_db
def test_an_image_upload_gets_no_gate_warning():
    asset = make_definition("sign-board", kind="texture", category="texture")
    version = services.upload_version(asset, io.BytesIO(png_bytes(4, 4)), original_filename="a.png")
    assert codes(version) == []


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_upload_warning_is_kept_and_publishing_is_refused_since_d_h1():
    """The upload is kept with its warning; D-H1 (2026-12-16) refuses publishing it."""
    version = upload_model(model())
    with pytest.raises(AssetActionRefused) as refused:
        services.publish_version(version)
    assert refused.value.code == "licence_required"
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED
    assert codes(version) == ["licence_no_provenance"]


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_quarantined_asset_is_warned_at_upload_and_still_refused_at_publish():
    version = upload_model(model("npc-pip-pirate"), CC0)
    assert codes(version) == ["licence_quarantined"]
    with pytest.raises(AssetActionRefused) as refused:
        services.publish_version(version)
    assert refused.value.code == "provenance_required"
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_dry_run_still_writes_nothing():
    assert (
        services.upload_version(
            model(), io.BytesIO(glb_bytes()), original_filename="m.glb", dry_run=True
        )
        is None
    )
    assert AssetVersion.objects.count() == 0


# -- The read-only audit ------------------------------------------------------------------------


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_audit_lists_flagged_models_and_audio_with_their_family():
    orion = model()
    bare = upload_model(orion)
    upload_model(orion, CC0, size=(0.6, 1.0, 0.25))
    chime = upload_audio(sound(), CC_BY)
    pip = upload_model(model("npc-pip-pirate"), CC0)
    rows = {(r["asset_id"], r["version"]): r for r in audit_licences()}
    assert set(rows) == {
        ("npc-orion", bare.number),
        ("chime", chime.number),
        ("npc-pip-pirate", pip.number),
    }
    assert rows[("npc-orion", bare.number)]["family"] == "model"
    assert rows[("npc-orion", bare.number)]["reason"] == "no_provenance"
    assert rows[("chime", chime.number)]["family"] == "audio"
    assert rows[("chime", chime.number)]["reason"] == "attribution"
    assert rows[("npc-pip-pirate", pip.number)]["reason"] == "quarantined"
    assert rows[("npc-pip-pirate", pip.number)]["licence_id"] == "CC0-1.0"
    assert not any(r["environmental"] for r in rows.values())


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_audit_family_filter_and_usages():
    orion = model()
    published_before_d_h1(upload_model(orion))
    upload_audio(sound())

    def provider(asset, pinned):
        if pinned is None and asset.asset_id == "npc-orion":
            return [Usage("npcs", "", "NPC release 4 (orion)")]
        return []

    register_usage_provider("npcs", provider)
    (row,) = audit_licences(families=("model",))
    assert row["asset_id"] == "npc-orion" and row["is_default"] and row["in_use"]
    assert [(u["scope"], u["label"]) for u in row["usages"]] == [("asset", "NPC release 4 (orion)")]
    (audio,) = audit_licences(families=("audio",))
    assert audio["asset_id"] == "chime" and audio["in_use"] is False


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_image_audit_still_ignores_models_and_quarantine():
    upload_model(model("npc-pip-pirate"), CC0)
    assert list(audit_image_licences()) == []


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_audit_changes_nothing():
    version = upload_model(model())
    before = AssetVersion.objects.get(pk=version.pk)
    keys = set(get_storage().keys()) if hasattr(get_storage(), "keys") else None
    list(audit_licences())
    call_command("asset_licence_audit", stdout=io.StringIO())
    after = AssetVersion.objects.get(pk=version.pk)
    assert (after.status, after.metadata, after.validation_report) == (
        before.status,
        before.metadata,
        before.validation_report,
    )
    if keys is not None:
        assert set(get_storage().keys()) == keys


@pytest.mark.postgres
@pytest.mark.django_db
def test_the_command_summary_and_json():
    upload_model(model())
    upload_audio(sound(), CC0)
    out = io.StringIO()
    call_command("asset_licence_audit", stdout=out)
    text = out.getvalue()
    assert "families: model,audio  versions: 2  verified: 1  flagged: 1" in text
    assert "npc-orion v1 VALIDATED glb no_provenance licence=- status=-" in text

    out = io.StringIO()
    call_command("asset_licence_audit", "--json", "--family", "audio", stdout=out)
    document = json.loads(out.getvalue())
    assert document["summary"]["versions"] == 1 and document["summary"]["flagged"] == 0
    assert document["versions"] == []


# -- The declared inventory (no database) -------------------------------------------------------


def test_the_declared_inventory_covers_every_pack_and_the_quarantine():
    from apps.assets.model_packs import PACKS
    from apps.assets.sound_packs import SOUND_PACKS

    rows = list(declared_pack_rows())
    models = sum(len(p.models) for p in PACKS.values())
    sounds = sum(len(p.files) for p in SOUND_PACKS.values())
    quarantined = [r for r in rows if r["family"] == licence_audit.QUARANTINED_ROW_FAMILY]
    assert len(rows) == models + sounds + len(quarantined)
    declared = {r["asset_id"] for r in rows if r["family"] != licence_audit.QUARANTINED_ROW_FAMILY}
    # A quarantined asset a pack declares is reported on its pack row; the rest get their own row.
    assert {r["asset_id"] for r in quarantined} == set(licences.QUARANTINED) - declared
    assert all(r["reason"] == "quarantined" for r in quarantined)
    by_id = {r["asset_id"]: r for r in rows}
    assert all(by_id[asset_id]["reason"] == "quarantined" for asset_id in licences.QUARANTINED)


def test_the_declared_inventory_matches_the_documented_findings():
    """docs/ASSET_LICENSING_REPORT.md section 5 lists exactly these. Update both together."""
    flagged = {(r["asset_id"], r["reason"]) for r in declared_pack_rows() if r["reason"]}
    assert flagged == {
        ("feather", "quarantined"),
        ("npc-pip-pirate", "quarantined"),
        *((asset_id, "quarantined") for asset_id in NATURE_PACK),
    }


def test_the_declared_command_reads_no_database():
    # No `django_db` mark: any query would raise here.
    out = io.StringIO()
    call_command("asset_licence_audit", "--declared", "--json", stdout=out)
    document = json.loads(out.getvalue())
    assert document["summary"]["flagged"] == len(document["declared"]) == 2 + len(NATURE_PACK)
