"""Import the Treasure Rush environment packs into the asset library (TR-ENV-03).

    python manage.py import_treasure_rush_environment --source /path/to/environment-assets --dry-run
    python manage.py import_treasure_rush_environment --source /path/to/environment-assets
    python manage.py import_treasure_rush_environment --source DIR --category barrels --publish
    python manage.py import_treasure_rush_environment --source DIR --category feather --publish \
        --licence-confirmed --licence-confirmation "Owner, 2026-11-22, Trello #244"
    python manage.py import_treasure_rush_environment --source kenney_survival-kit.zip \
        --category campfire --publish
    python manage.py import_treasure_rush_environment --source light_princess_feather_lowpoly.zip \
        --category feather --publish [--licence-confirmed --licence-confirmation TEXT]

`--source` is a downloaded GLB, a ZIP, or a directory holding them (palms, barrels, logs, mixed);
it is read, never written, and should live outside the repository. Each declared model is found
by its node name, prepared (one model per file, Y-up, grounded, sized, smaller textures),
validated, and stored through the configured asset storage as a VALIDATED version. `--category`
limits the run to `palms`, `barrels`, `logs`, `bushes`, `flowers` or `grass`, `vegetation`
(those three), `campfire` (Kenney's Survival Kit campfire pit, with its default solid
collision profile), or `feather` (the Pirate's Leap feather: CC-BY-4.0 and quarantined, D-LIC-2,
so it is imported for review but never published, whatever the flags), or `tr2-creek`
(the Treasure Rush 2.0 Crocodile Creek models: doubloon, stepping stone, spring lily, pattern pad,
coconut bell, bouncing coconut, checkpoint flag and raft, all CC0 and drawn only, TR2-07);
`rocks`, `ferns` and `coconuts` are refused because none were supplied.

Publishing (`--publish`) is refused outside local development. A pack registered in code with
`licence_confirmed=True` and a recorded owner approval has its versions' licence confirmed by
that declaration (`services.confirm_licence_declared`); every other pack's versions stay
unconfirmed and unpublished until a person holding `assets.confirm_licence` confirms them in
Django Admin (owner decision D-H1 and its review, 2026-12-16). `--licence-confirmed` with
`--licence-confirmation` only records an operator's statement in the provenance as a note: it
confirms nothing and publishes nothing. One statement covers exactly one unconfirmed pack per
run (LAI-07). Every publish goes through
`services.publish_version`, whose licence gate still refuses a quarantined asset, a licence that
is not permitted (CC-BY included) and any missing OD-7 evidence (source URL, creator, licence id,
date obtained, archived evidence), and records why on the version. With S3 storage nothing is
uploaded without `--allow-shared-storage`, and nothing is published (publish in Django Admin).
Re-running is safe: imported models are skipped. The assets are ordinary library assets for any
region. See apps/assets/model_packs.py and docs/ASSET_LIBRARY.md s. 22.
"""

import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from apps.assets.model_packs import (
    CATEGORIES,
    PackRefused,
    check_environment,
    import_pack,
    packs_for,
)


