"""Treasure Rush child-facing copy rules (CLAUDE.md sections 3 and 13; copy audit 2026-12-04).

Sprouts are picture- and voice-first: a Sprout prompt is one short step (at most 12 words). Every
line is readable aloud: no em or en dashes, no arithmetic symbols a voice would misread, and no
"Speaker:" tag a voice would read out. Zone messages are seen by every band, so they stay short.
"""

import re

import pytest

from apps.regions import crocodile_creek_content, crocodile_creek_layout, treasure_cove_stages
from apps.regions.pirates_leap_seed import leap_platforming
from apps.users.models import AgeBand

SPROUT_PROMPT_WORDS = 12
ZONE_MESSAGE_WORDS = 16
DASHES = ("\u2014", "\u2013")
SYMBOLS = re.compile(r"\s[+\-×÷=]\s")

ROWS = [
    *crocodile_creek_content.puzzle_rows(),
    *(row for row in treasure_cove_stages.puzzle_rows() if row[3]["ageBands"]),
]


def _texts(body: dict):
    for band, params in body["ageBands"].items():
        for hint in params.get("hints", []):
            yield band, "hint", hint
        for key in ("discoveryMessage",):
            if key in params:
                yield band, key, params[key]
        for variant in params.get("variants", []):
            yield band, f"{variant['id']}.prompt", variant["prompt"]
            if "explanation" in variant:
                yield band, f"{variant['id']}.explanation", variant["explanation"]
            for choice in variant.get("options", []) + variant.get("items", []):
                yield band, f"{variant['id']}.label", choice["label"]


@pytest.mark.parametrize("row", ROWS, ids=[r[0] for r in ROWS])
def test_sprout_prompts_are_one_short_step(row):
    sprout = row[3]["ageBands"].get(AgeBand.SPROUT, {})
    for variant in sprout.get("variants", []):
        words = len(variant["prompt"].split())
        assert words <= SPROUT_PROMPT_WORDS, (variant["id"], variant["prompt"])


@pytest.mark.parametrize("row", ROWS, ids=[r[0] for r in ROWS])
def test_every_line_reads_aloud(row):
    for band, where, text in _texts(row[3]):
        assert not any(dash in text for dash in DASHES), (band, where, text)
        assert not SYMBOLS.search(f" {text} "), (band, where, text)


def test_creek_zone_messages_are_short_and_keep_the_no_jump_way():
    for zone, message in crocodile_creek_layout.ZONE_MESSAGES.items():
        assert len(message.split()) <= ZONE_MESSAGE_WORDS, (zone, message)
        assert not any(dash in message for dash in DASHES)
    # The trailhead names the walking way round the logs as well as the jump.
    assert "walk round" in crocodile_creek_layout.ZONE_MESSAGES["trailhead"]


def test_pirates_leap_zone_messages_carry_no_speaker_tag():
    messages = [zone.get("enterMessage", "") for zone in leap_platforming().get("zones", [])]
    assert messages, "Pirate's Leap has zone messages"
    for message in messages:
        assert not re.match(r"^[A-Z][a-z]+: ", message), message
