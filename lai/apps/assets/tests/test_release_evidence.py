"""ASSET-LIC-05: OD-7 release evidence, report only (owner answer to D20; manager, 2026-12-12).

OD-7 makes archived licence evidence mandatory before release: source URL, asset name and creator,
archived evidence, date obtained and a licence id. This adds the two missing provenance fields
(`obtainedOn`, `licenceEvidenceArchive`) and the `no_archived_evidence` reason, reported by
`asset_licence_audit --release-evidence`. The report blocks nothing: no upload warning, exit
status 0. Owner decision D-H1 (2026-12-16) since makes the same evidence a publish condition
(`licences.publish_refusal`, `test_licence_publish_enforcement.py`).
"""

import dataclasses
import datetime
import io
import json

import pytest
from django.core.management import CommandError, call_command

from apps.assets import licence_audit, model_packs, sound_packs
from apps.assets.licence_audit import (
    EVIDENCE_FIELDS,
    EVIDENCE_REASON,
    declared_pack_rows,
    evidence_missing,
    evidence_reason,
    licence_gate_findings,
)
from apps.assets.models import VersionStatus
from apps.assets.services import AssetActionRefused, publish_version, upload_version
from apps.assets.tests.helpers import glb_bytes
from apps.catalog.models import ContentAsset

COMPLETE = {
    "sourceUrl": "https://example.org/pack",
    "author": "A Creator",
    "licenceId": "CC0-1.0",
    "licenceStatus": "confirmed",
    "obtainedOn": "2026-08-01",
    "licenceEvidenceArchive": "licence-evidence/example-pack/License.txt",
}


def declared(*args) -> dict:
    out = io.StringIO()
    call_command("asset_licence_audit", "--declared", "--json", *args, stdout=out)
    return json.loads(out.getvalue())


# -- the rule ------------------------------------------------------------------------------------


def test_a_complete_record_has_no_evidence_reason():
    assert evidence_missing(COMPLETE) == [] and evidence_reason(COMPLETE) is None


@pytest.mark.parametrize("key", EVIDENCE_FIELDS)
def test_each_missing_od7_item_is_named(key):
    record = {k: v for k, v in COMPLETE.items() if k != key}
    assert evidence_missing(record) == [key]
    assert evidence_reason(record) == EVIDENCE_REASON == "no_archived_evidence"


@pytest.mark.parametrize("obtained", ["12/08/2026", "soon", "2026-13-01"])
def test_the_date_obtained_must_be_an_iso_date(obtained):
    assert evidence_missing({**COMPLETE, "obtainedOn": obtained}) == ["obtainedOn"]


def test_the_date_obtained_cannot_be_in_the_future():
    tomorrow = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    assert evidence_missing({**COMPLETE, "obtainedOn": tomorrow}) == ["obtainedOn"]


def test_no_record_misses_everything():
    assert evidence_missing(None) == list(EVIDENCE_FIELDS)


def test_the_date_obtained_is_judged_against_as_of():
    """`as_of` is the check's only input that is not code or data (A8 names it)."""
    record = {**COMPLETE, "obtainedOn": "2026-08-01"}
    assert evidence_missing(record, datetime.date(2026, 7, 31)) == ["obtainedOn"]
    assert evidence_missing(record, datetime.date(2026, 8, 1)) == []


# -- the packs carry the fields --------------------------------------------------------------------


def test_a_model_pack_records_the_evidence_fields_only_when_set():
    pack = model_packs.NATURE_BUSHES  # no evidence (OD-18 replaces the pack)
    model = pack.models[0]
    assert "obtainedOn" not in pack.provenance(model, "", confirmed=True)
    archived = dataclasses.replace(
        pack, obtained_on="2026-08-01", licence_evidence_archive="licence-evidence/palms.txt"
    )
    record = archived.provenance(model, "", confirmed=True)
    assert record["obtainedOn"] == "2026-08-01"
    assert record["licenceEvidenceArchive"] == "licence-evidence/palms.txt"


def test_a_sound_pack_records_the_evidence_fields_only_when_set():
    pack = dataclasses.replace(sound_packs.TR2_CREEK_SOUNDS, obtained_on="")
    sound = dataclasses.replace(pack.files[0], licence_evidence_archive="", obtained_on="")
    assert not {"obtainedOn", "licenceEvidenceArchive"} & set(pack.provenance(sound))
    archived = dataclasses.replace(
        pack, obtained_on="2026-11-29", licence_evidence_archive="licence-evidence/creek.zip"
    )
    record = archived.provenance(sound)
    assert (record["obtainedOn"], record["licenceEvidenceArchive"]) == (
        "2026-11-29",
        "licence-evidence/creek.zip",
    )
    assert record["licenceId"] == pack.licence_id  # the rest is unchanged


# -- the declared inventory (no database) ---------------------------------------------------------


def test_only_quarantined_declared_assets_lack_archived_evidence():
    """ASSET-LIC-12 records the acquisition dates and archives (`acquisition.py`). What is left
    has no evidence to record: the pirate, the CC-BY feather and the Quaternius nature pack."""
    rows = list(declared_pack_rows())
    lacking = {r["asset_id"] for r in rows if r["evidence_reason"]}
    nature = {r["asset_id"] for r in rows if r["pack"].startswith("nature-kit-")}
    assert lacking == {"feather", "npc-pip-pirate"} | nature
    assert len(nature) == 10


