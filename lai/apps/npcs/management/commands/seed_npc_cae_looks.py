"""Give Pirate Pip, Keeper Quill and Professor Orion a CAE look (ADR-097), local development only.

    python manage.py seed_npc_cae_looks             # create missing looks and link them
    python manage.py seed_npc_cae_looks --publish   # ... and publish a release if anything changed

Prerequisites: `seed_cae_reference` (Ada and Bo published, ADR-098) and the NPC seeds
(`seed_npc_pip`, `seed_npc_quill`, `seed_npc_orion`). Create-only and safe to rerun: an appearance
is created when its key does not exist, and a variant gets one only while it has none, so a look
staff chose in Django Admin is never replaced. The variants keep their legacy model and clip map,
so with `LAI_CAE_ENABLED` off the NPC release is unchanged (`--publish` then reports `unchanged`).
Releases are global: publishing here also carries every other READY character.
"""

from __future__ import annotations

from django.core.management.base import BaseCommand, CommandError

from apps.npcs.cae_looks import LooksUnavailable, seed_looks
from apps.npcs.publishing import PublishError
from apps.npcs.publishing import publish as publish_release

COMMAND = "seed_npc_cae_looks"


class Command(BaseCommand):
    help = "Give the managed NPCs a CAE look on the reference bodies (create-only, local only)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--publish", action="store_true", help="Publish a release when anything changed."
        )
        parser.add_argument("--notes", default=COMMAND, help="Release notes.")

    def handle(self, *args, publish: bool = False, **options):
        try:
            created = seed_looks()
        except LooksUnavailable as error:
            raise CommandError(str(error)) from error
        if created:
            for line in created:
                self.stdout.write(line)
        else:
            self.stdout.write("CAE looks: every row already exists, nothing to create.")
        if not publish:
            return
        try:
            release = publish_release(None, notes=options.get("notes") or COMMAND)
        except PublishError as error:
            if error.code == "unchanged":
                self.stdout.write("Publish: unchanged (the ACTIVE release already has this).")
                return
            for problem in error.problems:
                self.stdout.write(f"  problem: {problem}")
            raise CommandError(f"Publish refused: {error.code}.") from error
        self.stdout.write(f"Publish: NPC release {release.number} is ACTIVE.")
