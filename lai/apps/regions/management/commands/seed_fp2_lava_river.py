from django.core.management.base import BaseCommand, CommandError

from apps.regions.fp2_lava_river_seed import SeedPrerequisiteMissing, seed_fp2_lava_river


class Command(BaseCommand):
    help = (
        "Create the Lava River Crossing 3D Area rows (DRAFT) that do not exist yet. Idempotent. "
        "Run load_content first."
    )

    def handle(self, *args, **options):
        try:
            created = seed_fp2_lava_river()
        except SeedPrerequisiteMissing as error:
            raise CommandError(str(error)) from error
        for line in created:
            self.stdout.write(f"created {line}")
        self.stdout.write(f"{len(created)} row(s) created")
