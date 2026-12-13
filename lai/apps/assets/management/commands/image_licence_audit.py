"""Report image versions without a verified, permitted licence (read only; staff operation).

    python manage.py image_licence_audit                       # every image version
    python manage.py image_licence_audit --status PUBLISHED    # only what players can receive
    python manage.py image_licence_audit --in-use-only         # what the back-fill must cover
    python manage.py image_licence_audit --json                # machine readable

LAI-ENV-02a (Trello #283; owner decision D-3). Uses the same rules as the D-3 publish gate
(`apps/assets/licences.py`): a licence is verified when `metadata.provenance.licenceStatus` is
`confirmed`, and permitted when its id is on `PERMITTED` (CC0-1.0, OFL-1.1, original or
proprietary). CC-BY and other attribution licences are listed (ADR-028). Each row shows where the
version is used, from the dependency registry. Changes nothing: it writes no row and no object and
does not back-fill (docs/ENVIRONMENT_ASSETS.md, "Legacy licence back-fill runbook"). Exit status 0
always; a report is not a failure.
"""

from collections import Counter

from django.core.management.base import BaseCommand, CommandError

from apps.assets.licence_audit import REASONS, audit_image_licences, count_image_versions
from apps.assets.models import VersionStatus


class Command(BaseCommand):
    help = "Report image versions with no verified, permitted licence, and where each is used."

    def add_arguments(self, parser):
        parser.add_argument(
            "--status",
            action="append",
            choices=VersionStatus.values,
            help="Limit to a version status (repeatable). Default: every status.",
        )
        parser.add_argument(
            "--in-use-only", action="store_true", help="List only versions that are in use."
        )
        parser.add_argument("--json", action="store_true", help="Print one JSON document.")

    def handle(self, *args, status=None, in_use_only=False, json=False, **options):
        try:
            total = count_image_versions(statuses=status)
            rows = list(audit_image_licences(statuses=status))
        except Exception as error:  # noqa: BLE001 - one safe line, no paths or values
            raise CommandError(f"image licence audit failed ({type(error).__name__}).") from None
        reasons = Counter(row["reason"] for row in rows)
        summary = {
            "images": total,
            "verified": total - len(rows),
            "unverified": len(rows),
            "in_use": sum(1 for r in rows if r["in_use"]),
            "environmental": sum(1 for r in rows if r["environmental"]),
            "check_failed": sum(1 for r in rows if r["failed_sources"]),
            "by_reason": {name: reasons.get(name, 0) for name in REASONS},
        }
        listed = [r for r in rows if r["in_use"]] if in_use_only else rows
        if json:
            import json as encoder

            self.stdout.write(encoder.dumps({"summary": summary, "versions": listed}, indent=2))
            return
        self.stdout.write(
            f"images: {summary['images']}  verified: {summary['verified']}  "
            f"unverified: {summary['unverified']}  in use: {summary['in_use']}  "
            f"environmental: {summary['environmental']}  check failed: {summary['check_failed']}"
        )
        for name, number in summary["by_reason"].items():
            self.stdout.write(f"  {name}: {number}")
        for row in listed:
            marks = ["default"] if row["is_default"] else []
            marks += ["environmental"] if row["environmental"] else []
            licence = row["licence_id"] or "-"
            self.stdout.write(
                f"{row['asset_id']} v{row['version']} {row['status']} {row['format']} "
                f"{row['reason']} licence={licence} status={row['licence_status'] or '-'}"
                + (f" [{','.join(marks)}]" if marks else "")
            )
            for usage in row["usages"]:
                flag = "historical" if usage["historical"] else usage["scope"]
                self.stdout.write(f"    [{flag}] {usage['source']}: {usage['label']}")
            for source in row["failed_sources"]:
                self.stdout.write(f"    [check failed] {source}: assume in use")
