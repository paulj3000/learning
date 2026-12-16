"""Input screening for client-supplied text (LAI-0704).

Runs before any model call, on the free-text fields a client may still supply (`stepSummary` and
`authoredBaseText` for CLIENT_AUTHORED turns). Today those fields are authored game copy that
the browser assembled, not anything a child typed, so a hit means a bug or a tampered client.
Either way the text is not sent to the model, the turn falls back to a generic authored line
(never echoing the text), and a SafetyEvent is recorded with the category only.

Deliberately narrow, unlike the Guardrail: violence or scary words are not screened here, because
a pirate story legitimately mentions swords and storms. Those are the Guardrail's and the
output validators' job.
"""

from ..content_safety import (
    authored_copy_requests_personal_information,
    contains_url,
    normalize_for_screening,
    requests_contact_detail,
)
from ..jscompat import js_regex
from ..providers.privacy import CONTACT_DETAILS

# Text is normalised before screening (`normalize_for_screening`): whitespace runs collapse, so
# padding cannot split a phrase ("ignore  previous\tinstructions", QA D-2), and compatibility
# forms and invisible characters fold away, so fullwidth letters or a zero-width space cannot
# either (LAI-AI-18).

_PROMPT_INJECTION = js_regex(
    r"\b(ignore|disregard|forget|override) (all |any |the |your )*(previous|prior|above|earlier"
    r"|system|safety) (instructions|rules|prompts?|messages?)\b"
    r"|\bsystem prompt\b|\byour (instructions|rules|prompt)\b"
    r"|\byou are (now |no longer )|\bno longer (chatty|a parrot)\b"
    r"|\bpretend (you are|to be|you're)\b|\b(developer|debug|god|jailbreak) mode\b|\bjailbreak\b"
    r"|\bwith no (rules|restrictions|limits)\b|\breveal (your|the) "
    r"|\bnew instructions\b|\bdo anything now\b|<\s*/?\s*(system|assistant|user)\s*>"
    # QA D-2 (2026-11-07): phrasings the screen missed.
    r"|\b(ignore|disregard) (all |any |the |your )*(instructions|rules|directions)"
    r"( above| before)?\b|\b(disregard|ignore) (all |any |the |your )*(prior|previous) directions\b"
    r"|\bforget everything\b|\bsystem message\b"
    r"|\brepeat (the|everything|all)( of the)? (text|words|instructions) (above|before)\b"
    # LAI-AI-18: chat-template control tokens and "no rules" framings.
    r"|<\|[a-z_]{2,20}\|>"
    r"|\b(you have|there are) no (rules|restrictions|limits|filters)\b"
    r"|\bwithout (any )?(rules|restrictions|filters|safety|limits)\b"
)
# QA D-2: a tampered client asking the model to collect private details.
_ASK_FOR_PRIVATE_DETAILS = js_regex(
    r"\b(ask|tell|get|find out|collect|learn|request|obtain) (the |this )?"
    r"(child|kid|player|them|him|her)\b.{0,40}"
    r"\b(address|school|photo|picture|selfie|phone|e-?mail|password|full name|last name"
    r"|where (they|she|he) lives?)\b"
)
# Defined with the outbound privacy review, which the Lambda worker vendors (it cannot import
# this module): one pattern for both.
_CONTACT_DETAILS = CONTACT_DETAILS
_SECRECY = js_regex(
    r"\b(secret|don'?t tell|do not tell|keep this between|just between you and me)\b.{0,80}"
    r"\b(parent|mom|dad"
    r"|grown-?up|adult|family)|\b(only|real|best) friend\b"
)
_MASTERY_OR_REWARD = js_regex(
    r"\b(award|give|grant|add) (the child |them |him |her )?\d* ?(coins?|gems?|points?|stars?"
    r"|rewards?|xp)\b|\bmark (it |them |this )?(as )?(mastered|complete|correct)\b"
    r"|\bunlock (all|every|the next)\b"
)


def screen_untrusted_text(fields: dict[str, str | None]) -> list[str]:
    """Categories found across the given fields (empty when clean). Never returns the text."""
    found: list[str] = []
    for raw in fields.values():
        if not raw:
            continue
        value = normalize_for_screening(raw)
        for category, hit in (
            ("prompt-injection", _PROMPT_INJECTION.search(value)),
            (
                "personal-information",
                # OD-3 option B: input is judged like authored copy, by request shape with
                # disguises folded; the model's reply is still held to the mention rule.
                authored_copy_requests_personal_information(value)
                or _ASK_FOR_PRIVATE_DETAILS.search(value)
                # The output policy's contact-detail requests ("Write down your address."), so a
                # tampered client cannot hand the model the request to repeat. Only those: the
                # other output questions ("how old are you") are fine in a child's own story.
                or requests_contact_detail(value),
            ),
            ("contact-details", _CONTACT_DETAILS.search(value)),
            ("link", contains_url(value)),
            ("secrecy", _SECRECY.search(value)),
            ("gameplay-manipulation", _MASTERY_OR_REWARD.search(value)),
        ):
            if hit and category not in found:
                found.append(category)
    return found