def test_the_licence_findings_are_unchanged():
    flagged = {(r["asset_id"], r["reason"]) for r in declared_pack_rows() if r["reason"]}
    nature = {  # the Quaternius nature pack, quarantined by ASSET-LIC-07 (OD-18)
        f"nature-{kind}"
        for kind in (
            "bush-small",
            "bush-medium",
            "bush-large",
            "flower-tropical-yellow",
            "flower-tropical-blue",
            "flower-tropical-pink",
            "flower-tropical-purple",
            "grass-short",
            "grass-medium",
            "grass-tall",
        )
    }
    assert flagged == {("feather", "quarantined"), ("npc-pip-pirate", "quarantined")} | {
        (asset_id, "quarantined") for asset_id in nature
    }


def test_release_evidence_lists_every_row_and_counts_them():
    document = declared("--release-evidence")
    summary = document["summary"]
    assert summary["declared"] == 64
    assert summary[EVIDENCE_REASON] == len(document["declared"]) == 12  # ASSET-LIC-12
    assert summary["flagged"] == 12  # the licence verdict is the same as without the option


def test_without_the_option_the_report_is_as_before():
    document = declared()
    assert EVIDENCE_REASON not in document["summary"]
    assert len(document["declared"]) == document["summary"]["flagged"] == 12


def test_the_text_report_names_what_is_missing():
    out = io.StringIO()
    call_command("asset_licence_audit", "--declared", "--release-evidence", stdout=out)
    text = out.getvalue()
    assert "no_archived_evidence: 12 (OD-7, report only, as of " in text
    assert "missing" in text and "licenceEvidenceArchive" in text


# -- report only: nothing is refused ----------------------------------------------------------


def test_missing_evidence_adds_no_upload_warning():
    cc0 = {"provenance": {k: v for k, v in COMPLETE.items() if k != "licenceEvidenceArchive"}}
    assert licence_gate_findings("prop-anything", "glb", cc0) == []


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_version_without_evidence_is_refused_at_publish_and_is_reported():
    asset = ContentAsset.objects.create(
        asset_id="prop-no-evidence", kind="prop", category="prop", display_name="P", origin="DJANGO"
    )
    partial = {
        k: v for k, v in COMPLETE.items() if k not in ("obtainedOn", "licenceEvidenceArchive")
    }
    version = upload_version(
        asset,
        io.BytesIO(glb_bytes()),
        original_filename="p.glb",
        extra_metadata={"provenance": partial},
    )
    # D-H1: incomplete evidence is refused at publish; the version stays validated.
    with pytest.raises(AssetActionRefused) as refused:
        publish_version(version)
    assert refused.value.code == "licence_evidence_required"
    version.refresh_from_db()
    assert version.status == VersionStatus.VALIDATED

    rows = {r["asset_id"]: r for r in licence_audit.audit_licences(include_evidence=True)}
    row = rows["prop-no-evidence"]
    assert row["reason"] is None and row["evidence_reason"] == EVIDENCE_REASON
    assert row["evidence_missing"] == ["obtainedOn", "licenceEvidenceArchive"]
    # Without the option the licence report lists only licence findings, as before.
    assert "prop-no-evidence" not in {r["asset_id"] for r in licence_audit.audit_licences()}

    out = io.StringIO()
    call_command("asset_licence_audit", "--release-evidence", "--json", stdout=out)
    summary = json.loads(out.getvalue())["summary"]
    assert summary[EVIDENCE_REASON] == 1 and summary["flagged"] == 0


@pytest.mark.postgres
@pytest.mark.django_db
def test_a_version_with_complete_evidence_is_not_listed():
    asset = ContentAsset.objects.create(
        asset_id="prop-archived", kind="prop", category="prop", display_name="P", origin="DJANGO"
    )
    upload_version(
        asset,
        io.BytesIO(glb_bytes()),
        original_filename="p.glb",
        extra_metadata={"provenance": dict(COMPLETE)},
    )
    assert not list(licence_audit.audit_licences(include_evidence=True))


# -- the release-approval step is reproducible (A8) ------------------------------------------


def _run(*args) -> str:
    out = io.StringIO()
    call_command("asset_licence_audit", "--declared", "--release-evidence", *args, stdout=out)
    return out.getvalue()


@pytest.mark.parametrize("output", [(), ("--json",)])
def test_the_same_commit_and_as_of_give_byte_identical_output(output):
    first = _run("--as-of", "2027-01-15", *output)
    assert first == _run("--as-of", "2027-01-15", *output)
    assert "2027-01-15" in first  # the date is in the record the release keeps


def test_as_of_is_in_the_summary_and_defaults_to_today():
    assert declared("--release-evidence", "--as-of", "2027-01-15")["summary"]["asOf"] == (
        "2027-01-15"
    )
    today = datetime.date.today().isoformat()
    assert declared("--release-evidence")["summary"]["asOf"] == today


def test_rows_come_in_declaration_order():
    listed = [r["asset_id"] for r in declared("--release-evidence")["declared"]]
    assert listed == [r["asset_id"] for r in declared_pack_rows() if r["evidence_reason"]]


@pytest.mark.parametrize("bad", ["15/01/2027", "tomorrow", "2027-02-30"])
def test_a_bad_as_of_is_refused_with_one_safe_line(bad):
    with pytest.raises(CommandError, match="--as-of must be a date"):
        _run("--as-of", bad)
