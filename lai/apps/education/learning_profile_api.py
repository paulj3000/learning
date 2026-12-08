"""The child's learning profile and its parent controls (LAI-AI-03).

GET    children/{id}/learning-profile/              the derived profile (`learning_profile`)
PATCH  children/{id}/learning-profile/preferences/  the parent changes preferences or the switch
DELETE children/{id}/learning-profile/preferences/  the parent resets them to the defaults

Parent-only and child-scoped (`ChildScopedAPIView`, ADR-022/024): no token is 401, another
family's child is the same 404 as one that does not exist. Like the gameplay settings route it
does not mix in the game runtime's cookie authenticator, so neither the game nor a child writes
here. Evidence and mastery are never written here: the profile is derived from rows the server
graded. Writes are closed: only known fields and values, anything else is a 400 and nothing is
saved. A GET never creates a row; `preferences.saved` says whether one exists.
"""

from rest_framework import serializers
from rest_framework.response import Response

from apps.users.scoping import ChildScopedAPIView

from .learning_profile import build_profile, preferences_body, preferences_for
from .models import LearningPreferences, PreferredModality, SessionPace


class PreferencesWrite(serializers.Serializer):
    adaptiveEnabled = serializers.BooleanField(required=False)
    preferredModality = serializers.ChoiceField(choices=PreferredModality.choices, required=False)
    sessionPace = serializers.ChoiceField(choices=SessionPace.choices, required=False)

    def to_internal_value(self, data):
        if not isinstance(data, dict):
            raise serializers.ValidationError({"detail": "Expected an object."})
        if set(data) - set(self.fields):
            raise serializers.ValidationError({"detail": "Unknown setting."})
        if not data:
            raise serializers.ValidationError({"detail": "Nothing to change."})
        if "adaptiveEnabled" in data and not isinstance(data["adaptiveEnabled"], bool):
            # No "yes"/1 coercion: the switch is a JSON boolean or nothing.
            raise serializers.ValidationError({"adaptiveEnabled": ["Must be true or false."]})
        return super().to_internal_value(data)


_FIELDS = {
    "adaptiveEnabled": "adaptive_enabled",
    "preferredModality": "preferred_modality",
    "sessionPace": "session_pace",
}


class LearningProfileView(ChildScopedAPIView):
    def get(self, request, child_id):
        return Response(build_profile(self.child))


class LearningPreferencesView(ChildScopedAPIView):
    def patch(self, request, child_id):
        write = PreferencesWrite(data=request.data)
        write.is_valid(raise_exception=True)
        row = preferences_for(self.child)
        for key, value in write.validated_data.items():
            setattr(row, _FIELDS[key], value)
        row.save()
        return Response(preferences_body(row))

    def delete(self, request, child_id):
        self.scoped(LearningPreferences.objects.all()).delete()
        return Response(status=204)
