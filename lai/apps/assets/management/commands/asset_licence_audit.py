"""Report model and audio versions without a verified, permitted licence (read only; staff).

    python manage.py asset_licence_audit                        # every model and audio version
    python manage.py asset_licence_audit --family model         # one family (repeatable)
    python manage.py asset_licence_audit --status PUBLISHED     # only what players can receive
    python manage.py asset_licence_audit --in-use-only          # only versions in use
    python manage.py asset_licence_audit --declared             # code-declared packs, no database
    python manage.py asset_licence_audit --json                 # machine readable
    python manage.py asset_licence_audit --declared --release-evidence   # OD-7 release check
    python manage.py asset_licence_audit --declared --release-evidence --as-of 2027-01-15 --json

`--release-evidence` (OD-7, owner answer to D20, 2026-12-12) lists every row whose OD-7 release
evidence is incomplete (`no_archived_evidence`: source URL, creator, licence id, date obtained or
archived evidence missing), as well as the licence findings. It is the release runbook's manual
check and is report only: the exit status stays 0, and no CI job or release blocks on it.
It is deterministic: rows come in declaration order (`--declared`) or creation order (database),
and the one input that is not code or data, the date a future `obtainedOn` is judged against, is
`--as-of` (default today) and is printed. So the same commit, data and `--as-of` give
byte-identical output, which the release approval records (`docs/platform/DJANGO_EC2_DEPLOYMENT.md`,
A8).

ASSET-LIC-02 (owner decision D-LIC-3, 2026-12-07). The same rules as `image_licence_audit`
(`apps/assets/licence_audit.py`), plus `quarantined` for an asset on `licences.QUARANTINED`
(ASSET-LIC-01). Each row shows where the version is used, from the dependency registry.
`--declared` reads only `model_packs.PACKS` and `sound_packs.SOUND_PACKS` and is the source of
the inventory in docs/ASSET_LICENSING_REPORT.md. Changes nothing: it writes no row and no object
and does not back-fill. Exit status 0 always; a report is not a failure.
"""

import datetime
import json as encoder
from collections import Counter

from django.core.management.base import BaseCommand, CommandError

from apps.assets.formats import AUDIO, IMAGE, MODEL
from apps.assets.licence_audit import (
    EVIDENCE_REASON,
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
        parser.add_argument(
            "--release-evidence",
            action="store_true",
            help="Also list rows whose OD-7 release evidence is incomplete (report only).",
        )
        parser.add_argument(
            "--as-of",
            metavar="YYYY-MM-DD",
            help="With --release-evidence: the date a future obtainedOn is judged against "
            "(default today). Name it to make a release check reproducible.",
        )
        parser.add_argument("--json", action="store_true", help="Print one JSON document.")

    def handle(
        self,
        *args,
        family=None,
        status=None,
        in_use_only=False,
        declared=False,
        release_evidence=False,
        as_of=None,
        json=False,
        **_,
    ):
        try:
            as_of = datetime.date.fromisoformat(as_of) if as_of else datetime.date.today()
        except ValueError:
            raise CommandError("--as-of must be a date, YYYY-MM-DD.") from None
        if declared:
            return self._declared(family, json, release_evidence, as_of)
        families = tuple(family or GATED_FAMILIES)
        try:
            total = count_versions(families=families, statuses=status)
            rows = list(
                audit_licences(
                    families=families,
                    statuses=status,
                    include_evidence=release_evidence,
                    as_of=as_of,
                )
            )
        except Exception as error:  # noqa: BLE001 - one safe line, no paths or values
            raise CommandError(f"asset licence audit failed ({type(error).__name__}).") from None
        licence_rows = [r for r in rows if r["reason"] is not None]
        reasons = Counter(row["reason"] for row in licence_rows)
        summary = {
            "families": list(families),
            "versions": total,
            "verified": total - len(licence_rows),
            "flagged": len(licence_rows),
            "in_use": sum(1 for r in rows if r["in_use"]),
            "check_failed": sum(1 for r in rows if r["failed_sources"]),
            "by_reason": {name: reasons.get(name, 0) for name in GATE_REASONS},
        }
        if release_evidence:
            summary[EVIDENCE_REASON] = sum(1 for r in rows if r["evidence_reason"])
            summary["asOf"] = as_of.isoformat()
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
        if release_evidence:
            self.stdout.write(
                f"  {EVIDENCE_REASON}: {summary[EVIDENCE_REASON]} (OD-7, report only, "
                f"as of {summary['asOf']})"
            )
        for row in listed:
            licence = row["licence_id"] or "-"
            self.stdout.write(
                f"{row['asset_id']} v{row['version']} {row['status']} {row['format']} "
                f"{row['reason'] or '-'} licence={licence} status={row['licence_status'] or '-'}"
                + (" [default]" if row["is_default"] else "")
                + _evidence(row, release_evidence)
            )
            for usage in row["usages"]:
                flag = "historical" if usage["historical"] else usage["scope"]
                self.stdout.write(f"    [{flag}] {usage['source']}: {usage['label']}")
            for source in row["failed_sources"]:
                self.stdout.write(f"    [check failed] {source}: assume in use")

    def _declared(self, family, json, release_evidence=False, as_of=None):
        families = set(family or GATED_FAMILIES)
        families.add(QUARANTINED_ROW_FAMILY)  # quarantine applies whatever the family
        rows = [row for row in declared_pack_rows(as_of) if row["family"] in families]
        flagged = [row for row in rows if row["reason"] is not None]
        reasons = Counter(row["reason"] for row in flagged)
        summary = {
            "declared": len(rows),
            "flagged": len(flagged),
            "by_reason": {name: reasons.get(name, 0) for name in GATE_REASONS},
        }
        listed = flagged
        if release_evidence:
            summary[EVIDENCE_REASON] = sum(1 for r in rows if r["evidence_reason"])
            summary["asOf"] = as_of.isoformat()
            listed = [r for r in rows if r["reason"] is not None or r["evidence_reason"]]
        if json:
            self.stdout.write(encoder.dumps({"summary": summary, "declared": listed}, indent=2))
            return
        self.stdout.write(f"declared: {summary['declared']}  flagged: {summary['flagged']}")
        for name, number in summary["by_reason"].items():
            self.stdout.write(f"  {name}: {number}")
        if release_evidence:
            self.stdout.write(
                f"  {EVIDENCE_REASON}: {summary[EVIDENCE_REASON]} (OD-7, report only, "
                f"as of {summary['asOf']})"
            )
        for row in listed:
            self.stdout.write(
                f"{row['family']} {row['pack']} {row['asset_id']} {row['reason'] or '-'} "
                f"licence={row['licence_id'] or '-'} status={row['licence_status'] or '-'}"
                f" used for: {row['used_for'] or '-'}" + _evidence(row, release_evidence)
            )


def _evidence(row, release_evidence: bool) -> str:
    """The OD-7 column, only with `--release-evidence`: what evidence is missing."""
    if not release_evidence or not row["evidence_reason"]:
        return ""
    return f" {EVIDENCE_REASON}: missing {','.join(row['evidence_missing'])}"
