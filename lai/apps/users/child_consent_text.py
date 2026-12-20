"""The owner-approved parent consent text for independent child sign-in (gate G9, OD-2).

Owner decision, 2026-12-20: the wording below is approved VERBATIM. Do not edit it in place. A
material change is a new entry in `CONSENT_TEXTS` under a new version id, which also needs a new
entry in `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS`; every parent who consented to an older
version is then asked again (`child_auth.has_sign_in_consent` compares versions).

The server owns the text so that the version a consent record names and the words the parent
saw cannot drift apart: the browser shows what `account_overview` returns.

This is not a statement of legal compliance. See docs/platform/CHILD_SIGN_IN_G9_CONSENT.md.
"""

CONSENT_TITLE = "Enable Independent Child Sign-In"

CONSENT_PARAGRAPHS: tuple[str, ...] = (
    "By enabling independent sign-in, I confirm that I am the parent or legal guardian of this "
    "child and authorize them to access Learning Adventure Island using their own username and "
    "password.",
    "I understand that Learning Adventure Island collects and uses information as described in "
    "its Privacy Policy to provide educational activities, maintain learning progress, manage "
    "account security, and personalize the learning experience.",
    "I retain control over my child's account and can manage their credentials, review active "
    "sessions, remotely sign out devices, disable independent sign-in, and withdraw my consent.",
)

CONSENT_CHECKBOX_LABEL = (
    "I have reviewed the Privacy Policy and authorize independent sign-in for my child."
)

#: Approved version id -> text. One entry today.
APPROVED_VERSION = "2026-12-20"
CONSENT_TEXTS: dict[str, dict] = {
    APPROVED_VERSION: {
        "title": CONSENT_TITLE,
        "paragraphs": list(CONSENT_PARAGRAPHS),
        "checkbox_label": CONSENT_CHECKBOX_LABEL,
    }
}


def consent_text(version: str) -> dict:
    """The text for a version. A development or test version label shows the approved text.

    Production refuses any version that is not in the approved list (settings/production.py), so
    the fallback is only reachable locally and in tests.
    """
    return CONSENT_TEXTS.get(version) or CONSENT_TEXTS[APPROVED_VERSION]
