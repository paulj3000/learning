"""Backfill and repair (GE-109): derive awards from existing child records.

`--dry-run` reports counts (children, facts, skipped erased sources, awards it would record by
currency) and writes nothing. Run it on a copy of local data only.

Idempotent: running it again records nothing new. Writes only scoring tables; existing child
progress (inventory, quests, world, mastery) is read, never changed. Does nothing while scoring
is off or no policy may award (see `policies.awarding_policy`). In a deployed environment a
production backfill is an owner approval (docs/scoring/MIGRATION_PLAN.md).
"""

from django.core.management.base import BaseCommand, CommandError

from apps.scoring import policies, reconcile
from apps.users.services import child_profile_for_system, iter_child_profiles_for_system


class Command(BaseCommand):
    help = "Reconcile scoring awards from existing child records (idempotent)."

    def add_arguments(self, parser):
        parser.add_argument("--child", help="One child profile id. Default: every child.")
        parser.add_argument("--dry-run", action="store_true", help="Count, write nothing.")

    def handle(self, *args, child, dry_run, **options):
        policy = policies.awarding_policy()
        if policy is None:
            raise CommandError("Scoring is off, or no active policy may award. Nothing to do.")
        if child:
            one = child_profile_for_system(child)
            children = [one] if one is not None else []
        else:
            children = iter_child_profiles_for_system()
        total_children = total_new = 0
        facts = skipped = would = 0
        by_currency: dict[str, int] = {}
        for profile in children:
            total_children += 1
            if dry_run:
                report = reconcile.dry_run(profile, policy)
                facts += report.facts
                skipped += report.skipped_erased
                would += report.would_record
                for currency, count in report.by_currency:
                    by_currency[currency] = by_currency.get(currency, 0) + count
                continue
            total_new += len(reconcile.reconcile_child(profile).new_entries)
        # Counts only: never a child id or name (CLAUDE.md section 13).
        if dry_run:
            split = ", ".join(f"{name} {n}" for name, n in sorted(by_currency.items())) or "none"
            self.stdout.write(
                f"Dry run, nothing written. {total_children} children; {facts} facts; "
                f"{skipped} skipped (erased sources); would record {would} award(s) "
                f"under {policy}. By currency: {split}."
            )
            return
        self.stdout.write(
            f"{total_children} children; recorded {total_new} award(s) under {policy}."
        )
