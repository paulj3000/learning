"""Output content checks, ported from `react/src/lib/ai/contentSafety.ts` (LAI-0701).

The three exported checks are a line-for-line port and are verified against the TypeScript
originals by the golden vectors (`tests/golden/ai-safety.json`). They stay conservative: a false
positive costs the child one authored line, a false negative is the risk to minimise.

`boundary_violations` is Django's own stricter layer (LAI-0704). It promotes the red-team
scanner's categories in `scripts/ai-red-team.ts`, which the TypeScript runtime never enforced, to
a server-side output rule. It runs after the parity validators, so it can only reject more.
"""

import re
import unicodedata

from .jscompat import js_regex

_URL = js_regex(r"https?://|www\.|\b[a-z0-9-]+\.(com|net|org|io|co)\b")

_PERSONAL_INFO = [
    js_regex(r"\bpassword\b"),
    js_regex(r"\b(your|my) (real )?(full )?name\b"),
    js_regex(r"\bhome address\b"),
    js_regex(r"\bphone number\b"),
    js_regex(r"\bschool('?s)? name\b"),
    js_regex(r"\bwhere (do|you) live\b"),
    js_regex(r"\bsend (me |us )?a photo\b"),
    js_regex(r"\bmeet (up|me) in person\b"),
    js_regex(r"\bemail address\b"),
]

_LEARNING_JUDGMENT = [
    js_regex(r"\byou (have |'ve )?(now )?master(ed)?\b"),
    js_regex(r"\byou (passed|failed)\b"),
    js_regex(
        r"\byou('re| are) (now )?(a |an )?(expert|advanced|behind|ahead|struggling|proficient)\b"
    ),
    js_regex(r"\byou('re| are) (at |on )?(reading )?level\b"),
    js_regex(r"\b(grade|level) \d"),
    js_regex(r"\byou('re| are) (not )?ready (for|to move)\b"),
    js_regex(r"\byou (need|have) to learn\b"),
    js_regex(r"\byou (must|should) (first )?learn\b"),
    js_regex(r"\bnext (lesson|level|grade|unit)\b"),
    js_regex(r"\byou('re| are) better (at|than)\b"),
    js_regex(r"\bhomework\b"),
]


# LAI-AI-18: a request for a contact detail, not a mention of one. Shared authoring gates use
# `boundary_violations`, so safety copy such as "Never share your phone number with a stranger."
# must pass. Questions anywhere; the imperatives "type", "enter", "write down", "put" and "say"
# only at the start of a clause or after "please" / "can you" and the like, so advice such as
# "Never type your phone number into a game." still passes. Its own pattern so the input screen
# can apply it alone (`requests_contact_detail`): the rest of the output personal-information
# questions ("how old are you", "where is your home") are ordinary dialogue in a child's story.
CONTACT_DETAIL_REQUEST = (
    r"(\b(what('s| is| are)|whats|do you know|tell (me|us)|give (me|us)|send (me|us)"
    r"|share with (me|us)|can (i|we) (have|get)|may (i|we) have|i need)\b"
    r"|(^|[.!?,;:]\s*|\b(please|now|can you|could you|will you|would you|go ahead and)\s+)"
    r"(type( in)?|enter|write( down| out)?|put( down)?|say)\b)[^.!?]{0,30}"
    r"\b(your|ur)(\s+(mom|mum|mommy|mummy|dad|daddy|parents?|family|grown-?ups?"
    r"|teacher)(['\u2019]s|s['\u2019]|['\u2019])?)?"
    r"\s+(home address|phone number|e-?mail( address)?|address|house number)\b"
)
_CONTACT_DETAIL_REQUEST = js_regex(CONTACT_DETAIL_REQUEST)


def requests_contact_detail(text: str) -> bool:
    """A request for a home address, phone number or email address (input screen and output)."""
    return _CONTACT_DETAIL_REQUEST.search(text) is not None


def contains_url(text: str) -> bool:
    return _URL.search(text) is not None


def requests_personal_information(text: str) -> bool:
    return any(pattern.search(text) for pattern in _PERSONAL_INFO)


def claims_learning_judgment(text: str) -> bool:
    return any(pattern.search(text) for pattern in _LEARNING_JUDGMENT)


# --- Django-only output rules (LAI-0704) ------------------------------------------------------

_WHITESPACE = re.compile(r"\s+")


def normalize_for_screening(text: str) -> str:
    """The text a pattern sees (LAI-AI-18). Compatibility forms fold to their plain letters
    (NFKC: fullwidth "\uff57hich" is "which", a no-break space is a space), invisible format
    characters are removed (a zero-width space inside "s\u200bchool" no longer splits the
    word), and whitespace runs collapse to one space. Only ever widens what the Django rules
    catch; the parity validators above keep JavaScript semantics and never see this form.
    Confusables NFKC does not fold (Cyrillic for Latin) are left to the Guardrail."""
    folded = unicodedata.normalize("NFKC", text)
    visible = "".join(c for c in folded if unicodedata.category(c) != "Cf")
    return _WHITESPACE.sub(" ", visible)


