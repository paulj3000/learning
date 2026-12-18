from django.urls import path

from . import views
from .dad import views as dad_views

CHILD = "children/<uuid:child_id>/"

urlpatterns = [
    path(f"{CHILD}quests/", views.QuestListView.as_view(), name="quests"),
    path(f"{CHILD}quests/<slug:quest_slug>/", views.QuestStateView.as_view(), name="quest-state"),
    # W-6: the Dynamic Adventure Director's next selection (404 while LAI_DAD_ENABLED is off).
    path(f"{CHILD}dad/next/", dad_views.DadNextView.as_view(), name="dad-next"),
]
