"""Create (and optionally activate) the ADR-099 restricted policy: stars, Learning Points and
mastery milestones only. For local and Owner QA setup, so no shell is needed.

Never stamps the owner's economy approval and never turns the engine on: that stays
`LAI_SCORING_ENABLED` and `policies.record_economy_approval`. Refuses unless the unapproved
flag is on, which only local development and test settings allow (production refuses it), so it
cannot give a deployed environment a usable policy. Idempotent: an already active restricted
policy for the key is left as it is.
"""

from django.core.management.base import BaseCommand, CommandError

from apps.scoring import policies, restricted_policy


class Command(BaseCommand):
    help = "Create (and optionally activate) the restricted scoring policy. Local only."

    def add_arguments(self, parser):
        parser.add_argument("--key", default=policies.DEFAULT_KEY)
        parser.add_argument("--activate", action="store_true")

    def handle(self, *args, key, activate, **options):
        if not policies.unapproved_allowed():
            raise CommandError(
                "Refused: LAI_SCORING_ALLOW_UNAPPROVED is off. This command is for local "
                "development and Owner QA builds only; the owner approves deployed policies."
            )
        current = policies.active_policy(key)
        if current is not None and not restricted_policy.restriction_problems(current):
            self.stdout.write("The restricted policy is already active. Nothing to do.")
            return
        policy = restricted_policy.create_restricted_policy(key)
        if activate:
            policies.activate(policy)
        self.stdout.write(f"{policy} created{' and activated' if activate else ''}.")
        self.stdout.write("Not approved. LAI_SCORING_ENABLED is not changed by this command.")
