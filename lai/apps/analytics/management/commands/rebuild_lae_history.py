"""Management command: rebuild LAE LearningHistoryEntry rows from SkillEvidence (ADR-095).

Dry-run by default.  Pass --execute to persist.  Bounded by --days (default 90).
Never modifies authoritative SkillEvidence or SkillProgress rows.

Usage (development / CI only):
    manage.py rebuild_lae_history --days 90          # dry run
    manage.py rebuild_lae_history --days 90 --execute # writes to database

Production backfill requires explicit owner authorization.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from django.core.management.base import BaseCommand, CommandError

from apps.analytics import services
from apps.education.models import SkillEvidence
from apps.users import services as user_services


class Command(BaseCommand):
    help = "Rebuild LAE LearningHistoryEntry projections from SkillEvidence (dry-run by default)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--days",
            type=int,
            default=90,
            help="How many UTC days back to rebuild (default 90).",
        )
        parser.add_argument(
            "--execute",
            action="store_true",
            default=False,
            help="Actually write to the database.  Without this flag the command is a dry run.",
        )

    def handle(self, *args, **options):
        days = options["days"]
        execute = options["execute"]
        if days < 1 or days > 3650:
            raise CommandError("--days must be between 1 and 3650.")

        today = datetime.now(UTC).date()
        cutoff = today - timedelta(days=days - 1)

        # Find all children who have SkillEvidence in the window.
        child_ids = set(
            SkillEvidence.objects.filter(observed_at__date__gte=cutoff)
            .values_list("child_id", flat=True)
            .distinct()
        )

        self.stdout.write(
            f"{'DRY RUN: ' if not execute else ''}"
            f"Found {len(child_ids)} child(ren) with evidence since {cutoff}."
        )

        # Collect all unique (child_id, utc_date) pairs.
        pairs: list[tuple] = list(
            SkillEvidence.objects.filter(
                observed_at__date__gte=cutoff,
                child_id__in=child_ids,
            )
            .values_list("child_id", "observed_at__date")
            .distinct()
        )

        prefix = "DRY RUN: " if not execute else ""
        self.stdout.write(f"{prefix}{len(pairs)} (child, day) pairs to rebuild.")

        if not execute:
            self.stdout.write("Dry run complete.  Pass --execute to write.")
            return

        processed = 0
        errors = 0
        children = {
            c.id: c
            for child_id in child_ids
            for c in [user_services.child_profile_for_system(child_id)]
            if c is not None
        }
        for child_id, utc_date in pairs:
            child = children.get(child_id)
            if child is None:
                errors += 1
                continue
            try:
                services.update_history_entry(child, utc_date)
                processed += 1
            except Exception as exc:
                self.stderr.write(f"Error child={child_id} date={utc_date}: {exc}")
                errors += 1

        self.stdout.write(self.style.SUCCESS(f"Rebuilt {processed} entries.  Errors: {errors}."))
