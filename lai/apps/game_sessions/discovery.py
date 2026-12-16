"""Read models for native selection screens (LAI-ANDROID-API-001): home, regions, adventures.

No writes and no rules of their own. Everything is derived from the canonical rows: published
`regions.WorldRegion` under active catalog `Location` and `World`, active catalog `Adventure`
and `Quest`, and the requesting child's own sessions, world changes, inventory and quest
progress (ADR-033: no second catalog, progress or achievement model).

Hierarchy kept as it is (ADR-041 names: Island > Place > 3D Area): World -> Location ->
WorldRegion (at most one 3D Area per Place; the only thing the game runtime can launch) and
Location -> Adventure (step-based, owned by the Place). A region's adventures are its Place's.

Visibility: a region is visible to a child only when it is PUBLISHED, its location and world
are active, and the world supports the child's age band. Adventures and quests are shown only
when active and for the child's age band (CLAUDE.md section 3: never show content merely
because it exists). Draft and retired content is indistinguishable from absent content.
"""

from dataclasses import dataclass

from django.db.models import Q
from django.utils import timezone

from apps.assets.models import VersionStatus
from apps.catalog import authoring
from apps.catalog.models import (
    ART_ASSET_KINDS,
    Adventure,
    AdventureStep,
    AssetStatus,
    ContentAsset,
    LearningObjective,
    Quest,
    World,
)
from apps.core.content_status import ContentStatus
from apps.inventory.models import InventoryItem
from apps.progression.models import WorldChange
from apps.progression.services import world_change_keys
from apps.quests import engine
from apps.quests.models import QuestProgress, QuestStatus
from apps.quests.services import build_context
from apps.regions.models import ChestPresentation, FeaturedArea, WorldRegion
from apps.seasons.availability import SeasonalIndex

from .models import OPEN_STATUSES, AdventureSession, SessionKind, SessionStatus

MAX_REGIONS = 50
MAX_ADVENTURES = 50
MAX_QUESTS = 50
HOME_RECENT = 5
HOME_NEXT = 5


class RegionNotVisible(LookupError):
    """Unknown, unpublished, retired, inactive, or not for this child's age band."""


def _visible_regions():
    regions = WorldRegion.objects.select_related("location__world").filter(
        status=ContentStatus.PUBLISHED, location__active=True, location__world__active=True
    )
    # NP-023: a Place of a WINDOW_ONLY seasonal event is hidden outside its window (never deleted).
    hidden = SeasonalIndex().hidden_place_ids()
    return regions.exclude(location_id__in=hidden) if hidden else regions


def _sees(child, region: WorldRegion, change_keys: set[str]) -> bool:
    """Band, and the Place's `unlockRequirement`: a secret Place's Area stays out of every list
    and lookup until the child unlocks it, as `islands/` leaves the Place out (D1 review B1)."""
    return (
        child.age_band in region.location.world.supported_age_bands
        and region.supports_band(child.age_band)
        and place_unlocked(region.location, change_keys)
    )


def _has_open_session(child, region: WorldRegion) -> bool:
    return AdventureSession.objects.filter(
        child=child, kind=SessionKind.REGION, region_id=region.region_id, status__in=OPEN_STATUSES
    ).exists()


def visible_region(child, region_id: str, *, resuming: bool = False) -> WorldRegion:
    """The region if this child may enter it now; otherwise `RegionNotVisible`.

    The single choke point every route that resolves one 3D Area for a child goes through (its
    adventures, launch tickets and their redemption, its NPCs and audio): deny by default unless
    the band fits and `region_entry_open` holds (Island, Place, prerequisites, seasons), or the
    child already has an open session there (resume is always allowed, owner G1/G2).
    `resuming=True` is for a caller that has itself found the child's open session to resume (a
    launch point's open Adventure): the band still applies, the unlock does not.
    """
    region = _visible_regions().filter(region_id=region_id).first()
    if (
        region is None
        or child.age_band not in region.location.world.supported_age_bands
        or not region.supports_band(child.age_band)
        or not (resuming or region_entry_open(child, region) or _has_open_session(child, region))
    ):
        raise RegionNotVisible
    return region


