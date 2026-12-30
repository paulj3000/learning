from django.urls import path

from .views import AvatarOptionsView, AvatarSelectionView

urlpatterns = [
    path(
        "children/<uuid:child_id>/avatar/options/",
        AvatarOptionsView.as_view(),
        name="child-avatar-options",
    ),
    path(
        "children/<uuid:child_id>/avatar/selection/",
        AvatarSelectionView.as_view(),
        name="child-avatar-selection",
    ),
]
