from django.core.management.base import BaseCommand, CommandError

from apps.regions.np2_toy_workshop_publish import publish_np2_toy_workshop
from apps.regions.treasure_rush_publish import PublishRefused


class Command(BaseCommand):
    help = (
        "Validate and publish the seeded The Great Toy Workshop content. Local development only: "
        "refused unless DEBUG is on and the database is on loopback."
    )

    def handle(self, *args, **options):
        try:
            changed = publish_np2_toy_workshop()
        except PublishRefused as refused:
            for problem in refused.problems:
                self.stderr.write(f"- {problem}")
            raise CommandError("The Great Toy Workshop was not published.") from refused
        for label in changed:
            self.stdout.write(f"published {label}")
        self.stdout.write(f"{len(changed)} row(s) published" if changed else "already published")
