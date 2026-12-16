"""ASSET-LIC-12: every declared asset's acquisition date and archived evidence (OD-7; the
manager's OD-20 ruling, 2026-12-13).

- `obtainedOn` is a true acquisition date: the ledger's download date ("ledger-download"), or
  its licence-check date marked approximate ("ledger-check"). Never the 2026-12-13
  re-verification, which is `evidenceArchivedOn`.
- `licenceEvidenceArchive` names a file in the repository that backs the declaration: the
  asset's own page capture (same page, same creator, byte-identical download) or its pack's
  archived licence text.
"""

import datetime
import hashlib
import json
from pathlib import Path

import pytest

from apps.assets import acquisition
from apps.assets.licences import QUARANTINED
from apps.assets.model_packs import PACKS
from apps.assets.sound_packs import SOUND_PACKS

ROOT = Path(__file__).resolve().parents[4]
README = ROOT / acquisition.EVIDENCE_ROOT / "README.md"


def _records():
    for pack in PACKS.values():
        for model in pack.models:
            record = pack.provenance(
                model, model.known_source_sha256 or "", confirmed=pack.licence_confirmed
            )
            yield model.asset_id, record
    for pack in SOUND_PACKS.values():
        for sound in pack.files:
            yield sound.asset_id, pack.provenance(sound)


RECORDED = [(asset_id, r) for asset_id, r in _records() if r.get("obtainedOn")]
IDS = [asset_id for asset_id, _ in RECORDED]


def test_every_declared_asset_with_evidence_records_it_and_only_those_without_are_quarantined():
    missing = {asset_id for asset_id, r in _records() if not r.get("obtainedOn")}
    nature = {
        m.asset_id for p in PACKS.values() if p.pack_id.startswith("nature-kit-") for m in p.models
    }
    assert missing == {"feather"} | nature
    assert len(RECORDED) == 52  # 19 models and 33 sounds


@pytest.mark.parametrize(("asset_id", "record"), RECORDED, ids=IDS)
def test_the_date_obtained_is_a_true_acquisition_date(asset_id, record):
    obtained = datetime.date.fromisoformat(record["obtainedOn"])
    archived = datetime.date.fromisoformat(record["evidenceArchivedOn"])
    assert record["obtainedOnSource"] in acquisition.OBTAINED_ON_SOURCES
    # Obtained before the evidence was archived; never the re-verification date.
    assert obtained < archived
    assert record["obtainedOn"] != acquisition.REVERIFIED_ON
    # A licence-check date is the day the licence was checked, and the record says that same day
    # (ASSET-LIC-13, licence audit C3).
    if record["obtainedOnSource"] == acquisition.LEDGER_CHECK:
        assert record["obtainedOn"] == record["licenceVerifiedOn"]


def test_each_creek_sound_records_the_day_its_own_page_was_checked():
    """Licence audit C3: the ledger checked the 12 P0 creek cues on 2026-11-29 and the rest on
    2026-11-30, so each sound carries its own day, not the pack's."""
    creek = SOUND_PACKS["tr2-creek-sounds"]
    by_day: dict[str, list[str]] = {}
    for sound in creek.files:
        by_day.setdefault(creek.provenance(sound)["licenceVerifiedOn"], []).append(sound.asset_id)
    assert {day: len(ids) for day, ids in by_day.items()} == {"2026-11-29": 12, "2026-11-30": 11}
    assert "sfx-player-jump" in by_day["2026-11-29"]


def test_a_sound_without_its_own_check_day_takes_the_pack_s():
    cove = SOUND_PACKS["tr2-cove-sounds"]
    assert all(not sound.licence_verified_on for sound in cove.files)
    assert {cove.provenance(s)["licenceVerifiedOn"] for s in cove.files} == {
        cove.licence_verified_on
    }


@pytest.mark.parametrize(("asset_id", "record"), RECORDED, ids=IDS)
def test_the_archive_backs_the_declaration(asset_id, record):
    path = ROOT / record["licenceEvidenceArchive"]
    assert path.is_file()
    if path.suffix == ".json":  # an OD-20 page capture of this asset's own page
        capture = json.loads(path.read_text(encoding="utf-8"))
        assert capture["pageUrl"].rstrip("/") == record["sourceUrl"].rstrip("/")
        assert capture["download"]["sha256"] == record["sourceSha256"]
        assert capture["retrievedAt"].startswith(record["evidenceArchivedOn"])
    else:  # a pack's archived licence text, hashed in the README
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        relative = path.relative_to(ROOT / acquisition.EVIDENCE_ROOT).as_posix()
        assert f"`{relative}` | `{digest}`" in README.read_text(encoding="utf-8")
        assert "CC0" in path.read_text(encoding="utf-8", errors="ignore")


@pytest.mark.parametrize(
    ("asset_id", "obtained_on", "source"),
    [
        ("nature-palm-tree-small", "2026-11-14", acquisition.LEDGER_DOWNLOAD),
        ("prop-wood-pile", "2026-11-14", acquisition.LEDGER_DOWNLOAD),
        ("campfire", "2026-11-15", acquisition.LEDGER_DOWNLOAD),
        ("tr2-doubloon", "2026-11-29", acquisition.LEDGER_DOWNLOAD),
        ("tr2-bouncing-coconut", "2026-11-30", acquisition.LEDGER_CHECK),
        ("tr2-ravine-rock", "2026-12-01", acquisition.LEDGER_CHECK),
        ("sfx-player-jump", "2026-11-29", acquisition.LEDGER_CHECK),  # creek P0 batch
        ("sfx-chest-open", "2026-11-30", acquisition.LEDGER_CHECK),  # creek second batch
        ("sfx-learning-correct", "2026-12-01", acquisition.LEDGER_CHECK),
    ],
)
def test_dates_match_the_ledger(asset_id, obtained_on, source):
    """One per ledger statement: "downloaded and supplied them on 2026-11-14", "Supplied by the
    owner on 2026-11-15", "downloaded the GLBs from Poly Pizza on 2026-11-29", and the checks."""
    record = dict(RECORDED)[asset_id]
    assert (record["obtainedOn"], record["obtainedOnSource"]) == (obtained_on, source)


def test_no_quarantined_asset_claims_evidence():
    assert not set(QUARANTINED) & set(IDS)


def test_capture_paths_refuse_what_they_cannot_name():
    with pytest.raises(ValueError):
        acquisition.poly_pizza_capture("https://quaternius.com/packs/ultimatestylizednature.html")
    assert acquisition.freesound_capture(331381).endswith("/freesound/331381.json")
