"""Child sign-in housekeeping (ADR-075): retry pending pool deletions, purge ended rows.

Run on a schedule (for example hourly) and safe to run at any time:

- every removed sign-in whose child-pool user could not be deleted yet
  (`provider_cleanup_pending`) is retried; Django refuses that sign-in either way (risk R5);
- ended child sessions and remembered devices older than a day, and finished sign-in
  rate-limit windows, are deleted.

Prints counts only: never a login name, child id or any other identifier.
"""

from django.core.management.base import BaseCommand

from apps.users import child_auth


class Command(BaseCommand):
    help = "Retry pending child-pool deletions and purge ended child sessions and rate limits."

    def handle(self, *args, **options):
        finished, pending = child_auth.retry_provider_cleanup()
        purged = child_auth.purge_expired()
        self.stdout.write(
            f"pool cleanup: {finished} finished, {pending} still pending; "
            f"purged: {purged['sessions']} sessions, {purged['devices']} devices, "
            f"{purged['rate_limits']} rate-limit windows"
        )
        if pending:
            # A non-zero exit lets the scheduler alert; the next run retries.
            raise SystemExit(1)
