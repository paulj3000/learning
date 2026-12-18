"""cape_validate_drafts management command (CAPE-23).

Validates all DRAFT ContentRevisions and reports results.

Usage:
  python manage.py cape_validate_drafts
  python manage.py cape_validate_drafts --kind adventure
  python manage.py cape_validate_drafts --fail-fast
"""

from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Validate all draft ContentRevisions and report findings."

    def add_arguments(self, parser):
        parser.add_argument(
            "--kind",
            default="",
            help="Filter to a specific content kind (e.g. adventure, npc).",
        )
        parser.add_argument(
            "--fail-fast",
            action="store_true",
            help="Stop after the first revision with errors.",
        )

    def handle(self, *args, **options):
        from apps.catalog.models import ContentRevision, RevisionStatus
        from apps.cape.services.validation import CapeValidationService

        svc = CapeValidationService()
        kind_filter = options["kind"]
        fail_fast = options["fail_fast"]

        qs = ContentRevision.objects.filter(status=RevisionStatus.DRAFT)
        if kind_filter:
            qs = qs.filter(kind=kind_filter)

        total = qs.count()
        self.stdout.write(f"Validating {total} draft revisions...")

        errors_total = 0
        warnings_total = 0
        for revision in qs.order_by("kind", "record_key"):
            result = svc.validate_revision(revision)
            errors_total += len(result.errors)
            warnings_total += len(result.warnings)
            if result.errors:
                self.stdout.write(
                    self.style.ERROR(
                        f"  FAIL  {revision.kind}/{revision.record_key} v{revision.number}"
                    )
                )
                for err in result.errors:
                    self.stdout.write(f"         {err}")
                if fail_fast:
                    self.stdout.write("Stopping (--fail-fast).")
                    return
            elif result.warnings:
                self.stdout.write(
                    self.style.WARNING(
                        f"  WARN  {revision.kind}/{revision.record_key} v{revision.number}"
                    )
                )
            else:
                self.stdout.write(
                    f"  OK    {revision.kind}/{revision.record_key} v{revision.number}"
                )

        summary = f"\n{total} revisions: {errors_total} errors, {warnings_total} warnings."
        if errors_total:
            self.stdout.write(self.style.ERROR(summary))
        elif warnings_total:
            self.stdout.write(self.style.WARNING(summary))
        else:
            self.stdout.write(self.style.SUCCESS(summary))