def visible_regions(child) -> list[WorldRegion]:
    regions = _visible_regions().order_by(
        "location__world__sort_order", "location__sort_order", "region_id"
    )[:MAX_REGIONS]
    change_keys = world_change_keys(child)
    open_ids = set(
        AdventureSession.objects.filter(
            child=child, kind=SessionKind.REGION, status__in=OPEN_STATUSES
        ).values_list("region_id", flat=True)
    )
    # A locked secret Place's Area is left out; an Area with an unmet prerequisite (the Heart) is
    # listed and reported locked (`missing_prerequisites`); an open session is always listed.
    return [r for r in regions if _sees(child, r, change_keys) or r.region_id in open_ids]


@dataclass(frozen=True)
class RegionEntry:
    region: WorldRegion
    status: str  # NOT_STARTED, IN_PROGRESS (an open session), VISITED
    # At least one chest has a published challenge for the child's age band, or (#100) one
    # published puzzle has parameters for it: Firepeak and its Heart have puzzles, no chests.
    playable: bool
    chests_total: int
    chests_opened: int
    open_session: AdventureSession | None
    last_session: AdventureSession | None
    # AP-03: the learning objectives its chests teach this child (published specs, its band).
    objective_codes: tuple[str, ...] = ()
    # LAI-NAV-06: the world changes this Area still needs before a NEW session may start
    # (`REGION_PREREQUISITES`); empty when met or when an open session can be resumed.
    missing_prerequisites: tuple[str, ...] = ()


def has_puzzle_for_band(region: WorldRegion, age_band: str) -> bool:
    """Whether a PUBLISHED puzzle in this 3D Area has published parameters for `age_band` (#100).

    The same rule `play.solve_puzzle` applies: a puzzle without parameters for the band cannot
    be played by that child, so it does not make the Area available.
    """
    return any(
        age_band in (authoring.current_body(puzzle).get("ageBands") or {})
        for puzzle in region.puzzles.filter(status=ContentStatus.PUBLISHED)
    )


def region_entries(child, regions) -> list[RegionEntry]:
    region_ids = [r.region_id for r in regions]
    sessions = AdventureSession.objects.for_child(child).filter(
        kind=SessionKind.REGION, region_id__in=region_ids
    )
    latest: dict[str, AdventureSession] = {}
    open_by_region: dict[str, AdventureSession] = {}
    for session in sessions.order_by("-last_activity_at"):
        latest.setdefault(session.region_id, session)
        if session.status in OPEN_STATUSES:
            open_by_region.setdefault(session.region_id, session)
    changes = set(WorldChange.objects.for_child(child).values_list("location_slug", "change_key"))
    change_keys = world_change_keys(child)
    entries = []
    for region in regions:
        # A puzzle (TR-14) is a challenge on a pedestal, and a replay activity (TR-20) never
        # opens; neither is a chest the child counts.
        chests = list(
            region.chests.exclude(
                presentation__in=[ChestPresentation.PUZZLE, ChestPresentation.REPLAY]
            ).select_related("sprout_challenge", "pathfinder_challenge", "explorer_challenge")
        )
        specs = [
            spec
            for chest in chests
            if (spec := chest.challenge_for(child.age_band)) is not None
            and spec.status == ContentStatus.PUBLISHED
        ]
        playable = (
            bool(specs) or has_puzzle_for_band(region, child.age_band) or is_bundled_area(region)
        )
        opened = sum((region.location.slug, chest.world_change_key) in changes for chest in chests)
        open_session = open_by_region.get(region.region_id)
        last = latest.get(region.region_id)
        status = "IN_PROGRESS" if open_session else ("VISITED" if last else "NOT_STARTED")
        codes = tuple(dict.fromkeys(spec.skill_id for spec in specs))
        entries.append(
            RegionEntry(
                region,
                status,
                playable,
                len(chests),
                opened,
                open_session,
                last,
                codes,
                missing_prerequisites=()
                if open_session
                else missing_region_prerequisites(region, change_keys),
            )
        )
    return entries


@dataclass(frozen=True)
class AdventureEntry:
    adventure: Adventure
    status: str  # AVAILABLE, IN_PROGRESS, COMPLETED
    active_session: AdventureSession | None


def adventure_entries(child, location) -> list[AdventureEntry]:
    adventures = list(
        Adventure.objects.filter(
            location=location, active=True, age_bands__contains=[child.age_band]
        ).order_by("sort_order", "slug")[:MAX_ADVENTURES]
    )
    sessions = AdventureSession.objects.for_child(child).filter(
        kind=SessionKind.ADVENTURE, adventure__in=adventures
    )
    completed = set(
        sessions.filter(status=SessionStatus.COMPLETED).values_list("adventure_id", flat=True)
    )
    active = {s.adventure_id: s for s in sessions.filter(status=SessionStatus.ACTIVE)}
    entries = []
    for adventure in adventures:
        if adventure.pk in active:
            status = "IN_PROGRESS"
        elif adventure.pk in completed:
            status = "COMPLETED"
        else:
            status = "AVAILABLE"
        entries.append(AdventureEntry(adventure, status, active.get(adventure.pk)))
    return entries


