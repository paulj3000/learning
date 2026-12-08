"""Publish Bolt's Workshop's 3D Area for local development, like `publish_firepeak_heart`.

Development only (DEBUG on and a loopback database). The Area is checked with the same rules
Django Admin applies (`area_problems`): the Place and Island active, a default spawn point. On a
deployed database an administrator publishes it, once LAI 04's 3D workshop is verified (D1).
"""

from django.db import transaction

from apps.core.content_status import ContentStatus

from .bolts_workshop_seed import REGION_ID
from .models import WorldRegion
from .publishing import area_problems
from .treasure_rush_publish import PublishRefused, assert_development_environment


@transaction.atomic
def publish_bolts_workshop() -> list[str]:
    assert_development_environment()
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
