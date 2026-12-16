"""`LAI_DAD_ENABLED` (contract v0 section 6): default off.

Read with `getattr` until the shared "Next-generation engines" settings block exists; DAD adds only
its own line there. Off means no DAD selection is served; the existing director flags
(`LAI_AI_ADVENTURE_*`) keep their own meaning.
"""

from django.conf import settings


def dad_enabled() -> bool:
    return bool(getattr(settings, "LAI_DAD_ENABLED", False))
