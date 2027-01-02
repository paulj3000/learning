"""Author Professor Ticktock as NPC Manager content (NBDE-16 phase 1), DRAFT, create-only.

    python manage.py seed_npc_ticktock             # create missing rows, then validate
    python manage.py seed_npc_ticktock --publish   # ... and publish a release if anything changed

Prerequisites: `load_content`. The character is created DRAFT and a release carries only READY
characters, so publishing does not make it visible: staff promote it in Django Admin when the
owner has decided. Create-only and safe to rerun, exactly like `seed_npc_orion`.
"""

from __future__ import annotations

from django.core.management.base import BaseCommand

from apps.npcs import ticktock_content
from apps.npcs.castle_seed import run_seed_command, seed_castle_npc

COMMAND = "seed_npc_ticktock"


def seed_ticktock() -> list[str]:
    """Create the rows that do not exist yet. Returns what was created."""
    return seed_castle_npc(ticktock_content, COMMAND)


class Command(BaseCommand):
    help = (
        "Author Professor Ticktock as DRAFT NPC Manager content (create-only), "
        "validate, optionally publish."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--publish", action="store_true", help="Publish a release when validation passes."
        )
        parser.add_argument("--notes", default=COMMAND, help="Release notes.")

    def handle(self, *args, publish: bool = False, **options):
        run_seed_command(
            self,
            ticktock_content,
            "Professor Ticktock",
            COMMAND,
            publish=publish,
            notes=options.get("notes") or COMMAND,
        )
