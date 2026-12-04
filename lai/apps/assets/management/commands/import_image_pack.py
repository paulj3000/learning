"""Store a declared environment image pack in the Asset Library (LAI-ENV, ADR-074).

    python manage.py import_image_pack --pack env-pilot-images --source DIR --dry-run
    python manage.py import_image_pack --pack env-pilot-images --source DIR --publish \\
        [--staff <admin username>]                                            # local only
    python manage.py import_image_pack --pack env-pilot-images --source DIR --allow-shared-storage

`--source` is a directory holding `<asset-id>.webp` for each declared file, outside the
repository. A file whose SHA-256 differs from the declaration is refused, never uploaded. Each
image gets its declared `ImageProfile` as the asset's default (an existing one is kept).
`--publish` works only in local development; on a shared environment (S3) nothing is uploaded
without `--allow-shared-storage`, and staff publish in Django Admin. Materials are drafted (and,
with `--publish`, published) only with `--staff`, an admin account with the content edit and
publish permissions; otherwise staff author them in Django Admin. Re-running is safe. See
apps/assets/image_packs.py.
"""

import json
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from apps.assets.image_packs import IMAGE_PACKS, import_image_pack
from apps.assets.model_packs import PackRefused


class Command(BaseCommand):
    help = "Validate and store a declared, licensed environment image pack."

    def add_arguments(self, parser):
        parser.add_argument("--pack", required=True)
        parser.add_argument("--source", required=True, help="Directory of <asset-id>.webp files.")
        parser.add_argument("--dry-run", action="store_true", help="Report only; write nothing.")
        parser.add_argument(
            "--publish",
            action="store_true",
            help="Publish the stored versions (local development only).",
        )
        parser.add_argument(
            "--allow-shared-storage",
            action="store_true",
            help="Allow uploading to S3 (a shared environment), once the owner approves.",
        )
        parser.add_argument(
            "--staff", default="", help="Admin username that authors the pack's materials."
        )
        parser.add_argument("--only", nargs="*", default=(), help="Limit to these asset ids.")
        parser.add_argument("--json", action="store_true", dest="as_json")

    def handle(self, *args, **options):
        pack = IMAGE_PACKS.get(options["pack"])
        if pack is None:
            choices = ", ".join(sorted(IMAGE_PACKS))
            raise CommandError(f"Unknown pack {options['pack']!r}; choose one of: {choices}.")
        known = {f.asset_id for f in pack.files} | {m.asset_id for m in pack.materials}
        unknown = set(options["only"]) - known
        if unknown:
            raise CommandError(f"Not in {pack.pack_id}: {', '.join(sorted(unknown))}.")
        user = None
        if options["staff"]:
            user = (
                get_user_model()
                .objects.filter(admin_username=options["staff"], is_staff=True, is_active=True)
                .first()
            )
            if user is None:
                raise CommandError(f"No staff account {options['staff']!r}.")
        try:
            report = import_image_pack(
                pack,
                Path(options["source"]),
                dry_run=options["dry_run"],
                publish=options["publish"],
                allow_shared_storage=options["allow_shared_storage"],
                only=tuple(options["only"]),
                user=user,
            )
        except PackRefused as refused:
            raise CommandError(str(refused)) from None
        if options["as_json"]:
            self.stdout.write(json.dumps(report.as_dict(), indent=2))
        else:
            verb = "Would import" if options["dry_run"] else "Imported"
            self.stdout.write(f"== {pack.pack_id} (storage: {report.storage})")
            self.stdout.write(f"{verb} {len(report.imported)} file(s).")
            for item in report.imported:
                self.stdout.write(f"  {item['asset']} ({item['kind']}) v{item['version']}")
            self.stdout.write(f"Already imported (skipped): {len(report.skipped)}.")
            self.stdout.write(
                f"New definitions: {', '.join(report.created_definitions) or 'none'}."
            )
            self.stdout.write(f"Profiles: {len(report.profiles)}.")
            self.stdout.write(f"Published: {len(report.published)}.")
            for item in report.materials:
                self.stdout.write(f"  material {item['asset']}: {item['state']}")
            self.stdout.write(f"Unresolved: {len(report.unresolved)}.")
            for item in report.unresolved:
                self.stdout.write(f"  {item['asset']}: {item.get('reason') or item.get('code')}")
        if report.unresolved:
            raise CommandError(f"{len(report.unresolved)} item(s) unresolved.")
