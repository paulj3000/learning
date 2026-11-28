"""The child's gameplay settings API (TR2-06, #135; ADR-077; owner decision O-3).

`GET|PATCH /api/v1/children/<child_id>/gameplay-settings/`

Parent-only and child-scoped like every child route (`ChildScopedAPIView`): no token is 401, and
another family's child is the same 404 as a child that does not exist. It is deliberately not on
the child sign-in allowlist (ADR-075, `users.child_session.CHILD_SESSION_ROUTES`) and does not mix
in the game runtime's cookie authenticator, so a child session or a game runtime gets 401: the
parent controls the persistent setting.

The game reads the setting from the region bootstrap it already loads (`platforming_payload`), so
neither the child nor the runtime needs this route. The child's in-game "make jumps easier"
choice is client state for the current visit, never saved, and never easier than
`easiestAllowed`.

Writes are strict: only known fields and values; `easiestAllowed` may not be harder than
`platforming`. Anything else is a 400 and nothing is saved. A GET before any save returns the
defaults without creating a row; `saved` says whether a row exists.
"""

from rest_framework import serializers
from rest_framework.response import Response

from apps.users.scoping import ChildScopedAPIView

from .models import PLATFORMING_ORDER, ChildGameplaySettings, PlatformingSetting


class GameplaySettingsWrite(serializers.Serializer):
    platforming = serializers.ChoiceField(choices=PlatformingSetting.choices, required=False)
    easiestAllowed = serializers.ChoiceField(choices=PlatformingSetting.choices, required=False)

    def to_internal_value(self, data):
        if not isinstance(data, dict):
            raise serializers.ValidationError({"detail": "Expected an object."})
        if set(data) - set(self.fields):
            raise serializers.ValidationError({"detail": "Unknown setting."})
        if not data:
            raise serializers.ValidationError({"detail": "Nothing to change."})
        return super().to_internal_value(data)


def settings_for(child) -> ChildGameplaySettings:
    """The child's saved row, or an unsaved one holding the defaults."""
    return ChildGameplaySettings.objects.for_child(child).first() or ChildGameplaySettings(
        child=child
    )


def platforming_payload(child) -> dict:
    """What the game host passes to the engine (ER-06): the setting and the easiest one the child
    may choose for this visit. Never part of grading, evidence or scoring."""
    row = settings_for(child)
    return {"setting": row.platforming, "easiestAllowed": row.easiest_allowed}


def to_payload(row: ChildGameplaySettings) -> dict:
    return {
        "platforming": row.platforming,
        "easiestAllowed": row.easiest_allowed,
        "saved": not row._state.adding,  # noqa: SLF001
    }


class ChildGameplaySettingsView(ChildScopedAPIView):
    def get(self, request, child_id):
        return Response(to_payload(settings_for(self.child)))

    def patch(self, request, child_id):
        write = GameplaySettingsWrite(data=request.data)
        write.is_valid(raise_exception=True)
        data = write.validated_data
        row = settings_for(self.child)
        platforming = data.get("platforming", row.platforming)
        easiest = data.get("easiestAllowed", row.easiest_allowed)
        if PLATFORMING_ORDER.index(easiest) > PLATFORMING_ORDER.index(platforming):
            raise serializers.ValidationError(
                {"easiestAllowed": ["It cannot be harder than the platforming setting."]}
            )
        row.platforming, row.easiest_allowed = platforming, easiest
        row.save()
        return Response(to_payload(row))
