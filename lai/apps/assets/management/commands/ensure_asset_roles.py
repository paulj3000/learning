"""Create or reset the asset library's Django groups (LAI-2200 AM-5, ADR-035).

    python manage.py ensure_asset_roles

Idempotent: each group ends with exactly the permissions listed here, so re-running it after a
release also removes anything granted by hand. Add a staff account to a group on the Admin
accounts page (superusers only). Superusers need no group.

- Asset editors: create definitions, edit their display details, upload versions, delete
  never-published versions, and see everything.
- Asset publishers: everything editors can, plus publish, choose the default, retire, and promote
  a derived artifact into a new unpublished version (`assets.promote_derivedartifact`).

- Asset licence confirmers (owner decision D-H1, review of PR #504): only
  `assets.confirm_licence`, which records that a person checked a version's licence evidence
  (`services.confirm_licence`, the "Confirm licence (owner)" action). This command creates the
  group with that one permission and never adds or removes a member: it is empty until the owner
  adds an account on the Admin accounts page (or grants the permission to one account directly).
  It is not in "Asset editors" or "Asset publishers": a publisher can publish only a version
  someone else with this permission has confirmed, and cannot confirm.

Player avatars (LAI-JMP-01c) are asset configuration: editors may view and configure them
(model, scale, facing, animation map, customization) as drafts; publishers may also make one
available to children, or disable it.
"""

from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

EDITORS = "Asset editors"
PUBLISHERS = "Asset publishers"
LICENCE_CONFIRMERS = "Asset licence confirmers"

EDITOR_PERMISSIONS = (
    "catalog.view_contentasset",
    "catalog.add_contentasset",
    "catalog.change_contentasset",
    "assets.view_assetversion",
    "assets.add_assetversion",
    "assets.change_assetversion",
    "assets.delete_assetversion",
    "avatars.view_playeravatar",
    "avatars.change_playeravatar",
    # Collision profiles change what children meet on their next visit, so editors only read them.
    "assets.view_collisionprofile",
    # Derived artifacts (ADR-066): editors see, review and capture; promotion is a publisher act.
    "assets.view_derivedartifact",
    "assets.review_derivedartifact",
    "assets.capture_derivedartifact",
    # LAI-ENV-02: editors read image profiles (they change what children see, like collision)
    # and may create a material row. Material *content* is drafted and published through ADR-047
    # (`ensure_content_roles`: Content editors / publishers), not granted here.
    "assets.view_imageprofile",
    "assets.view_materialdefinition",
    "assets.add_materialdefinition",
)
PUBLISHER_PERMISSIONS = (
    *EDITOR_PERMISSIONS,
    "assets.publish_assetversion",
    "assets.retire_assetversion",
    "avatars.publish_playeravatar",
    "assets.add_collisionprofile",
    "assets.change_collisionprofile",
    "assets.delete_collisionprofile",
    "assets.promote_derivedartifact",
    "assets.add_imageprofile",
    "assets.change_imageprofile",
    "assets.delete_imageprofile",
    "assets.change_materialdefinition",
)
#: D-H1: owner-assigned only. Never add it to the tuples above.
LICENCE_CONFIRMER_PERMISSIONS = ("assets.confirm_licence",)
ROLES = {
    EDITORS: EDITOR_PERMISSIONS,
    PUBLISHERS: PUBLISHER_PERMISSIONS,
    LICENCE_CONFIRMERS: LICENCE_CONFIRMER_PERMISSIONS,
}


def _permission(name: str) -> Permission:
    app_label, codename = name.split(".")
    try:
        return Permission.objects.get(content_type__app_label=app_label, codename=codename)
    except Permission.DoesNotExist:
        raise CommandError(f"Permission {name} does not exist; run migrate first.") from None


def ensure_asset_roles() -> dict[str, int]:
    counts = {}
    with transaction.atomic():
        for group_name, names in ROLES.items():
            group, _ = Group.objects.get_or_create(name=group_name)
            group.permissions.set([_permission(name) for name in names])
            counts[group_name] = len(names)
    return counts


class Command(BaseCommand):
    help = (
        "Create or reset the Asset editors, Asset publishers and Asset licence confirmers groups "
        "(permissions only; members are never changed)."
    )

    def handle(self, *args, **options):
        for group, count in ensure_asset_roles().items():
            self.stdout.write(f"{group}: {count} permissions")
