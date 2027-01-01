"""Report island slots whose eligibility rule cannot be judged (read only, no flag needed).

manage.py check_island_rules

A published or retired definition with an empty or malformed rule (for example a quest that a
content change removed) makes a parent's quest clear fail closed for children with a selection
in that slot. Run this after a content change. Only slot ids are printed, never a child.
Exit status 1 when any slot is unjudgeable, so it can run in a pipeline.
"""

from django.core.management.base import BaseCommand, CommandError

from apps.personal_island import erasure_rule


class Command(BaseCommand):
    help = "List island slots with an unjudgeable eligibility rule (read only)."

    def handle(self, *args, **options):
        bad = erasure_rule.unjudgeable_slots()
        if not bad:
            self.stdout.write("All island eligibility rules can be judged.")
            return
        for slot_id in bad:
            self.stdout.write(f"unjudgeable: {slot_id}")
        raise CommandError(f"{len(bad)} island slot(s) have an empty or malformed rule.")