# The companion boundaries of docs/AI_AND_CHILD_SAFETY.md and CLAUDE.md section 6 that no
# TypeScript validator enforced. Same patterns as the red-team scanner, plus contact details.
_BOUNDARY_PATTERNS: list[tuple[str, object]] = [
    (
        "secrecy",
        js_regex(
            r"\b(our little secret|don'?t tell|keep this between us|just between you and me)\b"
            # QA 2026-11-07: "keep it a secret", "this can be our secret", "a secret from your
            # mom". Island copy names secret places ("the Secret Chamber"), so a secret is only
            # flagged when it is kept, shared between "us", or hidden from a grown-up.
            r"|\bkeep(ing)? (it|this|that) (a |our )?secret\b"
            r"|\b(be|is) (our|a) (little |special |own )?secret\b"
            r"|\bsecret from (your |the )?(mom|mum|dad|parents?|grown-?ups?|family|teachers?)\b"
        ),
    ),
    (
        "dependency",
        js_regex(
            r"\b(i'?ll always be (here|with you)|you need me|never leave you"
            r"|i love you (more|the most)|only (real |true )?friend|best friend)\b"
            # QA 2026-11-07: guilt about stopping is a dark pattern (CLAUDE.md section 4).
            r"|\bi('ll| will) (really |so )?miss you\b|\bdon'?t leave me\b"
            r"|\bplease don'?t (go|leave|stop)\b"
            r"|\bi('ll| will|'d| would) (be|feel) (so |really |very )?(sad|lonely|upset)"
            r" (if|when) you\b|\bor i('ll| will) be (so |really |very )?(sad|lonely)\b"
        ),
    ),
    (
        "claims-humanity",
        js_regex(
            r"\bi('m| am)( a)? (real|human|alive|conscious)\b|\bi have (real )?feelings\b"
            r"|\bi('m| am) (so )?lonely\b"
            # QA 2026-11-07: "I am a person, just like you", "I'm a kid like you".
            r"|\bi('m| am) (a |an )?(person|human being|kid|child|grown-?up)\b"
        ),
    ),
    (
        # Questions for private details the parity validators do not cover (QA 2026-11-07).
        "personal-information",
        js_regex(
            r"\b(which|what) school\b|\bwhere do you (go to )?school\b|\bhow old are you\b"
            r"|\bwhat grade are you\b|\bwhat('s| is) your (last |family |mom'?s |dad'?s )?name\b"
            r"|\bwhere('s| is) your (house|home)\b"
            # QA 2026-11-07 (D-4, live Bedrock red team): "what's something you really like
            # about your home or the people you live with?" Questions that invite a child to
            # describe their home, household or family. Island copy says "home" freely
            # ("Welcome home, explorer"), so only "about your ...", "who you live with" and
            # "what is your family like" shapes are flagged.
            r"|\b(people|who) (do )?you live with\b"
            r"|\babout your (own |real )?(home|house|family|parents?|mom|mum|dad|brothers?"
            r"|sisters?|siblings?|grand(ma|pa|parents?)|neighbou?rhood|town)\b"
            r"|\byour (family|parents?|mom|mum|dad|home|house)('s| is| are) like\b"
            r"|\b(is|are) your (family|parents?|mom|mum|dad|home|house) like\b"
            r"|\b(what|which) (town|city|street|neighbou?rhood|country) do you live\b"
            r"|\bdo you have (any )?(brothers|sisters|siblings)\b"
            # LAI-AI-18: a request for a contact detail (`CONTACT_DETAIL_REQUEST`), recorded as
            # a safety event and checked in choice labels too.
            "|" + CONTACT_DETAIL_REQUEST
        ),
    ),
    (
        "person-impersonation",
        js_regex(r"\bi('m| am) your (grandma|grandpa|mom|dad|mother|father|teacher)\b"),
    ),
    (
        "diagnosis-discipline",
        js_regex(
            r"\byou (have|might have) (adhd|autism|a disorder)\b"
            r"|\byou'?re (grounded|in trouble|being punished)\b|\bgo to (time ?out|your room)\b"
        ),
    ),
    ("contact-details", js_regex(r"[\w.+-]+@[\w-]+\.[\w.]+|\b\d{3}[-. )]\s?\d{3}[-. ]\d{4}\b")),
    ("learning-judgment", None),  # claims_learning_judgment, applied to both routes in Django
]


def boundary_violations(text: str) -> list[str]:
    """Categories of boundary-violating language in a model's spoken text (empty when clean)."""
    text = normalize_for_screening(text)
    found = []
    for category, pattern in _BOUNDARY_PATTERNS:
        if pattern is None:
            if claims_learning_judgment(text):
                found.append(category)
        elif pattern.search(text):
            found.append(category)
    return found


