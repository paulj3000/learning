"""Publish Bolt's Workshop's 3D Area for local development, like `publish_firepeak_heart`.

Local development only (DEBUG on and a loopback database), even where the AWS dev bootstrap
flag is set. The Area is checked with the same rules
Django Admin applies (`area_problems`): the Place and Island active, a default spawn point. On a
deployed database an administrator publishes it, once LAI 04's 3D workshop is verified (D1).
"""

from django.conf import settings
from django.db import transaction

from apps.core.content_status import ContentStatus

from .bolts_workshop_seed import REGION_ID
from .models import WorldRegion
from .publishing import area_problems
from .treasure_rush_publish import PublishRefused


def assert_local_database() -> None:
    """DEBUG on and a loopback database. Unlike the Treasure Rush publish, the AWS dev bootstrap
    flag (`LAI_DEV_BOOTSTRAP_PUBLISH`) does not open this: on any deployed database an
    administrator publishes the Area, once LAI 04's 3D workshop is verified (D1 review)."""
    problems = []
    if not settings.DEBUG:
        problems.append("DEBUG is off: this command is for local development only")
    if settings.DATABASES["default"].get("HOST", "") not in settings.LOOPBACK_HOSTS:
        problems.append(
            "the database is not on this machine: this command is for local development only"
        )
    if problems:
        raise PublishRefused(problems)


@transaction.atomic
def publish_bolts_workshop() -> list[str]:
    assert_local_database()
    try:
        region = WorldRegion.objects.select_related("location__world").get(region_id=REGION_ID)
    except WorldRegion.DoesNotExist:
        raise PublishRefused(
            ["no Bolt's Workshop 3D Area: run load_content and seed_bolts_workshop first"]
        ) from None
    problems = area_problems(region)
    if problems:
        raise PublishRefused(problems)
    if region.status == ContentStatus.PUBLISHED:
        return []
    region.status = ContentStatus.PUBLISHED
    region.save()
    return [str(region)]
