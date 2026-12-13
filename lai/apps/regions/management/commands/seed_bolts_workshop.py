from django.core.management.base import BaseCommand, CommandError

from apps.regions.bolts_workshop_seed import SeedPrerequisiteMissing, seed_bolts_workshop


class Command(BaseCommand):
    help = (
        "Create Bolt's Workshop's 3D Area row (DRAFT) and its spawn point if they do not exist "
        "yet. Idempotent and create-only. Run load_content first."
    )

    def handle(self, *args, **options):
        try:
            created = seed_bolts_workshop()
        except SeedPrerequisiteMissing as error:
            raise CommandError(str(error)) from error
        for line in created:
            self.stdout.write(f"created {line}")
        self.stdout.write(f"{len(created)} row(s) created")
