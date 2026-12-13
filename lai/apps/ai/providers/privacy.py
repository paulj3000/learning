"""Privacy review of every outbound model request (LAI-AI-16).

Runs immediately before a request leaves the process for an external provider, whichever provider
it is. The contract (`base.py`) already says a request carries no child id, nickname or history;
this gate enforces it at the boundary, so a future context builder cannot leak them by accident:

* identifier keys (`childId`, `nickname`, `email`, ...) anywhere in the content are refused;
* contact details (an e-mail address, a phone number, a street address) are refused;
* `fake_hints` are never part of the wire request (adapters must not send them; checked by tests).

A refusal raises `PrivacyReviewError` (category REQUEST_REJECTED): no call is made, nothing is
retried on another provider, and the child gets authored content. The text is never logged.
Local mocks are not reviewed: nothing leaves the process.

Standard library and `base.py` only: the Lambda jobs worker vendors this module with
`bedrock.py` (lambda/build.py), so Question Studio chunks sent from the worker get the same review
as requests sent from Django.
"""

import re

from .base import ModelRequest, ProviderError

# An e-mail address, a phone number or a street address. `services/safety.py` screens client
# text with this same pattern. The flags are `jscompat.JS_REGEX_FLAGS` (not imported, so this
# module stays vendorable); a test keeps them equal.
CONTACT_DETAILS = re.compile(
    r"[\w.+-]+@[\w-]+\.[\w.]+|\b\d{3}[-. )]\s?\d{3}[-. ]\d{4}\b|\b\d{1,5} [a-z]+ (street|st|road"
    r"|rd|avenue|ave|lane|ln|drive|dr)\b",
    re.ASCII | re.IGNORECASE,
)

# JSON keys that identify a child, a family or an account. Compared case-insensitively with
# separators removed, so `child_id`, `childId` and `Child-ID` all match, and as a suffix, so a
# composite key (`child_nickname`, `parentEmail`, `guardianPhoneNumber`) matches too (LAI-AI-18).
# The game's own keys never end in one of these (NPCs are `characterName`).
FORBIDDEN_KEYS = frozenset(
    {
        "childid",
        "childprofileid",
        "profileid",
        "userid",
        "accountid",
        "familyid",
        "parentid",
        "nickname",
        "displayname",
        "username",
        "firstname",
        "lastname",
        "fullname",
        "email",
        "parentemail",
        "phone",
        "phonenumber",
        "address",
        "birthdate",
        "dateofbirth",
        "school",
        "ipaddress",
    }
)

_FORBIDDEN_SUFFIXES = tuple(sorted(FORBIDDEN_KEYS))

_JSON_KEY = re.compile(r'"([A-Za-z0-9_\- ]{1,64})"\s*:')


class PrivacyReviewError(ProviderError):
    category = "REQUEST_REJECTED"


def _normalise(key: str) -> str:
    return re.sub(r"[^a-z0-9]", "", key.lower())


def findings(request: ModelRequest) -> list[str]:
    """Category names of what the request would leak (empty when clean). Never the text."""
    found: list[str] = []
    for text in (request.system_prompt, *(part.text for part in request.content)):
        if any(_normalise(key).endswith(_FORBIDDEN_SUFFIXES) for key in _JSON_KEY.findall(text)):
            found.append("identifier-key")
        if CONTACT_DETAILS.search(text):
            found.append("contact-details")
    return sorted(set(found))


def review(request: ModelRequest) -> None:
    if findings(request):
        raise PrivacyReviewError