@dataclass(frozen=True)
class QuestStatusEntry:
    quest: Quest
    status: str  # LOCKED, AVAILABLE, ACTIVE, COMPLETED
    progress: QuestProgress | None
    # Items the child owns when the entry was read: names COLLECT's next subject (NAV-ENGINE-03b).
    owned_item_ids: frozenset[str] = frozenset()


def quest_status_entries(child, quests) -> list[QuestStatusEntry]:
    """Like `play_state.quest_entries`, but keeps quests whose prerequisites do not hold yet.

    A quest the child has already started is kept whatever its age bands, as
    `play_state.quest_entries` and the client journal do: a band change in the content (OD-38)
    never takes a child's own quest out of view. The parity is for bands only: an inactive quest
    stays hidden here even when started, while `play_state.quest_entries` keeps it. An unstarted
    quest outside the child's band is still hidden, so nothing new is offered."""
    context = build_context(child)
    progress = {row.quest_id: row for row in QuestProgress.objects.for_child(child)}
    entries = []
    for quest in quests:
        row = progress.get(quest.pk)
        if not quest.active or (row is None and child.age_band not in quest.age_bands):
            continue
        if row is not None:
            entries.append(QuestStatusEntry(quest, row.status, row, context.owned_item_ids))
        elif engine.conditions_hold(quest.source.get("prerequisites", []), context):
            entries.append(QuestStatusEntry(quest, "AVAILABLE", None, context.owned_item_ids))
        else:
            entries.append(QuestStatusEntry(quest, "LOCKED", None, context.owned_item_ids))
    return entries


def region_quests(child, region: WorldRegion) -> list[QuestStatusEntry]:
    offered = region.offered_quests.filter(active=True).order_by("slug")[:MAX_QUESTS]
    return quest_status_entries(child, offered)


def child_home(child) -> dict:
    """The home screen summary. Bounded lists; nothing here is a new progress measure."""
    regions = region_entries(child, visible_regions(child))
    sessions = AdventureSession.objects.for_child(child).select_related("adventure")
    last_session = sessions.order_by("-last_activity_at").first()
    last_region = None
    if last_session is not None and last_session.kind == SessionKind.REGION:
        last_region = next(
            (e for e in regions if e.region.region_id == last_session.region_id), None
        )
    completed = sessions.filter(status=SessionStatus.COMPLETED)
    quests = QuestProgress.objects.for_child(child)
    inventory = InventoryItem.objects.for_child(child).select_related("item")
    next_regions = [
        e
        for e in regions
        if e.open_session is None and e.playable and e.chests_opened < e.chests_total
    ][:HOME_NEXT]
    return {
        "child": child,
        "last_region": last_region,
        "resume": [e for e in regions if e.open_session is not None][:HOME_NEXT],
        "next_regions": next_regions,
        # AP-05: the staff-chosen featured 3D Area this child may enter now, or None.
        "featured": featured_area(child, regions),
        "summary": {
            "completed_sessions": completed.count(),
            "world_changes": WorldChange.objects.for_child(child).count(),
            "items": inventory.count(),
            "quests_completed": quests.filter(status=QuestStatus.COMPLETED).count(),
            "quests_active": quests.filter(status=QuestStatus.ACTIVE).count(),
        },
        "recent_items": list(inventory.order_by("-acquired_at")[:HOME_RECENT]),
        "recent_completed": list(completed.order_by("-completed_at")[:HOME_RECENT]),
        "recent_world_changes": list(
            WorldChange.objects.for_child(child).order_by("-created_at")[:HOME_RECENT]
        ),
    }


#: At most this many enabled, in-window records are considered (staff rarely keep more than one).
MAX_FEATURED = 10


