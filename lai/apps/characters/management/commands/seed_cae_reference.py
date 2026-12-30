"""Seed the CAE reference humanoids for local or QA gameplay verification.

    python manage.py seed_cae_reference --ada PATH --bo PATH [--clips PATH] [--hat PATH]
        [--rights-record PATH] [--json]

Local development or a QA database on this machine only; refuses S3 storage, DEBUG off or a remote
database. Idempotent. See apps/characters/reference_seed.py.
"""

import json

from django.core.management.base import BaseCommand, CommandError

from apps.assets.model_packs import PackRefused
from apps.characters import reference_seed


class Command(BaseCommand):
    help = "Store Ada and Bo, a rig, parts and appearances for local CAE verification."

    def add_arguments(self, parser):
        parser.add_argument("--ada", required=True, help="Path to Ada's GLB (or glTF).")
        parser.add_argument("--bo", required=True, help="Path to Bo's GLB (or glTF).")
        parser.add_argument("--clips", default=None, help="Path to a shared animation library.")
        parser.add_argument("--hat", default=None, help="Path to a hat mesh (worn on the head).")
        parser.add_argument(
            "--rights-record",
            default="",
            help="Repo-relative path of the archived ownership record (for the licence).",
        )
        parser.add_argument("--json", action="store_true", dest="as_json")

    def handle(self, *args, **options):
        try:
            report = reference_seed.seed(
                options["ada"],
                options["bo"],
                options["rights_record"],
                clips=options["clips"],
                hat=options["hat"],
            )
        except PackRefused as refused:
            raise CommandError(str(refused)) from None
        if options["as_json"]:
            self.stdout.write(json.dumps(report.__dict__, indent=2))
            return
        for item in report.assets:
            self.stdout.write(f"  {item['asset']} v{item['version']} {item['status']}")
        self.stdout.write(f"  rig {report.rig}")
        for line in report.parts + report.appearances + report.linked:
            self.stdout.write(f"  {line}")
