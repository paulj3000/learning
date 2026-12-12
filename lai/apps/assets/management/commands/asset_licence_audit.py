"""Report model and audio versions without a verified, permitted licence (read only; staff).

    python manage.py asset_licence_audit                        # every model and audio version
    python manage.py asset_licence_audit --family model         # one family (repeatable)
    python manage.py asset_licence_audit --status PUBLISHED     # only what players can receive
    python manage.py asset_licence_audit --in-use-only          # only versions in use
    python manage.py asset_licence_audit --declared             # code-declared packs, no database
    python manage.py asset_licence_audit --json                 # machine readable

ASSET-LIC-02 (owner decision D-LIC-3, 2026-12-07). The same rules as `image_licence_audit`
(`apps/assets/licence_audit.py`), plus `quarantined` for an asset on `licences.QUARANTINED`
(ASSET-LIC-01). Each row shows where the version is used, from the dependency registry.
`--declared` reads only `model_packs.PACKS` and `sound_packs.SOUND_PACKS` and is the source of
the inventory in docs/ASSET_LICENSING_REPORT.md. Changes nothing: it writes no row and no object
and does not back-fill. Exit status 0 always; a report is not a failure.
"""

import json as encoder
from collections import Counter

from django.core.management.base import BaseCommand, CommandError

from apps.assets.formats import AUDIO, IMAGE, MODEL
from apps.assets.licence_audit import (
    GATE_REASONS,
    GATED_FAMILIES,
    QUARANTINED_ROW_FAMILY,
    audit_licences,
    count_versions,
    declared_pack_rows,
)
from apps.assets.models import VersionStatus


class Command(BaseCommand):
    help = "Report model and audio versions with no verified, permitted licence, and their use."

    def add_arguments(self, parser):
        parser.add_argument(
            "--family",
            action="append",
            choices=(MODEL, AUDIO, IMAGE),
            help="Limit to a family (repeatable). Default: model and audio.",
        )
        parser.add_argument(
            "--status",
            action="append",
            choices=VersionStatus.values,
            help="Limit to a version status (repeatable). Default: every status.",
        )
        parser.add_argument(
            "--in-use-only", action="store_true", help="List only versions that are in use."
        )
        parser.add_argument(
            "--declared",
            action="store_true",
            help="Report the code-declared model and sound packs instead (no database).",
        )
        parser.add_argument("--json", action="store_true", help="Print one JSON document.")

    def handle(
        self, *args, family=None, status=None, in_use_only=False, declared=False, json=False, **_
    ):
        if declared:
            return self._declared(family, json)
        families = tuple(family or GATED_FAMILIES)
        try:
            total = count_versions(families=families, statuses=status)
            rows = list(audit_licences(families=families, statuses=status))
        except Exception as error:  # noqa: BLE001 - one safe line, no paths or values
            raise CommandError(f"asset licence audit failed ({type(error).__name__}).") from None
        reasons = Counter(row["reason"] for row in rows)
        summary = {
            "families": list(families),
            "versions": total,
            "verified": total - len(rows),
            "flagged": len(rows),
            "in_use": sum(1 for r in rows if r["in_use"]),
            "check_failed": sum(1 for r in rows if r["failed_sources"]),
            "by_reason": {name: reasons.get(name, 0) for name in GATE_REASONS},
        }
        listed = [r for r in rows if r["in_use"]] if in_use_only else rows
        if json:
            self.stdout.write(encoder.dumps({"summary": summary, "versions": listed}, indent=2))
            return
        self.stdout.write(
            f"families: {','.join(families)}  versions: {summary['versions']}  "
            f"verified: {summary['verified']}  flagged: {summary['flagged']}  "
            f"in use: {summary['in_use']}  check failed: {summary['check_failed']}"
        )
        for name, number in summary["by_reason"].items():
            self.stdout.write(f"  {name}: {number}")
        for row in listed:
            licence = row["licence_id"] or "-"
            self.stdout.write(
                f"{row['asset_id']} v{row['version']} {row['status']} {row['format']} "
                f"{row['reason']} licence={licence} status={row['licence_status'] or '-'}"
                + (" [default]" if row["is_default"] else "")
            )
            for usage in row["usages"]:
                flag = "historical" if usage["historical"] else usage["scope"]
                self.stdout.write(f"    [{flag}] {usage['source']}: {usage['label']}")
            for source in row["failed_sources"]:
                self.stdout.write(f"    [check failed] {source}: assume in use")

    def _declared(self, family, json):
        families = set(family or GATED_FAMILIES)
        families.add(QUARANTINED_ROW_FAMILY)  # quarantine applies whatever the family
        rows = [row for row in declared_pack_rows() if row["family"] in families]
        flagged = [row for row in rows if row["reason"] is not None]
        reasons = Counter(row["reason"] for row in flagged)
        summary = {
            "declared": len(rows),
            "flagged": len(flagged),
            "by_reason": {name: reasons.get(name, 0) for name in GATE_REASONS},
        }
        if json:
            self.stdout.write(encoder.dumps({"summary": summary, "declared": flagged}, indent=2))
            return
        self.stdout.write(f"declared: {summary['declared']}  flagged: {summary['flagged']}")
        for name, number in summary["by_reason"].items():
            self.stdout.write(f"  {name}: {number}")
        for row in flagged:
            self.stdout.write(
                f"{row['family']} {row['pack']} {row['asset_id']} {row['reason']} "
                f"licence={row['licence_id'] or '-'} status={row['licence_status'] or '-'}"
                f" used for: {row['used_for'] or '-'}"
            )
