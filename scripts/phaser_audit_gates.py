"""Phaser retirement gate totals, derived from the per-world rows of the audit.

docs/engineering/game-engine/phaser-retirement-audit.md section 1 has one row per historical
Phaser world with six gate cells (G1 to G6) and a ``Met`` count. The document stores no totals,
so parallel PRs each edit only their own world's row; this script derives the totals.

Prints the per-gate totals and the completion percentage. Exits non-zero when a row's ``Met``
count disagrees with its ``yes`` cells, or the table does not have exactly eight worlds.
A cell counts as met when it starts with ``yes`` (bold markers ignored).
Standard library only. Run with ``make docs-check`` or ``python3 scripts/phaser_audit_gates.py``.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

AUDIT = Path("docs/engineering/game-engine/phaser-retirement-audit.md")
WORLDS = 8
GATES = 6
ROW = re.compile(r"^\| (\d+) \| ([^|]+?) \|(.*)\|\s*$")


def is_met(cell: str) -> bool:
    return cell.strip().lstrip("*").lower().startswith("yes")


def parse(text: str) -> list[tuple[str, list[bool], int]]:
    section = text.split("## 1.", 1)[1].split("\n## ", 1)[0]
    rows = []
    for line in section.splitlines():
        match = ROW.match(line)
        if not match:
            continue
        cells = [c.strip() for c in match.group(3).split("|")]
        if len(cells) != GATES + 1:
            raise ValueError(f"row {match.group(1)} has {len(cells)} cells, expected {GATES + 1}")
        rows.append((match.group(2).strip(), [is_met(c) for c in cells[:GATES]], int(cells[GATES])))
    return rows


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=Path("."))
    args = parser.parse_args(argv)
    rows = parse((args.root / AUDIT).read_text(encoding="utf-8"))
    errors = []
    if len(rows) != WORLDS:
        errors.append(f"expected {WORLDS} world rows, found {len(rows)}")
    for world, gates, met in rows:
        if sum(gates) != met:
            errors.append(f"{world}: Met says {met} but {sum(gates)} gate cells start with yes")
    totals = [sum(gates[i] for _, gates, _ in rows) for i in range(GATES)]
    met_total = sum(totals)
    possible = WORLDS * GATES
    labels = " ".join(f"G{i + 1}={t}" for i, t in enumerate(totals))
    percent = round(met_total * 100 / possible)
    print(f"Phaser retirement gates: {labels}; {met_total} of {possible} ({percent}%)")
    for error in errors:
        print(f"ERROR: {error}", file=sys.stderr)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
