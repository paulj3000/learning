"""ASSET-LIC-06 (owner decision OD-17, 2026-12-13): fonts are OFL-1.1, a permitted licence, and
every shipped font records its source, creator, date obtained and an archived licence.

Fonts are not Asset Library versions, so no publish gate sees them; the ledger
(`docs/ASSET_LICENCES.md`, "Fonts — shipped to users") is their record. These tests hold the
ledger, the archive (`docs/assets/licence-evidence/`) and the files in `react/public` together:

1. OFL-1.1 is permitted, and a confirmed OFL-1.1 provenance passes `licence_problem`;
2. every font file in `react/public` has exactly one ledger row, and every row names a file;
3. each row has a source URL, a creator, an ISO obtained date not in the future, a permitted
   licence id, and archived evidence that exists and is the OFL-1.1 text;
4. each file's SHA-256 is the one the archive records (the Google Fonts latin subset), so a
   replaced font fails here until its evidence is redone.

Read only: no database.
"""

import datetime
import hashlib
import re
from pathlib import Path
from types import SimpleNamespace

from apps.assets.licences import PERMITTED, licence_problem

REPO = Path(__file__).resolve().parents[4]
PUBLIC = REPO / "react/public"
LEDGER = REPO / "docs/ASSET_LICENCES.md"
ARCHIVE = REPO / "docs/assets/licence-evidence"
FONT_SUFFIXES = {".woff2", ".woff", ".ttf", ".otf"}
COLUMNS = ("file", "source", "creator", "obtained", "licence", "evidence", "attribution")


def _font_rows() -> dict[str, dict[str, str]]:
    section = LEDGER.read_text().split("## Fonts — shipped to users", 1)[1].split("\n## ", 1)[0]
    rows: dict[str, dict[str, str]] = {}
    for line in section.splitlines():
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if not line.startswith("| `") or len(cells) != len(COLUMNS):
            continue
        row = dict(zip(COLUMNS, cells, strict=True))
        path = row["file"].strip("`")
        assert path not in rows, f"two ledger rows for {path}"
        rows[path] = row
    return rows


def _shipped_fonts() -> set[str]:
    return {
        str(path.relative_to(REPO))
        for path in PUBLIC.rglob("*")
        if path.is_file() and path.suffix.lower() in FONT_SUFFIXES
    }


def test_ofl_is_permitted_and_passes_the_licence_check():
    assert "OFL-1.1" in PERMITTED
    version = SimpleNamespace(
        metadata={"provenance": {"licenceStatus": "confirmed", "licenceId": "OFL-1.1"}}
    )
    assert licence_problem(version) is None


def test_every_shipped_font_has_exactly_one_ledger_row():
    shipped = _shipped_fonts()
    assert shipped, "no font found under react/public"
    assert set(_font_rows()) == shipped


def test_each_font_records_source_creator_date_licence_and_archived_evidence():
    today = datetime.date.today()
    for path, row in _font_rows().items():
        assert re.search(r"https://\S+", row["source"]), f"{path}: no source URL"
        assert re.search(r"https://\S+", row["creator"]), f"{path}: no creator link"
        obtained = re.search(r"\d{4}-\d{2}-\d{2}", row["obtained"])
        assert obtained, f"{path}: no obtained date"
        assert datetime.date.fromisoformat(obtained.group()) <= today
        licence = row["licence"].strip("`")
        assert licence in PERMITTED, f"{path}: {licence} is not permitted"
        evidence = re.findall(r"`(docs/assets/licence-evidence/[^`]+)`", row["evidence"])
        assert evidence, f"{path}: no archived evidence"
        for archived in evidence:
            text = (REPO / archived).read_text()
            assert "SIL OPEN FONT LICENSE Version 1.1" in text, archived


def test_each_font_is_the_file_its_evidence_describes():
    recorded = ARCHIVE.joinpath("README.md").read_text()
    for path in _shipped_fonts():
        digest = hashlib.sha256((REPO / path).read_bytes()).hexdigest()
        assert f"| `{path}`" in recorded, f"{path}: not in the archive's hash table"
        line = next(line for line in recorded.splitlines() if line.startswith(f"| `{path}`"))
        assert digest in line, f"{path}: the file changed since its evidence was archived"
