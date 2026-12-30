from django.urls import path

from .views import AvatarCustomizationView, AvatarOptionsView, AvatarSelectionView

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
    path(
        "children/<uuid:child_id>/avatar/customization/",
        AvatarCustomizationView.as_view(),
        name="child-avatar-customization",
    ),
]
