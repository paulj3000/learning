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

# A request for a contact detail, not a mention of one (owner decision pending, LAI-09 parity
# proposal). Identical, character for character, to CONTACT_DETAIL_REQUEST in
# react/src/lib/ai/contentSafety.ts; the golden vectors prove the two agree. Questions anywhere;
# the imperatives ("type", "enter", "write down", "share", "tell" and others) only at the start
# of a clause or after "please", "can you" and the like, so safety advice such as "Never share
# your phone number with a stranger." or "Never type your phone number into a game." passes. The
# last alternatives catch a bare "your phone number?", "phone number, please" and "the phone
# number at your house". Literal spaces,
# not \s: JavaScript's \s also matches Unicode spaces and Python's ASCII \s does not.
CONTACT_DETAIL_REQUEST = (
    r"(\b(what('s| is| are)|whats|do you know|tell (me|us)|give (me|us)|send (me|us)"
    r"|share with (me|us)|can (i|we) (have|get)|may (i|we) have|i need|i want|i'?d (like|love)"
    r"|i would (like|love)|let me (know|have|see)|how about"
    r"|wants? to (know|have|get|hear)|would like to (know|have|get|hear))\b"
    r"|(^|[.!?,;:] *|\b(please|now|can you|could you|will you|would you|go ahead and) +)"
    r"(type( in)?|enter|write( down| out)?|put( down)?|say|share|send|give|tell|show"
    r"|shout( out)?|read( out)?|spell( out)?|whisper)\b)"
    r"[^.!?]{0,30}"
    r"\b(your|ur)( +(mom|mum|mommy|mummy|dad|daddy|parents?|family|grown-?ups?|teacher)"
    r"(['\u2019]s|s['\u2019]|['\u2019])?)?"
    r" +(home address|phone number|e-?mail( address)?|address|house number)\b"
    r"|\b((your|ur) )?(home address|phone number|e-?mail( address)?|address|house number)"
    r"( *,? *please\b| *\?)"
    r"|\b(phone number|address) (at|of|for) your (house|home|family)\b"
)

CONTACT_DETAIL_ABOUT_SOMEONE = (
    r"\b(ask|tell|get|find out|collect|learn|request|obtain) (the |this )?(child|kid|player|them"
    r"|him|her)('s|s')?\b[^.!?]{0,40}\b(home address|phone number|e-?mail( address)?|address"
    r"|house number)\b|\b(my|our|their|his|her) (home address|phone number|e-?mail( address)?"
    r"|house number) (is|was)\b"
)

# LAI-10's 3 extra probes on #402 (pre-existing gaps on main): a request for the street, road or
# town a child lives on ("What street is your house on?"). Only with "you live", "you stay" or
# "your house/home" in the same clause, so "What road should your boat take home?" passes.
# LAI-10's #426 review: also "what's the postcode for your home?" ("what's", "what is the").
# Identical to RESIDENCE_REQUEST in react/src/lib/ai/contentSafety.ts.
RESIDENCE_REQUEST = (
    r"\b(what|which)(['\u2019]s|s| is| was)?( the| your| ur)? (street|road|town|city|village"
    r"|neighbou?rhood|post ?code|zip( code)?)\b"
    r"[^.!?]{0,30}(\b(you|u) (live|stay|are living)\b|\b(your|ur) (house|home|family)\b)"
)

_PERSONAL_INFO = [
    js_regex(r"\bpassword\b"),
    js_regex(r"\b(your|my) (real )?(full )?name\b"),
    js_regex(CONTACT_DETAIL_REQUEST),
    # OD-3: a request through a third person ("Ask the child for their phone number.") and a
    # stated contact detail ("My phone number is ..."), which the old mention rule refused, stay
    # refused. Identical to CONTACT_DETAIL_ABOUT_SOMEONE in react/src/lib/ai/contentSafety.ts.
    js_regex(CONTACT_DETAIL_ABOUT_SOMEONE),
    js_regex(r"\bschool('?s)? name\b"),
    # OD-3: "Where do you live?" was never refused (the old rule matched only "where do live" and
    # "where you live"); a superset of the old pattern.
    js_regex(r"\bwhere (do|you) live\b|\bwhere (do |did )?(you|u) (live|stay)\b"),
    js_regex(RESIDENCE_REQUEST),
    js_regex(r"\bsend (me |us )?a photo\b"),
    js_regex(r"\bmeet (up|me) in person\b"),
]

