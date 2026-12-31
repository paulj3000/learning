"""Permanently erase one child's scoring record (GE-109). The same function as the parent route.

Removes the ledger entries and projection, and records a tombstone so the erased sources are
never re-derived. Repeating it merges. Needs no policy, so it works while scoring is off. Prints
counts only.

    manage.py scoring_erase_child <child-id> --staff <username> --reason "parent request"
"""

from django.core.management.base import BaseCommand

from apps.scoring import ledger

from ._erasure_common import load_child, require_reason, require_superuser


class Command(BaseCommand):
    help = "Permanently erase a child's scoring record and remember the erased sources."

    def add_arguments(self, parser):
        parser.add_argument("child_id")
        parser.add_argument("--staff", required=True, help="The superuser's admin username.")
        parser.add_argument("--reason", required=True, help="Staff text only: no child details.")

    def handle(self, *args, child_id, staff, reason, **options):
        require_superuser(staff)
        require_reason(reason)
        result = ledger.erase_child_scoring(load_child(child_id))
        self.stdout.write(
            f"Erased {result.entries} entries; {result.sources} sources are now remembered."
        )
