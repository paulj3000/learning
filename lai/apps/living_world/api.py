"""Living World Engine API views (LWE-16).

GET /api/v1/living-world/profiles/<realm_slug>/
  Returns the published environment profile for a realm.
  Returns 200 with the profile JSON, or 204 when no published profile exists
  (client falls back to safe defaults).

Authentication: requires a valid Cognito session (parent or child authenticated).
Authorization: deny-by-default; profile data is not child-specific.
"""

from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import PublishingStatus, RealmEnvironmentProfile
from .serializers import RealmEnvironmentProfileSerializer


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def realm_profile(request, realm_slug: str):
    """Return the published environment profile for a realm.

    Returns 204 when no published profile exists; the client uses built-in defaults.
    """
    try:
        profile = RealmEnvironmentProfile.objects.get(
            realm_slug=realm_slug,
            location_slug="",
            status=PublishingStatus.PUBLISHED,
        )
    except RealmEnvironmentProfile.DoesNotExist:
        return Response(status=204)

    return Response(RealmEnvironmentProfileSerializer(profile).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def location_profile(request, realm_slug: str, location_slug: str):
    """Return the published environment profile for a specific location within a realm."""
    try:
        profile = RealmEnvironmentProfile.objects.get(
            realm_slug=realm_slug,
            location_slug=location_slug,
            status=PublishingStatus.PUBLISHED,
        )
    except RealmEnvironmentProfile.DoesNotExist:
        # Fall through to realm-level profile
        try:
            profile = RealmEnvironmentProfile.objects.get(
                realm_slug=realm_slug,
                location_slug="",
                status=PublishingStatus.PUBLISHED,
            )
        except RealmEnvironmentProfile.DoesNotExist:
            return Response(status=204)

    return Response(RealmEnvironmentProfileSerializer(profile).data)