def featured_area(child, entries: list[RegionEntry], now=None):
    """The staff-chosen featured 3D Area for this child, as `(FeaturedArea, RegionEntry)`, or None
    (AP-05).

    The first enabled record, in `order`, whose window covers `now` and whose 3D Area this child
    may enter now. Deny by default: the Area must be in `entries` (published, active Place and
    Island, the child's band, an unlocked Place, `visible_regions`), have a challenge or puzzle
    for the band (`playable`), have its prerequisites met, and pass `region_entry_open` (Island
    unlock, seasons), the same rule the region routes apply. An Area the child already has open
    is offered too (a save is never taken away; the dashboard says Continue for it first).
    Anything else is skipped, so locked or unpublished content is never offered.
    """
    now = now or timezone.now()
    by_region = {entry.region.pk: entry for entry in entries}
    slots = (
        FeaturedArea.objects.filter(enabled=True)
        .filter(Q(starts_at__isnull=True) | Q(starts_at__lte=now))
        .filter(Q(ends_at__isnull=True) | Q(ends_at__gt=now))
        .order_by("order", "pk")[:MAX_FEATURED]
    )
    for slot in slots:
        entry = by_region.get(slot.region_id)
        if entry is None:
            continue
        if entry.open_session is not None:
            return slot, entry
        if (
            entry.playable
            and not entry.missing_prerequisites
            and region_entry_open(child, entry.region)
        ):
            return slot, entry
    return None


MAX_ISLANDS = 20
MAX_PLACES = 50

# AP-03 Realm Explorer filters. The four subject areas a child can filter by, in display order,
# and the published `LearningObjective.domain` each one stands for. A Place's subject areas are
# the domains of the objectives it actually teaches this child (its Adventures' steps and its 3D
# Area's chest challenges), so nothing here classifies content by hand. Domains with no subject
# area (executive-function, social-emotional) are simply not filterable. An administrator can
# replace the derived list for an Island or Place with an authored `subjectAreas` (ADR-047).
SUBJECT_AREAS = ("MATH", "READING", "SCIENCE", "CREATIVITY")
DOMAIN_SUBJECT_AREA = {
    "numeracy": "MATH",
    "literacy": "READING",
    "science": "SCIENCE",
    "creativity": "CREATIVITY",
}


@dataclass(frozen=True)
class PlaceEntry:
    place: object  # catalog.Location
    area: RegionEntry | None  # its published 3D Area for this child, if any (at most one)
    adventure_count: int
    explored: bool = False  # the child has started an adventure here or entered its 3D Area
    subject_areas: tuple[str, ...] = ()  # AP-03, in `SUBJECT_AREAS` order
    art_asset_id: str | None = None  # AP-03: a published image, or None (draw the fallback)
    seasonal: dict | None = None  # NP-023: {slug, theme, featured, inWindow} or None
    # Quest-based Places (Firepeak): quests its published 3D Area offers this child's band, and
    # this child's own progress on them. All zero when there is no visible Area (additive).
    quest_count: int = 0
    quests_completed: int = 0
    quests_in_progress: int = 0

    @property
    def completed(self) -> bool:
        return self.quest_count > 0 and self.quests_completed == self.quest_count


@dataclass(frozen=True)
class IslandEntry:
    island: object  # catalog.World
    places: list[PlaceEntry]
    unlocked: bool = True
    locked_hint: str | None = None
    subject_areas: tuple[str, ...] = ()
    art_asset_id: str | None = None
    seasonal: dict | None = None  # NP-023


def place_unlocked(place, change_keys: set[str]) -> bool:
    """A secret Place (its authored `unlockRequirement`) stays hidden until its world change
    exists for this child, matching the harbor map's rule (AP-03)."""
    requirement = (place.source or {}).get("unlockRequirement")
    if not isinstance(requirement, dict):
        return True
    key = requirement.get("changeKey")
    return not isinstance(key, str) or not key or key in change_keys


def place_open_to(child, place) -> bool:
    """Whether a Place-scoped route (its NPCs, their interactions, its audio manifest) may answer
    for `child`: the secret-Place rule `islands/` applies (`place_unlocked`), deny by default
    (LAI-NAV-D1-F1). A locked secret Place answers as an unknown one."""
    return place_unlocked(place, world_change_keys(child))


def island_unlock(island, change_keys: set[str]) -> tuple[bool, str | None]:
    """Whether the child can sail to this Island yet (AP-03).

    The rule is the Island's own `travelRequirement`, as authored (the exported record, or an
    administrator's published edit, ADR-047): open once any one of its world changes exists.
    The home Island and an Island without a rule are always open. The hint is authored copy.
    """
    requirement = (island.source or {}).get("travelRequirement")
    if island.is_home or not isinstance(requirement, dict):
        return True, None
    keys = requirement.get("anyOfChangeKeys")
    if not isinstance(keys, list) or not keys:
        return True, None
    if any(isinstance(key, str) and key in change_keys for key in keys):
        return True, None
    hint = requirement.get("lockedHint")
    return False, hint if isinstance(hint, str) and hint else None


