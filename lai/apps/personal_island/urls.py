from django.urls import path

from .views import IslandSnapshotView

urlpatterns = [
    path(
        "children/<uuid:child_id>/island/",
        IslandSnapshotView.as_view(),
        name="child-island-snapshot",
    ),
]
