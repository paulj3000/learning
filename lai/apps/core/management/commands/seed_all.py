"""`manage.py seed_all`: every setup step, in dependency order, for a local or new environment.

    python manage.py seed_all                    # what the e2e harness does for local setup
    python manage.py seed_all --dry-run          # list the steps, write nothing
    python manage.py seed_all --publish          # also publish an NPC release
    python manage.py seed_all --only seed-npc-pip --skip seed-npc-quill
    python manage.py seed_all --with dev-scoring-policy
    python manage.py seed_all --seed-only        # leave the regions as DRAFT (no publish_*)

The steps are the one ordered list in `apps/core/seed_registry.py` (see docs/SEED_ALL.md).
Create-only and idempotent: a second run reports every step as unchanged, nothing is overwritten
or deleted. It stops at the first failure with a non-zero exit. Local only unless
`--allow-nonlocal-i-understand` is given. No AWS call, no secret, no child data: the commands it
runs use the fake providers when the settings say so, and their output names rows and keys only.
"""

from __future__ import annotations

import io

from django.conf import settings
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

from apps.core import seed_registry

LOOPBACK = {"127.0.0.1", "localhost", "::1", ""}
RAN, UNCHANGED, SKIPPED, FAILED, NOT_RUN = "ran", "unchanged", "skipped", "failed", "not run"
PARTIAL = "partial"
STORAGE_SETTINGS = ("LAI_ASSET_STORAGE", "LAI_SPEECH_STORAGE", "LAI_CHILD_PHOTO_STORAGE")


def environment_problems() -> list[str]:
    """Why this environment is not a local development database (empty when it is)."""
    problems = []
    if not settings.DEBUG:
        problems.append("DEBUG is off")
    database = settings.DATABASES["default"]
    if str(database.get("HOST") or "") not in LOOPBACK:
        problems.append("the database is not on this machine (loopback)")
    return problems


def hard_refusals() -> list[str]:
    """Reasons seed_all never runs, even with --allow-nonlocal-i-understand."""
    reasons = []
    module = str(getattr(settings, "SETTINGS_MODULE", "") or "")
    if module.rsplit(".", 1)[-1] == "production":
        reasons.append("the production settings module is in use")
    for name in STORAGE_SETTINGS:
        if str(getattr(settings, name, "") or "").strip().lower() == "s3":
            reasons.append(f"{name} is S3 (this command never writes to S3)")
    return reasons


