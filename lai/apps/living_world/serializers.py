"""Living World Engine serializers."""

from rest_framework import serializers

from .models import RealmEnvironmentProfile


class RealmEnvironmentProfileSerializer(serializers.ModelSerializer):
    """Full config payload sent to the client."""

    client_config = serializers.SerializerMethodField()

    class Meta:
        model = RealmEnvironmentProfile
        fields = ["realm_slug", "location_slug", "version", "status", "client_config"]

    def get_client_config(self, obj):
        return obj.as_client_config()