#: A 3D Area a child may only START once another is finished (owner decision 2026-12-06): the
#: Heart of Firepeak opens when Firepeak Volcano's quest is complete. `FIREPEAK_VOLCANO_AWAKENED`
#: is that quest's completion change, written only by Django when it accepts the quest (a
#: server-only protected key), so no client can claim it.
REGION_PREREQUISITES: dict[str, tuple[str, ...]] = {
    "firepeak-heart": ("FIREPEAK_VOLCANO_AWAKENED",),
}


def missing_region_prerequisites(region, change_keys: set[str]) -> tuple[str, ...]:
    """The keys of `REGION_PREREQUISITES` this child does not have yet, in authored order."""
    return tuple(k for k in REGION_PREREQUISITES.get(region.region_id, ()) if k not in change_keys)


def is_bundled_area(region) -> bool:
    """A 3D Area whose world is a bundled client manifest (D1: Bolt's Workshop).

    Its activities live in the manifest, not in Django chests or puzzles, so it is playable for
    every band it serves without one; Django still decides who may enter it (`entry_open`). The
    marker must name the Area itself (`scene.bundledManifest == region_id`).
    """
    scene = region.scene if isinstance(region.scene, dict) else {}
    # Only a manifest named after the Area itself counts: any other value is ignored.
    return scene.get("bundledManifest") == region.region_id


def region_entry_open(child, region) -> bool:
    """`entry_open` for a 3D Area's Place, plus the Area's own prerequisite (LAI-NAV-06)."""
    if missing_region_prerequisites(region, world_change_keys(child)):
        return False
    return entry_open(child, region.location)


def keys_its_story_unlocks(adventure_slug: str) -> set[str]:
    """The completion keys of the stories this Adventure is a chapter of (LAI-NAV-06).

    A story chapter filed under the Place its own story unlocks (the dragon, dino and robot
    chapters, M-SEC-1) must still start: the story is the way in, so that Place's lock does
    not apply to it. Any other lock (the Island, another key) still does."""
    from apps.progression.stories import definitions

    keys = set()
    for story in definitions().values():
        key = (story.get("completionWorldChange") or {}).get("changeKey")
        if not key:
            continue
        for chapter in story.get("chapters", []):
            if any(
                scene.get("kind") == "ADVENTURE" and scene.get("templateSlug") == adventure_slug
                for scene in chapter.get("scenes", [])
            ):
                keys.add(key)
    return keys


def entry_open(child, location, *, island=None, unlocked_by=frozenset()) -> bool:
    """Whether `child` may START something new at this Place (LAI-NAV-06).

    The rules `islands/` applies before it shows the child a Place: the Island is active, for the
    child's age band, not hidden by a seasonal window, and its travel requirement is met
    (`island_unlock`); the Place is active, not hidden by a seasonal window, and its own
    `unlockRequirement` is met (`place_unlocked`). A route or a deep link that skips the map must
    not skip them. Resuming an open session never calls this: a save
    is never taken away. `island` covers an Adventure filed under an Island with no Place.
    """
    keys = world_change_keys(child)
    seasons = SeasonalIndex()
    islands = {w for w in (island, location.world if location is not None else None) if w}
    for world in islands:
        if (
            not world.active
            or child.age_band not in (world.supported_age_bands or [])
            or not seasons.world_visible(world)
            or not island_unlock(world, keys)[0]
        ):
            return False
    if location is None:
        return True
    # A Place locked by a key in `unlocked_by` counts as open (`keys_its_story_unlocks`).
    return (
        location.active
        and seasons.place_visible(location)
        and place_unlocked(location, keys | set(unlocked_by))
    )


def ordered_subject_areas(areas) -> tuple[str, ...]:
    found = set(areas)
    return tuple(area for area in SUBJECT_AREAS if area in found)


def authored_subject_areas(row) -> tuple[str, ...] | None:
    """An administrator's `subjectAreas` for this Island or Place, or None to derive them."""
    value = (row.source or {}).get("subjectAreas")
    if not isinstance(value, list):
        return None
    return ordered_subject_areas(area for area in value if area in SUBJECT_AREAS)


def authored_art(row) -> str | None:
    value = (row.source or {}).get("artAssetId")
    return value if isinstance(value, str) and value else None