class Command(BaseCommand):
    help = "Run every setup step in dependency order (create-only, idempotent, local by default)."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="List the steps; write nothing.")
        parser.add_argument("--only", nargs="+", default=[], metavar="STEP", help="Run only these.")
        parser.add_argument("--skip", nargs="+", default=[], metavar="STEP", help="Skip these.")
        parser.add_argument(
            "--with", dest="with_", nargs="+", default=[], metavar="STEP", help="Opt-in steps."
        )
        parser.add_argument(
            "--publish",
            action="store_true",
            help="Pass --publish to the NPC Manager steps, so they publish a release.",
        )
        parser.add_argument(
            "--seed-only",
            action="store_true",
            help="Do not run the local region publishers: regions stay DRAFT.",
        )
        parser.add_argument(
            "--allow-nonlocal-i-understand",
            action="store_true",
            help="Run with DEBUG off or against a database that is not on this machine.",
        )

    def handle(self, *args, **options):
        steps = self._select(options)
        problems = environment_problems()
        hard = hard_refusals()
        if hard and not options["dry_run"]:
            raise CommandError(
                "Refusing to seed, and --allow-nonlocal-i-understand does not override it: "
                + " and ".join(hard)
                + "."
            )
        nonlocal_ok = options["allow_nonlocal_i_understand"]
        if problems and not options["dry_run"] and not nonlocal_ok:
            raise CommandError(
                "Refusing to seed: "
                + " and ".join(problems)
                + ". seed_all is for local setup. To seed anyway, add "
                "--allow-nonlocal-i-understand."
            )
        if problems:
            self.stdout.write(
                f"note: {' and '.join(problems)}. The local-only steps "
                "(region publishers, the environment fixture and the CAE reference) will not run."
            )
        results: list[tuple[str, str, str]] = []
        failed = None
        for step in steps:
            if failed is not None:
                results.append((step.name, NOT_RUN, f"after {failed} failed"))
                self.stdout.write(f"{NOT_RUN:>9}  {step.name}  (after {failed} failed)")
                continue
            status, note = self._run(step, options, problems)
            results.append((step.name, status, note))
            self.stdout.write(f"{status:>9}  {step.name}" + (f"  ({note})" if note else ""))
            if status == FAILED:
                failed = step.name
        self._summary(results, options["dry_run"])
        if failed is not None:
            raise CommandError(f"seed_all stopped: step {failed} failed.")

    def _select(self, options) -> list[seed_registry.Step]:
        names = {step.name for step in seed_registry.STEPS}
        opt_ins = {step.opt_in for step in seed_registry.STEPS if step.opt_in}
        for option, known in (("only", names), ("skip", names), ("with_", opt_ins)):
            unknown = sorted(set(options[option]) - known)
            if unknown:
                raise CommandError(f"Unknown name(s): {', '.join(unknown)}. See --dry-run.")
        steps = list(seed_registry.STEPS)
        if options["only"]:
            steps = [s for s in steps if s.name in options["only"]]
        return [s for s in steps if s.name not in options["skip"]]

    def _run(self, step, options, problems) -> tuple[str, str]:
        if step.opt_in and step.opt_in not in options["with_"]:
            return SKIPPED, f"opt-in: --with {step.opt_in}"
        local_only = step.stage in ("publish", "fixture", "reference")
        if local_only and problems:
            return SKIPPED, "local development only"
        if local_only and options["seed_only"] and step.stage == "publish":
            return SKIPPED, "--seed-only"
        args = step.args + (step.publish_args if options["publish"] else ())
        if options["dry_run"]:
            # Nothing is read either: the database may not be migrated yet.
            return SKIPPED, "dry run: would run " + " ".join((step.command, *args))
        if step.groups:
            present = set(Group.objects.filter(name__in=step.groups).values_list("name", flat=True))
            if present == set(step.groups):
                return UNCHANGED, "groups exist; never reset here"
            if present:
                # The command resets every group it owns, so it is not run: that would remove
                # grants made by hand on the groups that exist.
                missing = ", ".join(sorted(set(step.groups) - present))
                return PARTIAL, (
                    f"missing: {missing}. Existing groups kept; run {step.command} yourself "
                    "to create the rest, which also resets all of its groups"
                )
        if step.already_done is not None and step.already_done():
            return UNCHANGED, "already present"
        if step.args_factory is not None:
            args += step.args_factory()
        out, err = io.StringIO(), io.StringIO()
        try:
            call_command(step.command, *args, stdout=out, stderr=err)
        except CommandError as error:
            # The text can name rows and keys, so it is shown only when asked for (-v 2).
            detail = f": {error}" if options["verbosity"] >= 2 else " (run with -v 2 for detail)"
            self.stderr.write(f"{step.name}: CommandError{detail}")
            return FAILED, "command refused or failed"
        except Exception as error:  # noqa: BLE001 - named by type only, never by message
            self.stderr.write(f"{step.name}: {type(error).__name__}")
            return FAILED, type(error).__name__
        text = out.getvalue() + err.getvalue()
        if options["verbosity"] >= 2:
            self.stdout.write(text)
        return (UNCHANGED if step.is_unchanged(text) else RAN), ""

    def _summary(self, results, dry_run: bool) -> None:
        counts = {
            key: sum(1 for _, s, _ in results if s == key)
            for key in (RAN, UNCHANGED, PARTIAL, SKIPPED, FAILED, NOT_RUN)
        }
        label = "dry run" if dry_run else "seed_all"
        self.stdout.write(
            f"{label}: "
            + ", ".join(f"{count} {key}" for key, count in counts.items() if count or key == RAN)
        )
