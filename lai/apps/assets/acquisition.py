"""When and how each declared third-party asset was obtained, and where its evidence is kept
(OD-7 release evidence; manager ruling under OD-20, 2026-12-13; ASSET-LIC-12).

The rules:
- `obtainedOn` is a true acquisition date. It is the download date where the ledger
  (`docs/ASSET_LICENCES.md`) records one (`obtainedOnSource` "ledger-download"). Where the ledger
  records only the day the licence was checked, that date is used and marked approximate
  ("ledger-check"): the file was obtained for that check, but the download was not recorded.
  Git history adds nothing better: each pack was first committed on or after its check date.
- The 2026-12-13 re-verification (OD-20, OD-21) is recorded separately, as the date of the
  archived evidence (`evidenceArchivedOn`). It is never an `obtainedOn`: every asset here was
  obtained earlier, and the re-downloaded files are byte-identical to the declared hashes.
- `licenceEvidenceArchive` is a repository path under `EVIDENCE_ROOT`: the dated capture of the
  asset's own source page, or the licence text from its pack.

Nothing here reads the network or the file system; `tests/test_acquisition_dates.py` checks
every path and capture against the declarations.
"""

from __future__ import annotations

import re

EVIDENCE_ROOT = "docs/assets/licence-evidence"
#: `obtainedOnSource` values.
LEDGER_DOWNLOAD = "ledger-download"  # the ledger records the download: exact
LEDGER_CHECK = "ledger-check"  # only the licence-check date is recorded: approximate
OBTAINED_ON_SOURCES = (LEDGER_DOWNLOAD, LEDGER_CHECK)
#: The OD-20 and OD-21 re-verification: the captures' date (`evidenceArchivedOn`).
REVERIFIED_ON = "2026-12-13"

_POLY_PIZZA = re.compile(r"^https://poly\.pizza/m/(?P<id>[A-Za-z0-9]+)/?$")


def poly_pizza_capture(source_url: str) -> str:
    """The archived capture of a poly.pizza model page (OD-20)."""
    match = _POLY_PIZZA.fullmatch(source_url)
    if match is None:
        raise ValueError("not a poly.pizza model page")
    return f"{EVIDENCE_ROOT}/poly-pizza/{match['id']}.json"


def freesound_capture(sound_id: int) -> str:
    """The archived capture of a Freesound sound page (OD-20)."""
    return f"{EVIDENCE_ROOT}/freesound/{int(sound_id)}.json"


def pack_licence(folder: str, name: str = "License.txt") -> str:
    """A pack's archived licence text (OD-21, ASSET-LIC-06)."""
    return f"{EVIDENCE_ROOT}/{folder}/{name}"


def acquisition_record(
    obtained_on: str, obtained_on_source: str, archive: str, archived_on: str
) -> dict:
    """The provenance keys, only those that are set."""
    return {
        **({"obtainedOn": obtained_on} if obtained_on else {}),
        **({"obtainedOnSource": obtained_on_source} if obtained_on_source else {}),
        **({"licenceEvidenceArchive": archive} if archive else {}),
        **({"evidenceArchivedOn": archived_on} if archived_on else {}),
    }
