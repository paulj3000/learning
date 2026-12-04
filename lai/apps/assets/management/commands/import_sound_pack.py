"""Store a declared sound pack's prepared files in the Asset Library (TR2-07).

    python manage.py import_sound_pack --pack tr2-creek-sounds --source DIR --dry-run
    python manage.py import_sound_pack --pack tr2-creek-sounds --source DIR --publish   # local
    python manage.py import_sound_pack --pack tr2-creek-sounds --source DIR --allow-shared-storage

`--source` is a directory holding `<asset-id>.mp3` for each declared file, outside the
repository. A file whose SHA-256 differs from the declaration is refused, never uploaded.
`--publish` works only in local development; on a shared environment (S3) nothing is uploaded
without `--allow-shared-storage`, and staff publish in Django Admin. `--only` limits the run to
some asset ids. Re-running is safe. Then `seed_treasure_rush_sound` creates the cues, and staff
publish a sound release. See apps/assets/sound_packs.py.
"""

import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from apps.assets.model_packs import PackRefused
from apps.assets.sound_packs import SOUND_PACKS, import_sound_pack


class Command(BaseCommand):
    help = "Validate and store a declared, licensed sound pack's prepared files."

    def add_arguments(self, parser):
        parser.add_argument("--pack", required=True, choices=sorted(SOUND_PACKS))
        parser.add_argument("--source", required=True, help="Directory of <asset-id>.mp3 files.")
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
        parser.add_argument("--only", nargs="*", default=(), help="Limit to these asset ids.")
        parser.add_argument("--json", action="store_true", dest="as_json")

    def handle(self, *args, **options):
        pack = SOUND_PACKS[options["pack"]]
        unknown = set(options["only"]) - {sound.asset_id for sound in pack.files}
        if unknown:
            raise CommandError(f"Not in {pack.pack_id}: {', '.join(sorted(unknown))}.")
        try:
            report = import_sound_pack(
                pack,
                Path(options["source"]),
                dry_run=options["dry_run"],
                publish=options["publish"],
                allow_shared_storage=options["allow_shared_storage"],
                only=tuple(options["only"]),
            )
        except PackRefused as refused:
            raise CommandError(str(refused)) from None
        if options["as_json"]:
            self.stdout.write(json.dumps(report.as_dict(), indent=2))
            return
        verb = "Would import" if options["dry_run"] else "Imported"
        self.stdout.write(f"== {pack.pack_id} (storage: {report.storage})")
        self.stdout.write(f"{verb} {len(report.imported)} file(s).")
        for item in report.imported:
            self.stdout.write(f"  {item['asset']} -> cue {item['cue']} v{item['version']}")
        self.stdout.write(f"Already imported (skipped): {len(report.skipped)}.")
        self.stdout.write(f"New definitions: {', '.join(report.created_definitions) or 'none'}.")
        self.stdout.write(f"Published: {len(report.published)}.")
        self.stdout.write(f"Unresolved: {len(report.unresolved)}.")
        for item in report.unresolved:
            self.stdout.write(f"  {item['asset']}: {item.get('reason') or item.get('code')}")
        if report.unresolved:
            raise CommandError(f"{len(report.unresolved)} file(s) unresolved.")
