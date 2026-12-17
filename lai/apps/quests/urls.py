from django.urls import path

from . import views

CHILD = "children/<uuid:child_id>/"

urlpatterns = [
    path(f"{CHILD}quests/", views.QuestListView.as_view(), name="quests"),
    path(f"{CHILD}quests/<slug:quest_slug>/", views.QuestStateView.as_view(), name="quest-state"),
    # QPE-04: server-authoritative objective completion (POST, idempotent)
    path(
        f"{CHILD}quests/<slug:quest_slug>/objectives/<slug:objective_id>/complete/",
        views.CompleteObjectiveView.as_view(),
        name="quest-objective-complete",
    ),
    # QPE-12: centralized quest journal
    path(f"{CHILD}quest-journal/", views.QuestJournalView.as_view(), name="quest-journal"),
]
