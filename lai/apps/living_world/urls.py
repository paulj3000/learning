from django.urls import path

from . import api

app_name = "living_world"

urlpatterns = [
    path("profiles/<slug:realm_slug>/", api.realm_profile, name="realm-profile"),
    path(
        "profiles/<slug:realm_slug>/<slug:location_slug>/",
        api.location_profile,
        name="location-profile",
    ),
]
