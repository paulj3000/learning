from django.urls import path

from . import views
from .dad import views as dad_views

CHILD = "children/<uuid:child_id>/"

urlpatterns = [
    path(f"{CHILD}quests/", views.QuestListView.as_view(), name="quests"),
    path(f"{CHILD}quests/<slug:quest_slug>/", views.QuestStateView.as_view(), name="quest-state"),
    # W-6: the Dynamic Adventure Director's next selection (404 while LAI_DAD_ENABLED is off).
    path(f"{CHILD}dad/next/", dad_views.DadNextView.as_view(), name="dad-next"),
    # QPE-04: server-authoritative objective completion (POST, idempotent)
    path(
        f"{CHILD}quests/<slug:quest_slug>/objectives/<slug:objective_id>/complete/",
        views.CompleteObjectiveView.as_view(),
        name="quest-objective-complete",
    ),
    # QPE-12: centralized quest journal
    path(f"{CHILD}quest-journal/", views.QuestJournalView.as_view(), name="quest-journal"),
]
