"""Remove a child's whole erasure tombstone (GE-109). All or nothing.

After this the next reconcile re-derives awards from the child's progress. There is no per-source
or partial restore: that is part of D6 item 4a, which the owner has not approved. A parent who
asks for their record to return goes through staff. Prints counts only.

    manage.py scoring_clear_erasure <child-id> --staff <username> --reason "parent request"
"""

from django.core.management.base import BaseCommand

from apps.scoring import erasure

from ._erasure_common import load_child, require_reason, require_superuser


class Command(BaseCommand):
    help = "Clear a child's entire erasure tombstone (no partial restore)."

    def add_arguments(self, parser):
        parser.add_argument("child_id")
        parser.add_argument("--staff", required=True, help="The superuser's admin username.")
        parser.add_argument("--reason", required=True, help="Staff text only: no child details.")

    def handle(self, *args, child_id, staff, reason, **options):
        require_superuser(staff)
        require_reason(reason)
        freed = erasure.clear(load_child(child_id))
        self.stdout.write(f"Cleared the tombstone; {freed} sources can be derived again.")
