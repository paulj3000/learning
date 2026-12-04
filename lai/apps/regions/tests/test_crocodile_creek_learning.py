"""Crocodile Creek's learning contract on the real seed (#135 follow-up, #136).

Every test drives the published creek through the play API, as the host does:
- Each commit method (LAND, BOUNCE, BUMP, ACTION or none) grades, records evidence and earns the
  same. The method is stored for analytics only (ADR-076).
- A partial order, an identifier the puzzle does not have, another band's variant and an unknown
  method are refused (400). Nothing is recorded, and none of them is ever a wrong answer.
- A hint lowers only the evidence's support level, never correctness, the world change or reward.
- Replay is practice: no evidence, no mastery, no reward, no ledger change.
- Concurrent duplicate solves record once.
- Progress survives a session restart.
- One child's creek play never shows up for a sibling or another family.
- The platforming setting (motor) never changes the puzzle served (academic).
- Every creek skill is a catalog objective, and the Sprouts content stays developmentally small.
- Treasure Cove progress is untouched by creek play.
"""

import re
import threading
from io import StringIO

import pytest
from django.core.management import call_command
from django.db import connection

from apps.core.content_status import ContentStatus
from apps.education import services as education
from apps.education.models import SkillEvidence, SkillProgress
from apps.game_sessions import play
from apps.game_sessions.models import ChildGameplaySettings, PuzzleAttempt
from apps.game_sessions.serializers import MAX_PUZZLE_HINTS
from apps.inventory.models import GrantedRule, InventoryItem
from apps.progression.models import WorldChange
from apps.regions import crocodile_creek_content as content
from apps.regions import crocodile_creek_layout as layout
from apps.regions.models import AreaPuzzle, WorldRegion
from apps.regions.tests.test_crocodile_creek_play import (
    BANDS,
    PEARL,
    REGION,
    _seed_creek,
    base,
    chest_state,
    keys,
    post,
    right,
    start,
    wrong,
)

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

ROWS = content.puzzle_rows()
STONES, PADS, BELLS = (row[0] for row in ROWS)
METHODS = (None, "LAND", "BOUNCE", "BUMP", "ACTION")


@pytest.fixture(scope="module")
def creek_content(module_content):
    return module_content.seed("crocodile-creek", _seed_creek)


@pytest.fixture
def creek(creek_content, families):
    if not creek_content.has("crocodile-creek"):
        _seed_creek()
    return families


def params(puzzle_id, band="PATHFINDER"):
    row = next(r for r in ROWS if r[0] == puzzle_id)
    return row[1], row[3]["ageBands"][band]


def send(client, child, session, puzzle_id, submission, **options):
    body = {"submission": submission, **{k: v for k, v in options.items() if v is not None}}
    return post(client, f"{base(child)}sessions/{session}/puzzles/{puzzle_id}/solve/", body)


def record(child):
    """Everything a solve can write for a child, in a comparable form."""
    return {
        "attempts": sorted(
            PuzzleAttempt.objects.filter(child=child).values_list(
                "puzzle_key", "attempt_number", "correct", "hints_used"
            )
        ),
        "evidence": sorted(
            SkillEvidence.objects.filter(child=child).values_list(
                "learning_objective_code", "result", "support_level"
            )
        ),
        "changes": keys(child),
        "grants": set(
            GrantedRule.objects.filter(child=child).values_list("rule__rule_id", flat=True)
        ),
        "items": set(
            InventoryItem.objects.filter(child=child).values_list("item__item_id", flat=True)
        ),
    }


def mastery_of(child):
    return sorted(
        SkillProgress.objects.filter(child=child).values_list(
            "learning_objective_code",
            "exposure_count",
            "independent_success_count",
            "supported_success_count",
            "consecutive_independent_correct",
            "recent_level",
        )
    )


def play_course(client, child, *, method=None, band="PATHFINDER", wrong_first=False):
    session = start(client, child)
    outcomes = []
    for puzzle_id, kind, _e, body in ROWS:
        band_params = body["ageBands"][band]
        if wrong_first:
            send(client, child, session, puzzle_id, wrong(kind, band_params), commitMethod=method)
        response = send(
            client, child, session, puzzle_id, right(kind, band_params), commitMethod=method
        )
        assert response.status_code == 200, response.content
        outcomes.append(response.json())
    return session, outcomes


