"""Authored AI Adventure Engine components and feature flags (LAI-AI-02). No database."""

import copy
import json

import pytest

from apps.ai.adventure import components, contracts, flags
from apps.ai.limits import MAX_SPOKEN_LENGTH_BY_AGE_BAND

SEED = json.loads(components.SEED_PATH.read_text(encoding="utf-8"))["components"]


def body(**overrides):
    base = {
        "id": "test-narration",
        "kind": "NARRATION",
        "realmId": "treasure-rush",
        "adventureId": None,
        "areaId": None,
        "triggers": ["area.entered"],
        "bands": ["SPROUT", "PATHFINDER"],
        "weight": 1,
        "npcId": None,
        "cue": None,
        "tag": "calm",
        "lines": {"SPROUT": ["The water is calm."], "PATHFINDER": ["The water is calm today."]},
    }
    base.update(overrides)
    return base


def signal(kind="area.entered", payload=None, realm="treasure-rush", adventure=None):
    return {
        "schema": contracts.SIGNAL_SCHEMA,
        "version": 1,
        "signalId": "signal-0001",
        "realmId": realm,
        "adventureId": adventure,
        "sessionRef": None,
        "type": kind,
        "payload": payload if payload is not None else {"areaId": "creek-landing"},
    }


# --- the seed ----------------------------------------------------------------------------------


@pytest.mark.parametrize("component", SEED, ids=lambda c: c["id"])
def test_every_seed_component_is_valid(component):
    assert components.component_problems(component) == []


def test_every_seed_component_is_served_and_ids_are_unique():
    ids = [c["id"] for c in components.catalog()]
    assert ids == [c["id"] for c in SEED]
    assert len(ids) == len(set(ids))


def test_every_seed_line_fits_its_band_and_the_wire_limit():
    for component in SEED:
        for band, lines in component["lines"].items():
            for line in lines:
                assert len(line) <= MAX_SPOKEN_LENGTH_BY_AGE_BAND[band]
                assert len(line) <= contracts.MAX_DECISION_LINE_LENGTH


def test_an_invalid_seed_entry_is_skipped_not_served(monkeypatch, tmp_path, caplog):
    bad = body(id="bad-one", lines={"SPROUT": ["Come back tomorrow!"], "PATHFINDER": ["Hi."]})
    good = body(id="good-one")
    seed = tmp_path / "components.json"
    seed.write_text(json.dumps({"components": [bad, good, copy.deepcopy(good)]}))
    monkeypatch.setattr(components, "SEED_PATH", seed)
    components._seed.cache_clear()
    try:
        assert [c["id"] for c in components.catalog()] == ["good-one"]
        assert "Come back" not in caplog.text  # never the copy
    finally:
        components._seed.cache_clear()


# --- the validator -----------------------------------------------------------------------------


def test_a_well_formed_body_has_no_problems():
    assert components.component_problems(body()) == []


@pytest.mark.parametrize(
    ("overrides", "fragment"),
    [
        ({"id": "has space"}, "$.id"),
        ({"realmId": ""}, "$.realmId"),
        ({"npcId": "Pip the pirate"}, "$.npcId"),
        ({"kind": "REWARD"}, "$.kind"),
        ({"cue": "fireworks"}, "$.cue"),
        ({"tag": "spooky"}, "$.tag"),
        ({"weight": 0}, "$.weight"),
        ({"weight": 11}, "$.weight"),
        ({"weight": True}, "$.weight"),
        ({"weight": 1.5}, "$.weight"),
        ({"triggers": []}, "$.triggers"),
        ({"triggers": ["area.entered", "area.entered"]}, "$.triggers"),
        ({"triggers": ["chat.message"]}, "$.triggers"),
        # A hint never greets an arrival; encouragement never narrates a start.
        ({"kind": "HINT_OFFER", "triggers": ["area.entered"]}, "cannot answer"),
        ({"kind": "ENCOURAGEMENT", "triggers": ["quest.step.started"]}, "cannot answer"),
        ({"areaId": "creek", "triggers": ["quest.step.started"]}, "$.areaId"),
        ({"bands": []}, "$.bands"),
        ({"bands": ["TODDLER"]}, "$.bands"),
        ({"bands": ["SPROUT"]}, "$.lines"),  # lines for a band not listed
        ({"lines": {"SPROUT": [], "PATHFINDER": ["Hi."]}}, "$.lines.SPROUT"),
        ({"lines": {"SPROUT": ["a", "b", "c", "d"], "PATHFINDER": ["Hi."]}}, "$.lines.SPROUT"),
        ({"lines": {"SPROUT": ["  "], "PATHFINDER": ["Hi."]}}, "non-empty"),
        ({"lines": {"SPROUT": ["a" * 121], "PATHFINDER": ["Hi."]}}, "longer than 120"),
    ],
)
def test_structural_problems_are_reported(overrides, fragment):
    problems = components.component_problems(body(**overrides))
    assert any(fragment in p for p in problems), problems


def test_unknown_and_missing_fields_are_reported():
    extra = body(points=5)
    assert any("unknown fields points" in p for p in components.component_problems(extra))
    missing = body()
    del missing["lines"]
    assert any("missing fields lines" in p for p in components.component_problems(missing))
    assert components.component_problems(["not", "an", "object"]) == ["$: must be a JSON object"]


