"""The archived licence evidence a version's `licenceEvidenceArchive` names (owner decision D-H1,
2026-12-16).

`licenceEvidenceArchive` must be a repository path under `acquisition.EVIDENCE_ROOT`
(`docs/assets/licence-evidence/`). `archive_check` resolves it to the file and, when the
archive's README lists the file in its `### Hashes` table, compares the file's SHA-256 with the
listed one. `services.confirm_licence` refuses a missing, outside or mismatched archive and
records the file's SHA-256 in the confirmation; the publish gate (`licence_audit.publish_problem`)
checks the archive again and compares it with that recorded SHA-256.

Where it runs: the directory is `settings.LAI_LICENCE_EVIDENCE_DIR` (default
`<repository>/docs/assets/licence-evidence`). The Django image copies that directory
(`lai/Dockerfile`), so the check runs where staff publish. An archive that is not in that
directory (an object key, a path elsewhere) is refused: there is no other evidence store yet.

The README parser here is the one `tests/test_pack_licence_evidence.py` holds the archive to.
Reads files only; writes nothing; logs nothing.
"""

from __future__ import annotations

import hashlib
import re
from pathlib import Path, PurePosixPath

from django.conf import settings

from .acquisition import EVIDENCE_ROOT

README_NAME = "README.md"
SHA = re.compile(r"`([0-9a-f]{64})`")

#: `archive_check` problem codes (the publish gate's `reason`).
ARCHIVE_NOT_IN_REPOSITORY = "archive_not_in_repository"
ARCHIVE_MISSING = "archive_missing"
ARCHIVE_MISMATCH = "archive_mismatch"
ARCHIVE_CHANGED = "archive_changed"
ARCHIVE_REASONS = (ARCHIVE_NOT_IN_REPOSITORY, ARCHIVE_MISSING, ARCHIVE_MISMATCH, ARCHIVE_CHANGED)


def evidence_dir() -> Path:
    configured = getattr(settings, "LAI_LICENCE_EVIDENCE_DIR", None)
    if configured:
        return Path(configured)
    return Path(settings.BASE_DIR).parent / EVIDENCE_ROOT


def readme_text(root: Path | None = None) -> str:
    path = (root or evidence_dir()) / README_NAME
    return path.read_text() if path.is_file() else ""


def readme_rows(heading: str, text: str | None = None) -> list[list[str]]:
    """The first table's rows under a README heading, as cells (header row included)."""
    text = readme_text() if text is None else text
    if heading not in text:
        return []
    section = text.split(heading, 1)[1]
    rows: list[list[str]] = []
    for line in section.splitlines():
        if line.startswith("#") or (rows and not line.startswith("|")):
            break
        if line.startswith("| ") and not line.startswith("|---"):
            rows.append([cell.strip() for cell in line.strip().strip("|").split("|")])
    return rows


def hash_table(text: str | None = None) -> dict[str, str]:
    """`### Hashes`: first-cell path (in backticks, relative to the archive) -> SHA-256."""
    table = {}
    for cells in readme_rows("### Hashes", text)[1:]:
        path = re.match(r"`([^`]+)`", cells[0])
        digest = SHA.search(cells[-1])
        if path and digest:
            table[path.group(1)] = digest.group(1)
    return table


def _relative(value: str) -> str | None:
    """The archive-relative path of `value`, or None when it is not a plain path under
    `EVIDENCE_ROOT` (absolute, `..`, backslashes, the README itself)."""
    value = (value or "").strip()
    prefix = EVIDENCE_ROOT + "/"
    if not value.startswith(prefix) or "\\" in value:
        return None
    relative = PurePosixPath(value[len(prefix) :])
    if not relative.parts or relative.is_absolute() or ".." in relative.parts:
        return None
    if relative.as_posix() == README_NAME:
        return None
    return relative.as_posix()


def archive_check(value: str, recorded_sha256: str | None = None) -> tuple[str | None, str | None]:
    """`(problem, sha256)`: `problem` is None when `value` names an archived file that exists, whose
    SHA-256 matches the README's hash table where it is listed, and matches `recorded_sha256`
    when one is given (the confirmation's). `sha256` is the file's digest when it was read."""
    relative = _relative(value)
    if relative is None:
        return ARCHIVE_NOT_IN_REPOSITORY, None
    root = evidence_dir()
    path = root / relative
    try:
        if not path.resolve().is_relative_to(root.resolve()) or not path.is_file():
            return ARCHIVE_MISSING, None
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
    except OSError:
        return ARCHIVE_MISSING, None
    listed = hash_table(readme_text(root)).get(relative)
    if listed is not None and listed != digest:
        return ARCHIVE_MISMATCH, digest
    if recorded_sha256 is not None and recorded_sha256 != digest:
        return ARCHIVE_CHANGED, digest
    return None, digest


ARCHIVE_TEXT = {
    ARCHIVE_NOT_IN_REPOSITORY: f"its licence evidence archive is not a file under {EVIDENCE_ROOT}/",
    ARCHIVE_MISSING: "its licence evidence archive file is missing",
    ARCHIVE_MISMATCH: "its licence evidence archive does not match the archive's recorded SHA-256",
    ARCHIVE_CHANGED: "its licence evidence archive changed after the licence was confirmed",
}
