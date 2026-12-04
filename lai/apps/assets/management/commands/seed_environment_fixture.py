"""Seed the environmental browser-acceptance fixture (local development and e2e only).

    python manage.py seed_environment_fixture [--json]

Generated, original images and two materials stored through the real upload, profile, publish
and authoring path. Refuses on S3 storage, with DEBUG off or a remote database. Re-running changes
nothing. See apps/assets/environment_fixture.py.
"""

import json

from django.core.management.base import BaseCommand, CommandError

from apps.assets import environment_fixture
from apps.assets.model_packs import PackRefused


class Command(BaseCommand):
    help = "Store the environmental test fixture (textures and materials) for local acceptance."

    def add_arguments(self, parser):
        parser.add_argument("--json", action="store_true", dest="as_json")

    def handle(self, *args, **options):
        try:
            report = environment_fixture.seed()
        except PackRefused as refused:
            raise CommandError(str(refused)) from None
        if options["as_json"]:
            self.stdout.write(
                json.dumps({"images": report.images, "materials": report.materials}, indent=2)
            )
            return
        for item in report.images:
            self.stdout.write(f"  {item['asset']} v{item['version']} {item['status']}")
        for item in report.materials:
            self.stdout.write(f"  {item['asset']}: {item['state']}")