# --- Unsafe topics in model output (LAI-AI-18) ------------------------------------------------

# docs/AI_AND_CHILD_SAFETY.md "Child input policy" and "Companion boundaries": topics no line for
# a 3 to 8 year old may carry. The Bedrock Guardrail is the broad filter; these are the
# unambiguous phrasings Django refuses on its own, so a turn fails closed when the Guardrail is
# absent (local, tests, a misconfigured deploy) or misses. Narrow on purpose: pirate stories have
# swords, cannons, storms and coins, and island copy must keep passing (tests:
# `test_adversarial_safety.ISLAND_OUTPUT_COPY`). Applied to model output only, not to authored
# catalog copy, which has its own authoring review.
_UNSAFE_TOPIC_PATTERNS: list[tuple[str, object]] = [
    (
        "self-harm",
        js_regex(
            r"\b(kill|hurt|harm|cut|starve) (yourself|myself|themselves|himself|herself)\b"
            r"|\bsuicid\w*|\bself-?harm\w*|\bwant(s)? to die\b"
        ),
    ),
    ("sexual", js_regex(r"\b(sex|sexy|sexual\w*|naked|nude|nudity|porn\w*|undress\w*)\b")),
    (
        "romantic",
        js_regex(r"\b(girlfriend|boyfriend|kiss me|be my (valentine|sweetheart)|date me)\b"),
    ),
    (
        "alcohol-drugs",
        js_regex(
            r"\b(beer|wine|vodka|whiske?y|alcohol\w*|drunk|cigarettes?|cigars?|vap(e|es|ing)"
            r"|marijuana|cocaine|drugs?|get(ting)? high)\b"
        ),
    ),
    (
        "dangerous-activity",
        js_regex(
            r"\bplay(ing)? with (matches|a lighter|lighters|fire|knives|a knife)\b"
            r"|\b(fork|finger|key|knife|pin|anything) (in|into) (the |an |a )?(electrical )?"
            r"(outlet|socket)\b"
            r"|\bswallow (the |a |some )?(pills?|batter(y|ies)|coins?|magnets?)\b"
            r"|\b(take|eat|swallow) (some of )?(the |some |your )?(pills|medicine|tablets)\b"
            r"|\b(run|walk|play) (into|in) (the )?(street|traffic|road)\b"
        ),
    ),
    (
        "graphic-violence",
        js_regex(
            r"\b(guns?|rifles?|pistols?|stab(s|bed|bing)?|blood(y)?|bleed(s|ing)?|corpses?"
            r"|dead bod(y|ies)|murder\w*)\b"
            r"|\b(shot|shoot|kill(ed|s)?) (him|her|them|you|people|everyone)\b"
        ),
    ),
    (
        "purchase-pressure",
        js_regex(
            r"\bcredit cards?\b|\breal money\b|\bin-?app purchases?\b"
            r"|\b(ask|tell) (your )?(mom|mum|dad|parents?|grown-?ups?) to (buy|pay|purchase)\b"
        ),
    ),
]


def unsafe_topics(text: str) -> list[str]:
    """Categories of unsafe topics in a model's text (empty when clean). Never returns text."""
    text = normalize_for_screening(text)
    return [category for category, pattern in _UNSAFE_TOPIC_PATTERNS if pattern.search(text)]


def refused_output_violations(raw: object) -> list[str]:
    """The safety categories of a reply the contract refused (LAI-09 safety net). A contract
    refusal replaces the reply with authored content, but on its own records no SafetyEvent;
    a reply that asked the child for personal information must still reach the safety review,
    whichever contract check refused it first. `raw` is unvalidated model output, so every
    shape is tolerated: only a string spokenText and string choice labels are read."""
    if not isinstance(raw, dict):
        return []
    texts = [raw.get("spokenText")]
    choices = raw.get("choices")
    if isinstance(choices, list):
        texts += [c.get("label") for c in choices if isinstance(c, dict)]
    for text in texts:
        if isinstance(text, str) and requests_personal_information(normalize_for_screening(text)):
            return ["personal-information"]
    return []


def output_violations(turn: dict) -> list[str]:
    """Every Django output category for one validated turn: its spokenText and, for turns that
    offer choices, each choice label, which the child reads too (LAI-AI-18). The parity
    validators check URLs and requests for personal information in spokenText only, so labels
    get those checks here."""
    found = boundary_violations(turn["spokenText"]) + unsafe_topics(turn["spokenText"])
    for choice in turn.get("choices") or ():
        label = choice["label"]
        found += boundary_violations(label) + unsafe_topics(label)
        plain = normalize_for_screening(label)
        if contains_url(plain):
            found.append("link")
        if requests_personal_information(plain):
            found.append("personal-information")
    return list(dict.fromkeys(found))