class Command(BaseCommand):
    help = (
        "Prepare, validate and store the Treasure Rush environment models (palms, barrels, logs)."
    )
    #: A subclass fixes the category (the palm command).
    fixed_category: str | None = None

    def add_arguments(self, parser):
        parser.add_argument("--source", required=True, help="A .glb, a .zip, or a directory.")
        if self.fixed_category is None:
            parser.add_argument(
                "--category",
                choices=(*CATEGORIES, "all"),
                help="Import only this group (vegetation = bushes, flowers and grass).",
            )
        parser.add_argument("--dry-run", action="store_true", help="Report only; write nothing.")
        parser.add_argument(
            "--publish",
            action="store_true",
            help="Publish the validated versions (local development only).",
        )
        parser.add_argument(
            "--licence-confirmed",
            action="store_true",
            help=(
                "Record an operator's statement about the licence of the one pack in this run "
                "whose definition is not confirmed, as a provenance note. Needs "
                "--licence-confirmation. It confirms nothing and publishes nothing: the owner "
                "confirms the licence in Django Admin (D-H1)."
            ),
        )
        parser.add_argument(
            "--licence-confirmation",
            default="",
            help=(
                "Who confirmed the licence, when and where (for example 'Owner, 2026-11-22, "
                "Trello #244'). Recorded in the provenance as a note; never a confirmation."
            ),
        )
        parser.add_argument(
            "--allow-shared-storage",
            action="store_true",
            help="Permit uploading when asset storage is S3 (an approved shared environment).",
        )
        parser.add_argument(
            "--json", action="store_true", dest="as_json", help="Print the full JSON report."
        )

    def handle(self, *args, source, dry_run, publish, allow_shared_storage, as_json, **options):
        if dry_run and publish:
            raise CommandError("--dry-run and --publish cannot be combined.")
        category = self.fixed_category or options.get("category")
        try:
            packs = packs_for(category)
            check_environment(
                dry_run=dry_run, publish=publish, allow_shared_storage=allow_shared_storage
            )
            licence_confirmed = options.get("licence_confirmed", False)
            unconfirmed = [pack.pack_id for pack in packs if not pack.licence_confirmed]
            if licence_confirmed and len(unconfirmed) > 1:
                # One confirmation must never cover several licences at once (LAI-07 A6).
                raise CommandError(
                    "--licence-confirmed would cover more than one unconfirmed licence ("
                    + ", ".join(unconfirmed)
                    + "). Run each of those packs on its own with --category."
                )
            if (
                licence_confirmed
                and unconfirmed
                and not (options.get("licence_confirmation") or "").strip()
            ):
                raise CommandError(
                    "--licence-confirmed needs --licence-confirmation: who confirmed the "
                    f"{unconfirmed[0]} licence, when and where."
                )
            path = Path(source).expanduser()
            reports = []
            for pack in packs:
                try:
                    reports.append(
                        import_pack(
                            pack,
                            path,
                            dry_run=dry_run,
                            publish=publish,
                            allow_shared_storage=allow_shared_storage,
                            licence_confirmed=licence_confirmed,
                            licence_confirmation=options.get("licence_confirmation", ""),
                        )
                    )
                except PackRefused as refused:
                    if len(packs) == 1:
                        raise
                    # Importing everything from a folder that holds only some packs is normal.
                    self.stdout.write(f"{pack.title}: skipped ({refused}).")
        except PackRefused as refused:
            raise CommandError(str(refused)) from None
        if as_json:
            self.stdout.write(
                json.dumps([report.as_dict() for report in reports], sort_keys=True, indent=1)
            )
            return
        for report in reports:
            self._summary(report, dry_run=dry_run, publish=publish)

    def _summary(self, report, *, dry_run, publish):
        self.stdout.write(f"== {report.pack} (storage: {report.storage})")
        for src in report.sources:
            self.stdout.write(
                f"Source {src['file']}: {src['sizeBytes']:,} bytes, sha256 {src['sha256']}"
                + ("" if src["matchesKnownDownload"] else " (differs from the recorded download)")
            )
        for item in report.discovered:
            if item["selected"]:
                d = item["dimensions"]
                self.stdout.write(
                    f"  {item['node']} -> {item['asset']}: {item['triangles']} triangles, "
                    f"{d['x']} x {d['y']} x {d['z']} m, {item['sizeBytes']:,} bytes "
                    f"(source {item['sourceSizeBytes']:,})"
                )
            else:
                self.stdout.write(f"  {item['node']}: not imported ({item['reason']})")
        prefix = "Dry run: would import" if dry_run else "Imported"
        self.stdout.write(f"{prefix} {len(report.imported)} model(s).")
        for item in report.imported:
            version = f"v{item['version']}" if item.get("version") else "(new version)"
            self.stdout.write(f"  {item['asset']} {version}")
        self.stdout.write(f"Already imported (skipped): {len(report.skipped)}.")
        for item in report.skipped:
            self.stdout.write(f"  {item['asset']} v{item['version']} ({item['status']})")
        self.stdout.write(f"New definitions: {', '.join(report.created_definitions) or 'none'}.")
        for item in report.collision:
            detail = ", ".join(
                f"{key} {value}" for key, value in item.items() if key not in ("asset", "status")
            )
            self.stdout.write(
                f"Collision profile for {item['asset']}: {item['status']}"
                + (f" ({detail})" if detail else " (an administrator's profile, unchanged)")
            )
        for item in report.refreshed:
            self.stdout.write(
                f"  {'would re-prepare' if dry_run else 're-prepared'} never-published "
                f"{item['asset']} v{item['version']} (stale bytes)"
            )
        if report.provenance_updated:
            self.stdout.write(f"Provenance updated: {', '.join(report.provenance_updated)}.")
        for item in report.licence_record_frozen:
            self.stdout.write(
                f"  {item['asset']} v{item['version']} was published with licence "
                f"{item['versionLicenceStatus']}; the pack is now {item['packLicenceStatus']}. "
                "Published metadata never changes: publish a new version to carry the new record."
            )
        if publish:
            self.stdout.write(f"Published: {len(report.published)}.")
            for item in report.unpublished:
                self.stdout.write(
                    f"  not published: {item['asset']} v{item['version']} ({item['reason']}; "
                    "the owner confirms its licence in Django Admin, Confirm licence (owner))"
                )
        self.stdout.write(f"Unresolved: {len(report.unresolved)}.")
        for item in report.unresolved:
            self.stdout.write(f"  {json.dumps(item, sort_keys=True)}")
        for item in report.ignored_files:
            self.stdout.write(f"  ignored {item['file']}: {item['reason']}")