def race(work, count=2):
    barrier = threading.Barrier(count)
    results: list[object] = []

    def run():
        try:
            barrier.wait()
            results.append(work())
        except Exception as error:  # noqa: BLE001 - the race outcome is the assertion
            results.append(error)
        finally:
            connection.close()

    threads = [threading.Thread(target=run) for _ in range(count)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    return results


# --- equivalent routes: the jump and the non-jump route earn the same ------------------------


@pytest.mark.parametrize("method", METHODS)
def test_every_commit_method_earns_exactly_what_the_action_button_earns(creek, api, method):
    """Landing (stones), bouncing (pads), a head bump (bells) and the action button or reed walk
    make one submission shape. Sibling a2 plays with no method; a1 with `method`."""
    client = api(creek.a)
    _, with_method = play_course(client, creek.a1, method=method, wrong_first=True)
    _, plain = play_course(client, creek.a2, wrong_first=True)
    assert [o["correct"] for o in with_method] == [o["correct"] for o in plain] == [True] * 3
    assert record(creek.a1) == record(creek.a2)
    assert PEARL in record(creek.a1)["items"]
    stored = set(
        PuzzleAttempt.objects.filter(child=creek.a1).values_list("commit_method", flat=True)
    )
    assert stored == {method or ""}


def test_a_wrong_order_by_landing_is_graded_exactly_as_a_wrong_order_by_the_panel(creek, api):
    client = api(creek.a)
    kind, band_params = params(STONES)
    for child, method in ((creek.a1, "LAND"), (creek.a2, "ACTION")):
        session = start(client, child)
        body = send(client, child, session, STONES, wrong(kind, band_params), commitMethod=method)
        assert body.json()["correct"] is False
    assert record(creek.a1) == record(creek.a2)
    assert record(creek.a1)["evidence"][0][1] == "INCORRECT"


# --- refused before grading: never a wrong answer, never evidence ----------------------------


def refused_cases():
    kind, band_params = params(STONES)
    variant = band_params["variants"][0]
    answer = variant["answer"]
    return {
        "partial order (two stones of four)": {"variantId": variant["id"], "order": answer[:2]},
        "a stone landed twice": {"variantId": variant["id"], "order": [answer[0], *answer[:-1]]},
        "a decoy or unknown stone": {"variantId": variant["id"], "order": [*answer[:-1], "zz"]},
        "another band's variant": {"variantId": "e1", "order": answer},
        "an unknown variant": {"variantId": "nope", "order": answer},
        "a choice for an order puzzle": {"variantId": variant["id"], "choice": answer[0]},
        "extra fields": {"variantId": variant["id"], "order": answer, "correct": True},
        "not an object": answer,
    }


@pytest.mark.parametrize("case", list(refused_cases()))
def test_an_invalid_gameplay_target_is_refused_and_recorded_nowhere(creek, api, case):
    child = creek.a1
    client = api(creek.a)
    session = start(client, child)
    response = send(client, child, session, STONES, refused_cases()[case], commitMethod="LAND")
    assert response.status_code == 400, response.content
    # The serializer or the grader refuses it, before anything is graded or stored.
    assert response.json()["error"]["code"] in {"invalid_submission", "validation_error"}
    assert record(child) == record(creek.b1)  # nothing at all, as for a child who never played
    # The stones still take a full, right order afterwards, as the first try.
    kind, band_params = params(STONES)
    ok = send(client, child, session, STONES, right(kind, band_params)).json()
    assert ok["correct"] is True
    assert SkillEvidence.objects.get(child=child).support_level == 0


@pytest.mark.parametrize("method", ["land", "JUMP", "FALL", "RECOVER", ""])
def test_an_unknown_commit_method_is_refused(creek, api, method):
    child = creek.a1
    client = api(creek.a)
    session = start(client, child)
    kind, band_params = params(STONES)
    response = send(client, child, session, STONES, right(kind, band_params), commitMethod=method)
    assert response.status_code == 400
    assert not PuzzleAttempt.objects.filter(child=child).exists()


def test_an_unknown_puzzle_or_another_areas_puzzle_is_404(creek, api, treasure):
    child = creek.a1
    client = api(creek.a)
    session = start(client, child)
    kind, band_params = params(STONES)
    for puzzle_id in ("cc-no-such-puzzle", "cove-crocodile-creek"):
        response = send(client, child, session, puzzle_id, right(kind, band_params))
        assert response.status_code == 404, (puzzle_id, response.content)
    assert record(child)["attempts"] == []


# --- hints: support only --------------------------------------------------------------------


@pytest.mark.parametrize("hints", [0, 1, 2, 4, 99, -3])
def test_hints_lower_only_the_support_level(creek, api, hints):
    client = api(creek.a)
    session = start(client, creek.a1)
    kind, band_params = params(STONES)
    outcome = send(client, creek.a1, session, STONES, right(kind, band_params), hintsUsed=hints)
    if not 0 <= hints <= MAX_PUZZLE_HINTS:  # out of range: refused, nothing recorded
        assert outcome.status_code == 400
        assert record(creek.a1)["attempts"] == []
        return
    plain = send(client, creek.a2, start(client, creek.a2), STONES, right(kind, band_params))
    assert outcome.json()["correct"] is plain.json()["correct"] is True
    assert outcome.json()["solvedNow"] is plain.json()["solvedNow"] is True
    evidence = SkillEvidence.objects.get(child=creek.a1)
    assert evidence.result == "CORRECT"
    assert evidence.support_level == min(hints, len(band_params["hints"]))
    with_hints, without = record(creek.a1), record(creek.a2)
    assert with_hints["changes"] == without["changes"]
    assert with_hints["grants"] == without["grants"]


def test_every_band_has_two_kind_hints_due_after_two_tries(creek):
    for _puzzle_id, _kind, _e, body in ROWS:
        for band in BANDS:
            band_params = body["ageBands"][band]
            assert len(band_params["hints"]) == 2
            assert band_params["hintAfterAttempts"] == 2


# --- replay is practice ---------------------------------------------------------------------


def test_replay_adds_no_evidence_and_moves_no_mastery(creek, api):
    child = creek.a1
    client = api(creek.a)
    session, _ = play_course(client, child)
    before = record(child)
    mastery = mastery_of(child)
    for puzzle_id, kind, _e, body in ROWS:
        band_params = body["ageBands"]["PATHFINDER"]
        for _ in range(3):
            again = send(
                client, child, session, puzzle_id, right(kind, band_params), commitMethod="LAND"
            )
            assert again.json()["practice"] is True
        miss = send(client, child, session, puzzle_id, wrong(kind, band_params)).json()
        assert miss["practice"] is True and miss["correct"] is False
    assert record(child) == before
    assert mastery_of(child) == mastery


def test_replay_in_a_new_visit_is_still_practice(creek, api):
    child = creek.a1
    client = api(creek.a)
    session, _ = play_course(client, child)
    assert post(client, f"{base(child)}sessions/{session}/complete/").status_code == 200
    before = record(child)
    again_session, outcomes = play_course(client, child)
    assert again_session != session
    assert all(o["practice"] is True for o in outcomes)
    assert record(child) == before


# --- duplicates and concurrency -------------------------------------------------------------


@pytest.mark.django_db(transaction=True)
def test_two_simultaneous_landings_of_the_last_bell_open_the_chest_once(creek):
    child = creek.a1
    region = WorldRegion.objects.get(region_id=REGION)
    session, _ = play.start_or_resume_region_session(child, region)
    for puzzle_id, kind, _e, body in ROWS[:2]:
        play.solve_puzzle(
            child, session.pk, puzzle_id, right(kind, body["ageBands"][child.age_band])
        )
    kind, band_params = params(BELLS, child.age_band)
    submission = right(kind, band_params)

    results = race(
        lambda: play.solve_puzzle(child, session.pk, BELLS, submission, commit_method="BUMP"),
        count=3,
    )

    assert not [r for r in results if isinstance(r, Exception)], results
    assert sorted(bool(r.solved_now) for r in results) == [False, False, True]
    assert PuzzleAttempt.objects.filter(child=child, puzzle_key=BELLS).count() == 1
    assert SkillEvidence.objects.filter(child=child, puzzle_attempt__puzzle_key=BELLS).count() == 1
    assert InventoryItem.objects.filter(child=child, item__item_id=PEARL).count() == 1
    assert GrantedRule.objects.filter(child=child).count() == 1


@pytest.mark.django_db(transaction=True)
def test_two_simultaneous_session_starts_share_one_visit(creek):
    child = creek.a1
    region = WorldRegion.objects.get(region_id=REGION)
    results = race(lambda: play.start_or_resume_region_session(child, region)[0].pk, count=3)
    assert len(set(results)) == 1, results


# --- progress across session restarts -------------------------------------------------------


@pytest.mark.parametrize("ending", ["complete", "abandon"])
def test_progress_survives_a_session_restart(creek, api, ending):
    child = creek.a1
    client = api(creek.a)
    session = start(client, child)
    kind, band_params = params(STONES)
    send(client, child, session, STONES, right(kind, band_params), commitMethod="LAND")
    assert post(client, f"{base(child)}sessions/{session}/{ending}/").status_code == 200
    states = {
        p["puzzleId"]: p for p in client.get(f"{base(child)}regions/{REGION}/").json()["puzzles"]
    }
    assert states[STONES]["solved"] is True and states[PADS]["locked"] is False
    fresh = start(client, child)
    assert fresh != session
    pads_kind, pads_params = params(PADS)
    outcome = send(client, child, fresh, PADS, right(pads_kind, pads_params), commitMethod="BOUNCE")
    assert outcome.json()["solvedNow"] is True
    assert keys(child) == {layout.K["stones"], layout.K["pads"]}


# --- isolation ------------------------------------------------------------------------------


def test_one_childs_creek_play_is_invisible_to_a_sibling_and_another_family(creek, api):
    client = api(creek.a)
    play_course(client, creek.a1)
    assert record(creek.a2) == record(creek.b1)
    sibling = {
        p["puzzleId"]: p for p in client.get(f"{base(creek.a2)}regions/{REGION}/").json()["puzzles"]
    }
    assert not any(p["solved"] for p in sibling.values())
    assert chest_state(client, creek.a2)["isOpen"] is False


def test_a_session_cannot_be_used_under_another_childs_url(creek, api):
    client = api(creek.a)
    session = start(client, creek.a1)
    kind, band_params = params(STONES)
    response = send(client, creek.a2, session, STONES, right(kind, band_params))
    assert response.status_code == 404
    other_family = send(api(creek.b), creek.b1, session, STONES, right(kind, band_params))
    assert other_family.status_code == 404
    assert record(creek.a1)["attempts"] == record(creek.a2)["attempts"] == []


# --- motor difficulty and academic difficulty are independent -------------------------------


def test_the_platforming_setting_never_changes_the_puzzles_served(creek, api):
    client = api(creek.a)
    child = creek.a1
    served = {}
    for setting in ("RELAXED", "STANDARD", "CHALLENGE"):
        ChildGameplaySettings.objects.update_or_create(
            child=child, defaults={"platforming": setting, "easiest_allowed": "RELAXED"}
        )
        body = client.get(f"{base(child)}regions/{REGION}/").json()
        assert body["platforming"]["setting"] == setting
        served[setting] = body["puzzles"]
    assert served["RELAXED"] == served["STANDARD"] == served["CHALLENGE"]


def test_an_easier_platforming_setting_earns_exactly_the_same(creek, api):
    client = api(creek.a)
    for child, setting in ((creek.a1, "RELAXED"), (creek.a2, "CHALLENGE")):
        ChildGameplaySettings.objects.update_or_create(
            child=child, defaults={"platforming": setting, "easiest_allowed": "RELAXED"}
        )
        play_course(client, child, method="LAND", wrong_first=True)
    assert record(creek.a1) == record(creek.a2)


def test_the_age_band_alone_chooses_the_content(creek, api):
    client = api(creek.a)
    child = creek.a1
    seen = {}
    for band in BANDS:
        child.age_band = band
        child.save()
        body = client.get(f"{base(child)}regions/{REGION}/").json()
        seen[band] = {p["puzzleId"]: p for p in body["puzzles"]}
    assert seen["SPROUT"] != seen["EXPLORER"]


# --- content: catalog skills, Sprouts, supportive words -------------------------------------


def test_every_creek_skill_is_a_catalog_objective(creek):
    assert (
        AreaPuzzle.objects.filter(region__region_id=REGION, status=ContentStatus.PUBLISHED).count()
        == 3
    )
    assert [row for row in education.puzzle_skill_report() if row["region"] == REGION] == []
    call_command("puzzle_skill_report", "--strict", stdout=StringIO())


@pytest.mark.parametrize("band", BANDS)
def test_a_correct_creek_answer_records_its_variants_objective(creek, api, band):
    child = creek.a1
    child.age_band = band
    child.save()
    play_course(api(creek.a), child, band=band)
    codes = list(
        SkillEvidence.objects.filter(child=child)
        .order_by("observed_at")
        .values_list("learning_objective_code", "result", "support_level")
    )
    expected = []
    for _puzzle_id, _kind, _e, body in ROWS:
        variant = body["ageBands"][band]["variants"][0]
        expected.append((variant.get("skill") or body["ageBands"][band]["skill"], "CORRECT", 0))
    assert codes == expected


def test_sprouts_get_three_choices_and_short_prompts(creek):
    for _puzzle_id, kind, _e, body in ROWS:
        sprout = body["ageBands"]["SPROUT"]
        for variant in sprout["variants"]:
            count = len(variant["items"] if kind == "ORDER_SEQUENCE" else variant["options"])
            assert count <= 3, (_puzzle_id, variant["id"], count)
            assert len(variant["prompt"]) <= 90, variant["prompt"]


SHAMING = re.compile(
    r"\b(wrong|bad|fail\w*|silly|stupid|lose|lost|try harder|careless|no!|oops)\b|—", re.I
)


def test_hints_and_explanations_are_supportive_and_never_shaming(creek):
    for puzzle_id, _kind, _e, body in ROWS:
        for band in BANDS:
            band_params = body["ageBands"][band]
            words = list(band_params["hints"]) + [v["explanation"] for v in band_params["variants"]]
            words += [v["prompt"] for v in band_params["variants"]]
            for text in words:
                assert not SHAMING.search(text), (puzzle_id, band, text)


# --- Treasure Cove progress is untouched ----------------------------------------------------


def test_creek_play_leaves_treasure_cove_progress_unchanged(creek, api, treasure):
    from apps.regions.treasure_rush_seed import REGION_ID as COVE

    child = treasure.families.a1
    client = api(treasure.families.a)
    cove_before = client.get(f"{base(child)}regions/{COVE}/").json()
    play_course(client, child, method="LAND")
    cove_after = client.get(f"{base(child)}regions/{COVE}/").json()
    for key in ("puzzles", "chests", "objects", "doubloons"):
        assert cove_after[key] == cove_before[key], key
    cove_keys = set(
        WorldChange.objects.filter(child=child)
        .exclude(location_slug=WorldRegion.objects.get(region_id=REGION).location.slug)
        .values_list("change_key", flat=True)
    )
    assert cove_keys == set()


# --- parent reporting: the existing contracts show creek learning ---------------------------


def test_the_parent_sees_creek_skills_practiced_and_supported_successes(creek, api):
    """`GET skill-progress/` (the dashboard's "Skills practiced" and mastery source) counts a
    creek course once per answer, separates hinted from independent successes, ignores replays
    and is the owner's alone."""
    client = api(creek.a)
    session, _ = play_course(client, creek.a1, wrong_first=True)
    first = client.get(f"{base(creek.a1)}skill-progress/").json()
    kind, band_params = params(STONES)
    send(client, creek.a1, session, STONES, right(kind, band_params))  # replay: practice only
    assert client.get(f"{base(creek.a1)}skill-progress/").json() == first
    rows = first if isinstance(first, list) else first.get("results", first.get("skills", []))
    codes = {r["learningObjectiveCode"] for r in rows}
    expected = {
        body["ageBands"]["PATHFINDER"]["variants"][0].get("skill") for _p, _k, _e, body in ROWS
    }
    assert expected <= codes
    exposures = sum(r["exposureCount"] for r in rows)
    supported = sum(r["supportedSuccessCount"] for r in rows)
    independent = sum(r["independentSuccessCount"] for r in rows)
    assert (exposures, supported, independent) == (6, 3, 0)  # 3 wrong + 3 right after a wrong
    assert api(creek.b).get(f"{base(creek.a1)}skill-progress/").status_code == 404
    assert api().get(f"{base(creek.a1)}skill-progress/").status_code == 401