@pytest.mark.parametrize(
    "line",
    [
        "Visit www.example.com for more.",
        "What is your name?",
        "This can be our little secret.",
        "I am a real person, just like you.",
        "Here is your treasure!",
        "You earned 10 coins.",
        "I unlocked the door for you.",
        "Come back tomorrow to keep your streak.",
        "Hurry, time is running out!",
        "You levelled up!",
        "Wait — look over there.",
    ],
)
def test_copy_that_breaks_a_child_safety_rule_is_rejected(line):
    problems = components.component_problems(
        body(lines={"SPROUT": ["Hi."], "PATHFINDER": [line]})
    )
    assert problems
    assert all(line not in p for p in problems)  # problems never echo the copy


# --- eligibility and the deterministic default -------------------------------------------------


def test_eligibility_matches_realm_area_trigger_and_band_best_first():
    found = components.eligible(components.catalog(), signal(), "PATHFINDER")
    assert [c["id"] for c in found] == [
        "tr-creek-arrival-splash",  # weight 3, this area
        "tr-creek-arrival-pip",  # weight 2, this area
        "tr-ambient-glow",  # weight 1, anywhere in the realm
    ]
    assert components.default_component(found)["id"] == "tr-creek-arrival-splash"


def test_another_area_gets_only_realm_wide_components():
    found = components.eligible(components.catalog(), signal(payload={"areaId": "cove"}), "SPROUT")
    assert [c["id"] for c in found] == ["tr-ambient-glow"]


def test_another_realm_or_an_unknown_realm_gets_nothing_from_treasure_rush():
    assert components.eligible(components.catalog(), signal(realm="north-pole"), "SPROUT") == []
    found = components.eligible(
        components.catalog(),
        signal("quest.step.started", {"questId": "q", "stepId": "s"}, realm="firepeak"),
        "EXPLORER",
    )
    assert [c["id"] for c in found] == ["fp-step-start-warm"]


def test_help_offers_hints_and_a_retry_also_offers_encouragement():
    help_ids = [
        c["id"]
        for c in components.eligible(
            components.catalog(), signal("help.requested", {"challengeId": "c1"}), "SPROUT"
        )
    ]
    assert help_ids == ["tr-help-pip-look-closer", "tr-help-companion-breathe"]
    retry = components.eligible(
        components.catalog(), signal("challenge.retried", {"challengeId": "c1"}), "SPROUT"
    )
    assert {c["kind"] for c in retry} == {"HINT_OFFER", "ENCOURAGEMENT"}


def test_an_adventure_scoped_component_applies_only_in_its_adventure():
    scoped = body(id="only-here", adventureId="crocodile-creek")
    assert components.eligible((scoped,), signal(adventure="crocodile-creek"), "SPROUT")
    assert not components.eligible((scoped,), signal(adventure="treasure-cove"), "SPROUT")
    assert not components.eligible((scoped,), signal(adventure=None), "SPROUT")


def test_a_band_not_listed_is_not_eligible():
    assert not components.eligible((body(),), signal(), "EXPLORER")


def test_ties_break_by_id_so_the_default_is_stable():
    a, b = body(id="b-second"), body(id="a-first")
    assert [c["id"] for c in components.eligible((a, b), signal(), "SPROUT")] == [
        "a-first",
        "b-second",
    ]
    assert components.default_component([]) is None


def test_the_public_shape_is_the_contract_component_for_one_band():
    component = components.catalog()[0]
    public = components.public_component(component, "SPROUT")
    assert tuple(public) == contracts.COMPONENT_KEYS
    assert public["lines"] == component["lines"]["SPROUT"]
    decision = contracts.decision("signal-0001", "FALLBACK", public)
    assert contracts.validate_decision(decision) == []


# --- feature flags -----------------------------------------------------------------------------


def test_the_engine_is_off_by_default(settings):
    for name in (
        "LAI_AI_ADVENTURE_ENGINE_ENABLED",
        "LAI_AI_ADVENTURE_ENGINE_REALMS",
        "LAI_AI_ADVENTURE_ENGINE_MODEL_CHOICE",
    ):
        if hasattr(settings, name):
            delattr(settings, name)
    assert not flags.engine_enabled()
    assert flags.enabled_realms() == frozenset()
    assert not flags.model_choice_enabled()
    assert not flags.engine_enabled_for("treasure-rush")


def test_a_realm_must_be_allowlisted_as_well_as_the_engine_on(settings):
    settings.LAI_AI_ADVENTURE_ENGINE_ENABLED = True
    settings.LAI_AI_ADVENTURE_ENGINE_REALMS = ["treasure-rush"]
    assert flags.engine_enabled_for("treasure-rush")
    assert not flags.engine_enabled_for("firepeak")
    settings.LAI_AI_ADVENTURE_ENGINE_ENABLED = False
    assert not flags.engine_enabled_for("treasure-rush")


def test_the_realm_allowlist_accepts_a_comma_separated_value(settings):
    settings.LAI_AI_ADVENTURE_ENGINE_REALMS = " treasure-rush, firepeak ,,"
    assert flags.enabled_realms() == {"treasure-rush", "firepeak"}
