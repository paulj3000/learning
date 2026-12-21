"""Child-scoped session routes. Every route is under a child and served by a child-scoped view,
except the game launch redemption and the game runtime's own routes (LAI-ANDROID-API-001), which
are parent-scoped or game-session-scoped (see `launch_views.py`).

LAI-0601's answers and hints come first: Treasure Rush's lifecycle route
`sessions/<id>/<slug:action>/` would otherwise also match them (an unknown action there is a
409 `invalid_transition`).
"""

from django.urls import path

from . import (
    adventure_ai_views,
    adventure_views,
    castle_views,
    content_views,
    coop_views,
    destination_views,
    discovery_views,
    gameplay_settings,
    launch_views,
    lifecycle_views,
    native_views,
    play_views,
    wse_views,
)
from .views import AdventureStartView, AnswersView, HintsView, StepView

CHILD = "children/<uuid:child_id>/"

urlpatterns = [
    path(
        f"{CHILD}sessions/<uuid:session_id>/answers/", AnswersView.as_view(), name="session-answers"
    ),
    path(f"{CHILD}sessions/<uuid:session_id>/hints/", HintsView.as_view(), name="session-hints"),
    # AMP-03: step-based adventures outside a 3D Area (`adventure_views.py`).
    path(f"{CHILD}sessions/", adventure_views.SessionListView.as_view(), name="child-sessions"),
    path(
        f"{CHILD}adventures/<slug:adventure_slug>/session/",
        adventure_views.AdventureSessionView.as_view(),
        name="adventure-session",
    ),
    # LAI-ADV-LIFECYCLE-01a (ADR-085): the entry gate's state and its choices.
    path(
        f"{CHILD}adventures/<slug:slug>/entry/",
        lifecycle_views.EntryView.as_view(),
        name="adventure-entry",
    ),
    path(
        f"{CHILD}adventures/<slug:slug>/entry/start/",
        lifecycle_views.EntryStartView.as_view(),
        name="adventure-entry-start",
    ),
    path(
        f"{CHILD}adventures/<slug:slug>/entry/continue/",
        lifecycle_views.EntryContinueView.as_view(),
        name="adventure-entry-continue",
    ),
    path(
        f"{CHILD}adventures/<slug:slug>/entry/start-over/",
        lifecycle_views.EntryStartOverView.as_view(),
        name="adventure-entry-start-over",
    ),
    path(
        f"{CHILD}adventures/<slug:slug>/entry/play-again/",
        lifecycle_views.EntryPlayAgainView.as_view(),
        name="adventure-entry-play-again",
    ),
    path(
        f"{CHILD}adventures/<slug:slug>/entry/checkpoint/",
        lifecycle_views.EntryCheckpointView.as_view(),
        name="adventure-entry-checkpoint",
    ),
    path(
        f"{CHILD}adventure-actions/",
        adventure_views.AdventureActionListView.as_view(),
        name="adventure-actions",
    ),
    path(f"{CHILD}availability/", adventure_views.AvailabilityView.as_view(), name="availability"),
    path(f"{CHILD}sessions/<uuid:session_id>/step/", StepView.as_view(), name="session-step"),
    path(
        f"{CHILD}content/adventures/<slug:slug>/start/",
        AdventureStartView.as_view(),
        name="content-adventure-start",
    ),
    path(f"{CHILD}home/", native_views.ChildHomeView.as_view(), name="child-home"),
    path(f"{CHILD}regions/", native_views.RegionListView.as_view(), name="child-regions"),
    path(f"{CHILD}islands/", native_views.IslandListView.as_view(), name="child-islands"),
    # NAV-ENGINE-02a: the one server answer to "may this child open it?" for navigation.
    path(
        f"{CHILD}destinations/",
        destination_views.DestinationAccessView.as_view(),
        name="child-destinations",
    ),
    path(f"{CHILD}inventory/", native_views.InventoryView.as_view(), name="child-inventory"),
    path(f"{CHILD}castle/rooms/", castle_views.CastleRoomsView.as_view(), name="castle-rooms"),
    path(
        f"{CHILD}castle/storybook/", castle_views.StorybookView.as_view(), name="castle-storybook"
    ),
    path(
        f"{CHILD}castle/director/",
        castle_views.CastleDirectorView.as_view(),
        name="castle-director",
    ),
    # LAI-AI-02: the shared AI Adventure Engine (presentation decisions only).
    path(
        f"{CHILD}adventure/director/",
        adventure_ai_views.AdventureDirectorView.as_view(),
        name="adventure-director",
    ),
    path(f"{CHILD}discoveries/", discovery_views.DiscoveriesView.as_view(), name="discoveries"),
    path(f"{CHILD}game-launches/", launch_views.GameLaunchView.as_view(), name="game-launches"),
    path("game-launches/redeem/", launch_views.GameLaunchRedeemView.as_view(), name="game-redeem"),
    path("game-launches/revoke/", launch_views.GameLaunchRevokeView.as_view(), name="game-revoke"),
    path("game-session/", launch_views.GameRuntimeSessionView.as_view(), name="game-session"),
    path("game-session/end/", launch_views.GameRuntimeEndView.as_view(), name="game-session-end"),
    path(
        f"{CHILD}gameplay-settings/",
        gameplay_settings.ChildGameplaySettingsView.as_view(),
        name="gameplay-settings",
    ),
    path(f"{CHILD}regions/<slug:region_id>/", play_views.RegionView.as_view(), name="play-region"),
    path(
        f"{CHILD}regions/<slug:region_id>/launch-points/<slug:launch_id>/start/",
        native_views.LaunchPointStartView.as_view(),
        name="launch-point-start",
    ),
    path(
        f"{CHILD}regions/<slug:region_id>/adventures/",
        native_views.RegionAdventuresView.as_view(),
        name="child-region-adventures",
    ),
    path(
        f"{CHILD}scenes/<slug:scene>/checkpoint/",
        wse_views.SceneCheckpointView.as_view(),
        name="wse-scene-checkpoint",
    ),
    path(
        f"{CHILD}regions/<slug:region_id>/session/",
        play_views.RegionSessionView.as_view(),
        name="play-region-session",
    ),
    path(
        f"{CHILD}sessions/<uuid:session_id>/", play_views.SessionView.as_view(), name="play-session"
    ),
    path(
        f"{CHILD}sessions/<uuid:session_id>/<slug:action>/",
        play_views.SessionActionView.as_view(),
        name="play-session-action",
    ),
    path(
        f"{CHILD}sessions/<uuid:session_id>/chests/<slug:entity_id>/challenge/",
        play_views.ChestChallengeView.as_view(),
        name="play-chest-challenge",
    ),
    path(
        f"{CHILD}sessions/<uuid:session_id>/puzzles/<slug:puzzle_id>/solve/",
        play_views.PuzzleSolveView.as_view(),
        name="play-puzzle-solve",
    ),
    path(
        f"{CHILD}sessions/<uuid:session_id>/pickups/<slug:entity_id>/",
        play_views.PickupView.as_view(),
        name="play-pickup",
    ),
    path(
        f"{CHILD}sessions/<uuid:session_id>/npcs/<slug:entity_id>/talk/",
        play_views.NpcTalkView.as_view(),
        name="play-npc-talk",
    ),
    path(
        f"{CHILD}attempts/<uuid:attempt_id>/answer/",
        play_views.AttemptAnswerView.as_view(),
        name="play-attempt-answer",
    ),
    path(
        f"{CHILD}quests/<slug:quest_id>/accept/",
        play_views.QuestAcceptView.as_view(),
        name="play-quest-accept",
    ),
    path(f"{CHILD}progress/", play_views.ProgressView.as_view(), name="play-progress"),
    # Household co-op (AMP-05, ADR-006): replaces the Amplify CoopSession model and claimCoopSlot.
    path(f"{CHILD}coop-sessions/", coop_views.CoopSessionListView.as_view(), name="coop-sessions"),
    path(
        f"{CHILD}coop-sessions/<uuid:coop_id>/",
        coop_views.CoopSessionView.as_view(),
        name="coop-session",
    ),
    path(
        f"{CHILD}coop-sessions/<uuid:coop_id>/slots/",
        coop_views.CoopSlotView.as_view(),
        name="coop-session-slots",
    ),
    path(
        f"{CHILD}coop-sessions/<uuid:coop_id>/presence/",
        coop_views.CoopPresenceView.as_view(),
        name="coop-session-presence",
    ),
    path(
        f"{CHILD}coop-sessions/<uuid:coop_id>/complete/",
        coop_views.CoopCompleteView.as_view(),
        name="coop-session-complete",
    ),
    # LAI-0503: published content reads (no answers; revision ids in every response)
    path(
        f"{CHILD}content/adventures/",
        content_views.AdventureListView.as_view(),
        name="content-adventures",
    ),
    path(
        f"{CHILD}content/adventures/<slug:slug>/",
        content_views.AdventureDetailView.as_view(),
        name="content-adventure",
    ),
    path(f"{CHILD}content/quests/", content_views.QuestListView.as_view(), name="content-quests"),
    path(
        f"{CHILD}content/quests/<slug:slug>/",
        content_views.QuestDetailView.as_view(),
        name="content-quest",
    ),
    path(f"{CHILD}content/items/", content_views.ItemListView.as_view(), name="content-items"),
    path(
        f"{CHILD}content/reward-rules/",
        content_views.RewardRuleListView.as_view(),
        name="content-reward-rules",
    ),
    path(
        f"{CHILD}content/learning-objectives/",
        content_views.ObjectiveListView.as_view(),
        name="content-learning-objectives",
    ),
    path(f"{CHILD}content/stories/", content_views.StoryListView.as_view(), name="content-stories"),
    path(
        f"{CHILD}content/stories/<slug:slug>/",
        content_views.StoryDetailView.as_view(),
        name="content-story",
    ),
    path(f"{CHILD}content/npcs/", content_views.NpcListView.as_view(), name="content-npcs"),
    path(
        f"{CHILD}content/npcs/<slug:slug>/",
        content_views.NpcDetailView.as_view(),
        name="content-npc",
    ),
]