def published_art(asset_ids) -> set[str]:
    """The ids that name an active image definition whose default version is published, so the
    child-scoped asset resolver will deliver it (ADR-030, LAI-2200). One query; anything else
    (unknown, retired, draft, a model) is left out and the client draws its fallback."""
    ids = {asset_id for asset_id in asset_ids if asset_id}
    if not ids:
        return set()
    return set(
        ContentAsset.objects.filter(
            asset_id__in=ids,
            status=AssetStatus.ACTIVE,
            kind__in=ART_ASSET_KINDS,
            default_version__status=VersionStatus.PUBLISHED,
        ).values_list("asset_id", flat=True)
    )


def child_islands(child) -> list[IslandEntry]:
    """Island > Place > 3D Area for this child (ADR-041). Inactive Islands and Places, other age
    bands, unpublished 3D Areas and secret Places not yet unlocked are left out; a Place without
    a 3D Area is still listed. Each Island says whether it is open to this child, what it teaches
    and its published picture, if it has one (AP-03)."""
    seasons = SeasonalIndex()
    islands = [
        world
        for world in World.objects.filter(active=True).order_by("sort_order", "slug")[:MAX_ISLANDS]
        if child.age_band in world.supported_age_bands and seasons.world_visible(world)
    ]
    regions = {r.location_id: r for r in visible_regions(child)}
    areas = {e.region.location_id: e for e in region_entries(child, list(regions.values()))}
    # Places the child has started something in: a step adventure there, or its 3D Area.
    adventured = set(
        AdventureSession.objects.for_child(child)
        .filter(adventure__isnull=False)
        .values_list("adventure__location_id", flat=True)
    )
    change_keys = world_change_keys(child)
    visible: list[tuple[object, list]] = []
    for island in islands:
        places = [
            place
            for place in island.locations.filter(active=True).order_by("sort_order", "slug")[
                :MAX_PLACES
            ]
            if place_unlocked(place, change_keys) and seasons.place_visible(place)
        ]
        visible.append((island, places))
    place_ids = [place.pk for _island, places in visible for place in places]
    # What each Place teaches this child: its Adventures' step objectives for the child's band,
    # then its 3D Area's chest challenges. Two queries for every Island together.
    codes: dict[object, list[str]] = {pk: [] for pk in place_ids}
    for location_id, objective_ids in AdventureStep.objects.filter(
        adventure__location_id__in=place_ids,
        adventure__active=True,
        adventure__age_bands__contains=[child.age_band],
    ).values_list("adventure__location_id", "objective_ids"):
        codes[location_id].extend(objective_ids or [])
    for location_id, entry in areas.items():
        if location_id in codes:
            codes[location_id].extend(entry.objective_codes)
    domains = dict(
        LearningObjective.objects.filter(
            code__in={code for found in codes.values() for code in found}
        ).values_list("code", "domain")
    )
    art = published_art(
        authored_art(row) for island, places in visible for row in (island, *places)
    )

    def art_of(row) -> str | None:
        asset_id = authored_art(row)
        return asset_id if asset_id in art else None

    result = []
    for island, island_places in visible:
        places = []
        for place in island_places:
            count = Adventure.objects.filter(
                location=place, active=True, age_bands__contains=[child.age_band]
            ).count()
            area = areas.get(place.pk)
            explored = place.pk in adventured or (area is not None and area.status != "NOT_STARTED")
            subject_areas = authored_subject_areas(place)
            if subject_areas is None:
                subject_areas = ordered_subject_areas(
                    DOMAIN_SUBJECT_AREA.get(domains.get(code, "")) for code in codes[place.pk]
                )
            quests = region_quests(child, area.region) if area is not None else []
            places.append(
                PlaceEntry(
                    place,
                    area,
                    count,
                    explored,
                    subject_areas,
                    art_of(place),
                    seasons.info(place),
                    quest_count=len(quests),
                    quests_completed=sum(q.status == QuestStatus.COMPLETED for q in quests),
                    quests_in_progress=sum(q.status == QuestStatus.ACTIVE for q in quests),
                )
            )
        unlocked, hint = island_unlock(island, change_keys)
        island_areas = authored_subject_areas(island)
        if island_areas is None:
            island_areas = ordered_subject_areas(a for p in places for a in p.subject_areas)
        result.append(
            IslandEntry(
                island, places, unlocked, hint, island_areas, art_of(island), seasons.info(island)
            )
        )
    return result
