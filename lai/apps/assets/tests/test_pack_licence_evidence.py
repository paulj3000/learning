"""OD-21 (owner, 2026-12-12): the Kenney and KayKit packs were downloaded again from their official
sources, their licence files archived, and every shipped file checked against them by hash.

`docs/assets/licence-evidence/README.md` records the result. These tests hold the record, the
archive and the shipped files together, so none of them drifts without the evidence being redone:

1. every file in the archive is listed in the README's hash table with its exact SHA-256, and
   every listed archive file exists (no unlisted evidence, no dangling row);
2. each archived pack licence is the CC0 text;
3. every `kenney-*` and `kaykit-*` model in `react/public/models` is a verified shipped file, and
   its SHA-256 is the verified one: a re-imported or replaced file fails here until re-verified;
4. the Asset Library packs' pinned source digests (`model_packs.py`) are the ones reproduced from
   the downloaded zips;
5. each verified pack archive's SHA-256 is the one the ledger (`docs/ASSET_LICENCES.md`) records.

Read only: no database, no network.
"""

import hashlib
import re
from pathlib import Path

from apps.assets import model_packs

REPO = Path(__file__).resolve().parents[4]
ARCHIVE = REPO / "docs/assets/licence-evidence"
README = ARCHIVE / "README.md"
LEDGER = REPO / "docs/ASSET_LICENCES.md"
MODELS = REPO / "react/public/models"

SHA = re.compile(r"`([0-9a-f]{64})`")
PACK_LICENCES = (
    "kenney-castle-kit/License.txt",
    "kenney-fantasy-town-kit/License.txt",
    "kenney-food-kit/License.txt",
    "kenney-survival-kit/License.txt",
    "kaykit-dungeon-remastered/LICENSE.txt",
)


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _rows(heading: str) -> list[list[str]]:
    """The first table's rows under a README heading, as cells."""
    section = README.read_text().split(heading, 1)[1]
    rows: list[list[str]] = []
    for line in section.splitlines():
        if line.startswith("#") or (rows and not line.startswith("|")):
            break
        if line.startswith("| ") and not line.startswith("|---"):
            rows.append([cell.strip() for cell in line.strip().strip("|").split("|")])
    return rows


def _hash_table() -> dict[str, str]:
    """`### Hashes`: first-cell path (in backticks) -> SHA-256."""
    table = {}
    for cells in _rows("### Hashes")[1:]:
        path = re.match(r"`([^`]+)`", cells[0])
        digest = SHA.search(cells[-1])
        if path and digest:
            table[path.group(1)] = digest.group(1)
    return table


def _shipped_table() -> dict[str, str]:
    """The README's "Shipped files, as verified" table: served file -> SHA-256."""
    section = README.read_text().split("Shipped files, as verified:", 1)[1]
    table = {}
    for line in section.splitlines():
        match = re.match(r"\| `(react/public/models/[^`]+)` \|.*\| `([0-9a-f]{64})` \|$", line)
        if match:
            table[match.group(1)] = match.group(2)
    return table


def _verified_archives() -> list[str]:
    return [SHA.search(cells[2]).group(1) for cells in _rows("## Pack re-verification")[1:]]


def test_every_archived_file_is_listed_with_its_hash():
    hashes = _hash_table()
    archived = {
        path.relative_to(ARCHIVE).as_posix()
        for path in ARCHIVE.rglob("*")
        if path.is_file()
        and path.name not in {"README.md", ".gitattributes"}
        # The OD-20 page captures carry their own hashes (test_source_page_captures.py).
        and path.relative_to(ARCHIVE).parts[0] not in {"poly-pizza", "freesound"}
    }
    listed = {path for path in hashes if not path.startswith(("react/", "kenney_"))}
    assert archived == listed
    for path in archived:
        assert _sha256(ARCHIVE / path) == hashes[path], path


def test_each_pack_licence_is_cc0():
    for path in PACK_LICENCES:
        text = (ARCHIVE / path).read_text()
        assert "License: (Creative Commons Zero, CC0)" in text, path
        assert "creativecommons.org/publicdomain/zero/1.0" in text, path


def test_every_bundled_pack_model_is_verified_and_unchanged():
    shipped = _shipped_table()
    on_disk = {
        path.relative_to(REPO).as_posix()
        for path in MODELS.iterdir()
        if path.name.startswith(("kenney-", "kaykit-"))
    }
    assert on_disk == set(shipped), "a pack model was added or removed without re-verification"
    for path, digest in shipped.items():
        assert _sha256(REPO / path) == digest, f"{path} changed since OD-21 verified it"


def test_asset_library_pack_digests_are_the_reproduced_ones():
    pinned = {
        model.asset_id: model.known_source_sha256
        for pack in (model_packs.KENNEY_CAMPFIRE, model_packs.TR2_BOUNCING_COCONUT)
        for model in pack.models
    }
    assert pinned == {
        "campfire": "42950786baaa0e4b0b70ccf79143c58303f07d8f1d09af12911677443666e213",
        "tr2-bouncing-coconut": "3c6312167676d7c57a2b710b9b4b6bd54febba3fd9b4a6b9f9f1d8754dc86bf1",
    }


def test_the_verified_archives_are_the_ledgers():
    ledger = LEDGER.read_text()
    archives = _verified_archives()
    assert len(archives) == 5
    for digest in archives:
        assert digest[:8] in ledger, f"{digest} is not in the ledger"
