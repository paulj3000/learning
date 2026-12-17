"""W-6: `GET children/<id>/dad/next/` (child-scoped, deny-by-default, behind LAI_DAD_ENABLED)."""

import uuid

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.ai.models import AIInteractionAudit
from apps.education.tests import test_director
from apps.game_sessions.models import AdventureSession
from apps.users.child_session import CHILD_SESSION_ROUTES

catalog = test_director.catalog  # the director tests' small catalog fixture

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]


def url(child):
    return f"/api/v1/children/{child.pk}/dad/next/"


@pytest.fixture
def dad_on(settings, catalog):
    settings.LAI_DAD_ENABLED = True


def test_the_route_is_classified_read_only_for_a_child_session():
    assert CHILD_SESSION_ROUTES["api/v1/children/<uuid:child_id>/dad/next/"] == frozenset(
        {"GET", "HEAD", "OPTIONS"}
    )


def test_flag_off_is_404_and_reads_nothing(families, api, settings):
    settings.LAI_DAD_ENABLED = False
    client = api(families.a)
    with CaptureQueriesContext(connection) as queries:
        response = client.get(url(families.a1))
    assert response.status_code == 404
    assert not any("catalog_adventure" in q["sql"] for q in queries.captured_queries)


def test_on_it_serves_the_dad_v0_selection(families, api, dad_on):
    response = api(families.a).get(url(families.a1))
    assert response.status_code == 200
    body = response.json()
    assert body["contract"] == "dad.v0"
    assert body["source"] == "DETERMINISTIC"
    assert body["adventure"]["slug"]
    assert set(body) == {
        "contract",
        "source",
        "adventure",
        "objective",
        "difficulty",
        "mechanicId",
        "startingHintLevel",
        "reasons",
    }
    text = response.content.decode()
    assert families.a1.nickname not in text and str(families.a1.pk) not in text


def test_it_writes_nothing(families, api, dad_on):
    sessions = AdventureSession.objects.count()
    api(families.a).get(url(families.a1))
    assert AdventureSession.objects.count() == sessions
    assert not AIInteractionAudit.objects.exists()  # AI selection off by default


@pytest.mark.parametrize("child", ["b1", "unknown"])
def test_another_familys_or_an_unknown_child_is_404(families, api, dad_on, child):
    target = getattr(families, child, None)
    path = url(target) if target else f"/api/v1/children/{uuid.uuid4()}/dad/next/"
    assert api(families.a).get(path).status_code == 404


def test_unauthenticated_is_401(families, api, dad_on):
    assert api().get(url(families.a1)).status_code == 401


@pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
def test_only_get_is_served(families, api, dad_on, method):
    response = getattr(api(families.a), method)(url(families.a1))
    assert response.status_code == 405


@pytest.mark.parametrize("query", ["?world=Bad Slug", "?exclude=x", "?world=x&debug=1"])
def test_an_unsupported_query_is_400(families, api, dad_on, query):
    assert api(families.a).get(url(families.a1) + query).status_code == 400


def test_world_limits_the_choice(families, api, dad_on):
    client = api(families.a)
    nowhere = client.get(url(families.a1) + "?world=no-such-isle").json()
    assert nowhere["adventure"] is None and nowhere["reasons"] == ["NO_ELIGIBLE_ADVENTURE"]
    assert client.get(url(families.a1)).json()["adventure"] is not None


# --- the section 12 modes, through the route ------------------------------------------------------

ENGINES = ("LAI_ALE_ENABLED", "LAI_WSE_ENABLED", "LAI_EML_ENABLED", "LAI_DAD_ENABLED")


@pytest.fixture
def modes(settings, catalog, families):
    def set_mode(mode):
        on = mode != "M0"
        for flag in ENGINES:
            setattr(settings, flag, on)
        settings.LAI_DAD_AI_SELECTION_ENABLED = on
        settings.LAI_AI_PROVIDER = "disabled" if mode == "M3" else "fake"
        if mode == "M2":
            from apps.education.models import LearningPreferences

            LearningPreferences.objects.create(child=families.a1, adaptive_enabled=False)
        test_director.progress(families.a1, "counting-sets", exposure=3, independent=3, streak=3)

    return set_mode


def eligible(child):
    """Every adventure the real START rule lets this child start."""
    from apps.catalog.models import Adventure
    from apps.game_sessions import wse

    return {
        a.slug
        for a in Adventure.objects.all()
        if wse.adventure_state(child, a)["mayStartNew"] is True
    }


def test_m0_all_off_is_404_as_on_main(families, api, modes):
    modes("M0")
    assert api(families.a).get(url(families.a1)).status_code == 404


def test_m1_the_model_picks_from_the_eligible_set(families, api, modes):
    modes("M1")
    body = api(families.a).get(url(families.a1)).json()
    assert body["source"] == "AI" and "AI_CHOICE" in body["reasons"]
    assert body["adventure"]["slug"] in eligible(families.a1)


def test_m2_adaptive_off_is_the_fixed_ranking_with_no_call(families, api, modes):
    modes("M2")
    body = api(families.a).get(url(families.a1)).json()
    assert body["source"] == "DETERMINISTIC"
    # The director's fixed (title-ordered) ranking ignores mastery: add-shells first.
    assert body["adventure"]["slug"] == "add-shells"
    assert body["adventure"]["slug"] in eligible(families.a1)
    assert not AIInteractionAudit.objects.exists()


def test_m3_ai_unavailable_is_deterministic(families, api, modes):
    modes("M3")
    body = api(families.a).get(url(families.a1)).json()
    assert body["source"] == "DETERMINISTIC" and "AI_CHOICE" not in body["reasons"]
    assert body["adventure"]["slug"] in eligible(families.a1)
