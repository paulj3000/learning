from django.urls import path

from .views import IslandResetView, IslandSettingsView, IslandSlotView, IslandSnapshotView

urlpatterns = [
    path(
        "children/<uuid:child_id>/island/",
        IslandSnapshotView.as_view(),
        name="child-island-snapshot",
    ),
    path(
        "children/<uuid:child_id>/island/slots/<slug:slot_id>/",
        IslandSlotView.as_view(),
        name="child-island-slot",
    ),
    path(
        "children/<uuid:child_id>/island/appearance/reset/",
        IslandResetView.as_view(),
        name="child-island-reset",
    ),
    path(
        "children/<uuid:child_id>/island/settings/",
        IslandSettingsView.as_view(),
        name="child-island-settings",
    ),
]
