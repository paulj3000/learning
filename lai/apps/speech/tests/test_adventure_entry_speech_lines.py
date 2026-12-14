"""LAI-ADV-LIFECYCLE-01: the adventure entry dialog's narration lines, seeded and spoken.

Pins the four ids and exact texts the client's `copy.ts` uses, and shows they are spoken through
the existing speech pipeline with the fake Polly provider (no AWS call).
"""

from io import StringIO

import pytest
from django.core.management import call_command

from apps.speech.adventure_entry_lines import adventure_entry_lines
from apps.speech.models import SpeechClip, SpeechLine
from apps.speech.polly import get_polly_client
from apps.speech.tests.helpers import post, profile

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

EXPECTED = {
    "adventure-entry-in-progress": (
        "You started this adventure before. What would you like to do?"
    ),
    "adventure-entry-replay-in-progress": (
        "You are playing this adventure again. What would you like to do?"
    ),
    "adventure-entry-completed": (
        "You can play it again, or go back. Everything you did stays saved."
    ),
    "adventure-entry-confirm-start-over": (
        "Your stars and everything you fixed on the island stay saved."
    ),
}


def run(*args):
    out = StringIO()
    call_command("seed_adventure_entry_speech_lines", *args, stdout=out)
    return out.getvalue()


def test_the_source_holds_exactly_the_four_client_lines():
    assert {line.line_id: line.text for line in adventure_entry_lines()} == EXPECTED
    for text in EXPECTED.values():
        assert "—" not in text  # no em dashes in child-facing copy


def test_without_the_narrator_voice_nothing_is_created():
    assert "VOICE NEEDED" in run()
    assert not SpeechLine.objects.exists()


def test_the_seed_creates_each_line_once_never_overwrites_and_synthesizes_nothing():
    profile("narrator", "Joanna")
    assert "Would create 4 line(s)." in run("--dry-run")
    assert not SpeechLine.objects.exists()
    assert "Created 4 line(s)." in run()
    for line_id, text in EXPECTED.items():
        line = SpeechLine.objects.get(line_id=line_id)
        assert (line.text, line.context, line.voice_profile.profile_id, line.enabled) == (
            text,
            "adventure-entry",
            "narrator",
            True,
        )
    SpeechLine.objects.filter(line_id="adventure-entry-completed").update(text="Edited by staff.")
    report = run()
    assert "Created 0 line(s)." in report and "DIFFERS adventure-entry-completed" in report
    assert SpeechLine.objects.get(line_id="adventure-entry-completed").text == "Edited by staff."
    assert get_polly_client().calls == [] and not SpeechClip.objects.exists()


def test_the_castle_seed_is_unchanged_and_creates_no_entry_line():
    profile("narrator", "Joanna")
    out = StringIO()
    call_command("seed_castle_speech_lines", stdout=out)
    assert not SpeechLine.objects.filter(context="adventure-entry").exists()
    assert SpeechLine.objects.filter(context="castle").exists()


def test_each_line_is_spoken_for_the_childs_own_family_only(families, api, cognito):
    profile("narrator", "Joanna")
    run()
    for line_id, text in EXPECTED.items():
        response = post(api(families.a), families.a1, {"kind": "line", "id": line_id})
        assert response.status_code == 200, response.content
        assert response.json()["speech"]["text"] == text
    stranger = post(
        api(families.b), families.a1, {"kind": "line", "id": "adventure-entry-completed"}
    )
    assert stranger.status_code == 404
