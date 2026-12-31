"""Seed the Phase 1 island definitions: local only, dry run by default, off with the flag.

manage.py seed_my_island            # says what it would do
manage.py seed_my_island --apply    # writes (local database host only)
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.personal_island.models import IslandImprovementDefinition
from apps.personal_island.seed import VARIANTS, seed_island

LOCAL_HOSTS = {"", "localhost", "127.0.0.1", "::1", "db", "postgres"}


class Command(BaseCommand):
    help = (
        "Seed the My Living Island template and five landmark definitions. Local only: a database "
        "host of localhost, 127.0.0.1, ::1, db or postgres counts as local (docker-compose names)."
    )

    def add_arguments(self, parser):
        parser.add_argument("--apply", action="store_true", help="Write the rows.")

    def handle(self, *args, **options):
        if not getattr(settings, "LAI_MY_ISLAND_ENABLED", False):
            self.stdout.write("LAI_MY_ISLAND_ENABLED is off: nothing to do.")
            return
        host = str(settings.DATABASES["default"].get("HOST", "") or "")
        if host not in LOCAL_HOSTS:
            raise CommandError("Refusing to seed a non-local database host.")
        wanted = sum(len(v) for v in VARIANTS.values())
        have = IslandImprovementDefinition.objects.count()
        if not options["apply"]:
            self.stdout.write(f"Dry run: {have} of {wanted} definitions exist. Use --apply.")
            return
        self.stdout.write(f"Seeded: {seed_island()}")
