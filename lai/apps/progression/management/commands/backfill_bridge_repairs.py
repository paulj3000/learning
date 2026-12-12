"""Record BRIDGE_REPAIRED for children who completed a bridge-repair adventure (LAI-NAV-09, D14).

    manage.py backfill_bridge_repairs                      # dry run: counts only, writes nothing
    manage.py backfill_bridge_repairs --apply              # record, one transaction per child
    manage.py backfill_bridge_repairs --apply --include-legacy-tide-gate
    manage.py backfill_bridge_repairs --rollback           # count what --rollback --apply removes
    manage.py backfill_bridge_repairs --rollback --apply   # remove only rows this back-fill wrote

Evidence and guarantees: `apps/progression/bridge_backfill.py`. Output is counts only (no names or
ids). Running it with --apply against any deployed database needs a separate owner authorization
(D14); without --apply nothing changes.
"""

from django.core.management.base import BaseCommand

from apps.progression.bridge_backfill import backfill_bridge_repairs, rollback_bridge_backfill


class Command(BaseCommand):
    help = "Back-fill BRIDGE_REPAIRED from server-authoritative bridge-repair completions."

    def add_arguments(self, parser):
        parser.add_argument(
            "--apply", action="store_true", help="Write (or remove, with --rollback)."
        )
        parser.add_argument("--dry-run", action="store_true", help="Explicit dry run (default).")
        parser.add_argument(
            "--include-legacy-tide-gate",
            action="store_true",
            help="Also record for Tide Gate completions from before the two-stage mission "
            "(owner decision at --apply time).",
        )
        parser.add_argument(
            "--rollback", action="store_true", help="Remove only the rows this back-fill wrote."
        )

    def handle(self, *args, **options):
        apply = bool(options["apply"]) and not options["dry_run"]
        mode = "APPLY" if apply else "DRY RUN"
        if options["rollback"]:
            count = rollback_bridge_backfill(apply=apply)
            verb = "removed" if apply else "would remove"
            self.stdout.write(f"{mode} rollback: {verb} {count} back-filled row(s)")
            return
        report = backfill_bridge_repairs(
            apply=apply, include_legacy_tide_gate=bool(options["include_legacy_tide_gate"])
        )
        self.stdout.write(f"{mode}: children scanned {report.children_scanned}")
        self.stdout.write(f"already had BRIDGE_REPAIRED at its place: {report.already_had}")
        self.stdout.write(f"key only at another place (unchanged): {report.misplaced_rows}")
        for name, counts in sorted(report.classes.items()):
            note = ""
            if name != "adventure" and not report.include_legacy_tide_gate:
                note = " (reported only: needs --include-legacy-tide-gate)"
            self.stdout.write(
                f"class {name}: eligible {counts.eligible}, recorded {counts.recorded}{note}"
            )
        for slug, count in sorted(report.by_adventure.items()):
            self.stdout.write(f"  eligible via {slug}: {count}")
        self.stdout.write("evidence:")
        for slug, rule in sorted(report.evidence.items()):
            self.stdout.write(f"  {slug}: {rule}")
