from django.urls import path

from . import views

CHILD = "children/<uuid:child_id>/analytics/"

urlpatterns = [
    path(
        f"{CHILD}subject-summary/",
        views.SubjectSummaryView.as_view(),
        name="lae-subject-summary",
    ),
    path(
        f"{CHILD}learning-history/",
        views.LearningHistoryView.as_view(),
        name="lae-learning-history",
    ),
    path(f"{CHILD}skill-trends/", views.SkillTrendsView.as_view(), name="lae-skill-trends"),
    path(
        f"{CHILD}recommendations/",
        views.RecommendationsView.as_view(),
        name="lae-recommendations",
    ),
]