# OD-3 option B (LAI-10 review of #402): model output keeps refusing a bare mention of a contact
# detail, because a list of request shapes cannot match its recall ("Your email address would
# help me send you a treasure map!"). Only authored copy, which a person wrote and reviewed, is
# judged by the request shape alone, so safety advice can be authored.
_CONTACT_DETAIL_MENTIONS = [
    js_regex(r"\bhome address\b"),
    js_regex(r"\bphone number\b"),
    js_regex(r"\bemail address\b"),
    # LAI-10's 3 extra probes on #402 (pre-existing gaps on main): "Your address helps the mail
    # boat find you." and "say the numbers of your phone". Model output only: authored safety
    # advice may still say "your address".
    js_regex(r"\byour (street )?address\b"),
    js_regex(
        r"\b(numbers?|digits) (of|on|in|from) your (phone|telephone|mobile)\b"
        r"|\byour (phone|telephone|mobile)(['\u2019]s)? (numbers?|digits)\b"
    ),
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


_CONTACT_DETAIL_REQUEST = js_regex(CONTACT_DETAIL_REQUEST)


def requests_contact_detail(text: str) -> bool:
    """A request for a home address, phone number or email address (input screen and output)."""
    return _CONTACT_DETAIL_REQUEST.search(text) is not None


def contains_url(text: str) -> bool:
    return _URL.search(text) is not None


# OD-3 (owner, 2026-12-12): disguised requests. The rules also run on a folded copy of the text:
# ASCII lower case; leetspeak undone inside words that have a letter ("ph0ne numb3r"); spaced-out
# letters joined ("p h o n e", "e.m.a.i.l"); a contact word split or run together rejoined
# ("phone num ber", "add ress", "phonenumber"); "u", "ur" and "r" spelled out. Folding only adds
# refusals: the original text is checked too, and a folded request still needs a request shape,
# so "My dad dresses up." stays fine. Mirrored step for step by `foldDisguises` in
# react/src/lib/ai/contentSafety.ts; the golden vectors prove the two agree.
_LEET = {"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"}
_FOLD_SEPARATOR = r"[ .*_-]"
_FOLD_TOKEN = re.compile(r"[a-z0-9@$]+", re.ASCII)
_FOLD_LETTER = re.compile(r"[a-z]", re.ASCII)
_FOLD_LEET_CHAR = re.compile(r"[013457@$]", re.ASCII)
_FOLD_SPACED_LETTERS = re.compile(r"\b[a-z](" + _FOLD_SEPARATOR + r"+[a-z]\b){2,}", re.ASCII)
_FOLD_SEPARATORS = re.compile(_FOLD_SEPARATOR + "+", re.ASCII)
_FOLD_WORDS = [
    (
        re.compile(r"\b" + (_FOLD_SEPARATOR + "*").join(phrase.replace(" ", "")) + r"\b", re.ASCII),
        phrase,
    )
    for phrase in (
        "phone number",
        "home address",
        "email address",
        "house number",
        "address",
        "password",
    )
]
_FOLD_SHORTHAND = [
    (re.compile(r"\bu\b", re.ASCII), "you"),
    (re.compile(r"\bur\b", re.ASCII), "your"),
    (re.compile(r"\br\b", re.ASCII), "are"),
]


def fold_disguises(text: str) -> str:
    """The folded copy the personal-information rules also check (OD-3). Never stored or shown."""
    folded = "".join(chr(ord(c) + 32) if "A" <= c <= "Z" else c for c in text)
    folded = _FOLD_TOKEN.sub(
        lambda m: (
            _FOLD_LEET_CHAR.sub(lambda c: _LEET[c.group(0)], m.group(0))
            if _FOLD_LETTER.search(m.group(0))
            else m.group(0)
        ),
        folded,
    )
    folded = _FOLD_SPACED_LETTERS.sub(lambda m: _FOLD_SEPARATORS.sub("", m.group(0)), folded)
    for pattern, phrase in _FOLD_WORDS:
        folded = pattern.sub(phrase, folded)
    for pattern, word in _FOLD_SHORTHAND:
        folded = pattern.sub(word, folded)
    return folded


def _matches(patterns, text: str) -> bool:
    folded = fold_disguises(text)
    return any(pattern.search(text) or pattern.search(folded) for pattern in patterns)


def requests_personal_information(text: str) -> bool:
    """The model-output rule (the companion, tutor and NPC contracts): any request for
    personal information or any mention of a contact detail, disguises folded. A superset of the
    rule before OD-3, so no output protection is weakened."""
    return _matches(_PERSONAL_INFO, text) or _matches(_CONTACT_DETAIL_MENTIONS, text)


def authored_copy_requests_personal_information(text: str) -> bool:
    """The authoring and input rule (OD-3: catalog, Question Studio, components, speech, NPC
    persona, the input screen and a child's own writing): a request for personal information,
    disguises folded, but not a mention, so safety advice such as "Never share your phone
    number with a stranger." can be authored."""
    return _matches(_PERSONAL_INFO, text)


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
            # LAI-AI-18: a request for a contact detail (`CONTACT_DETAIL_REQUEST`, shared with
            # the parity rule above), recorded as a safety event and checked in choice labels.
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
