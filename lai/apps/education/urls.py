from django.urls import path

from . import learning_profile_api, views

CHILD = "children/<uuid:child_id>/"

urlpatterns = [
    path(
        f"{CHILD}learning-profile/",
        learning_profile_api.LearningProfileView.as_view(),
        name="learning-profile",
    ),
    path(
        f"{CHILD}learning-profile/preferences/",
        learning_profile_api.LearningPreferencesView.as_view(),
        name="learning-preferences",
    ),
    path(f"{CHILD}skill-progress/", views.SkillProgressView.as_view(), name="skill-progress"),
    path(f"{CHILD}story-artifacts/", views.StoryArtifactListView.as_view(), name="story-artifacts"),
    path(
        f"{CHILD}story-artifacts/written/",
        views.WrittenStoryView.as_view(),
        name="story-artifact-written",
    ),
    path(
        f"{CHILD}story-artifacts/<uuid:artifact_id>/",
        views.StoryArtifactDetailView.as_view(),
        name="story-artifact",
    ),
    path(
        f"{CHILD}next-learning-activity/",
        views.NextLearningActivityView.as_view(),
        name="next-learning-activity",
    ),
    path(
        f"{CHILD}learning-journey/",
        views.LearningJourneyView.as_view(),
        name="learning-journey",
    ),
]
