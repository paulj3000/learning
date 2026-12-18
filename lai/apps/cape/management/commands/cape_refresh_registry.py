"""cape_refresh_registry management command (CAPE-03).

Scans all ContentRevisions and creates or updates ContentRegistryEntry
rows so the CAPE workspace reflects the current authoring state.

Usage:
  python manage.py cape_refresh_registry
  python manage.py cape_refresh_registry --dry-run
"""

from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Refresh the CAPE content registry from all ContentRevisions."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Report what would be refreshed without writing.",
        )

    def handle(self, *args, **options):
        from apps.cape.services.registry import RegistryService

        dry_run = options["dry_run"]

        if dry_run:
            from apps.catalog.models import ContentRevision

            count = ContentRevision.objects.count()
            self.stdout.write(f"Would refresh {count} registry entries (dry run).")
            return

        count = RegistryService().refresh_from_catalog()
        self.stdout.write(
            self.style.SUCCESS(f"Refreshed {count} CAPE registry entries.")
        )
