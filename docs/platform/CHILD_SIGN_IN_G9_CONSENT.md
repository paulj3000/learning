# Independent child sign-in: approved consent text, accuracy review and verification gap

- **Status:** consent text approved by the owner (2026-12-20, gate G9, wording only). **Not a legal
  review. This document does not claim COPPA, GDPR or any other legal compliance.**
- **Ticket:** LAI-AUTH-07 (#104). **Version id:** `2026-12-20`.
- **Code:** `lai/apps/users/child_consent_text.py`, `child_auth.py`, `child_auth_views.py`;
  `react/src/features/child-auth/ChildSignInPanel.tsx`.

## 1. The approved wording (verbatim, owner decision 2026-12-20)

**Title:** Enable Independent Child Sign-In

1. By enabling independent sign-in, I confirm that I am the parent or legal guardian of this child
   and authorize them to access Learning Adventure Island using their own username and password.
2. I understand that Learning Adventure Island collects and uses information as described in its
   Privacy Policy to provide educational activities, maintain learning progress, manage account
   security, and personalize the learning experience.
3. I retain control over my child's account and can manage their credentials, review active
   sessions, remotely sign out devices, disable independent sign-in, and withdraw my consent.

**Checkbox label:** I have reviewed the Privacy Policy and authorize independent sign-in for my
child.

The text lives in one place, `child_consent_text.py`, and Django serves it to the browser, so the
words a parent sees and the version recorded with their consent cannot drift apart. Do not edit
the text in place: a material change is a new entry under a new version id, which is also a new
entry in `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS`.

## 2. Behaviour

| Rule | Where |
|---|---|
| Shown when a parent first sets up independent sign-in (the Consent section of the child's sign-in panel, before a username can be made) | `ChildSignInPanel.tsx` |
| Required checkbox, **unchecked** on every load; the button is disabled until it is ticked | panel; the server also refuses anything but a literal `acknowledged: true` (`400 consent_acknowledgement_required`) |
| The server refuses a consent for a text version other than the live one (`409 consent_version_changed`), so nobody consents to words they did not see | `grant_sign_in_consent` |
| Record: parent id, child id, purpose, consent version, accepted-at time, withdrawn-at time (existing `ParentConsent`, no migration) | `ParentConsent` |
| Granting needs a recent parent sign-in (ADR-043); withdrawing never does (protective) | `ChildSignInConsentView` |
| Withdrawal at any time ends **every** session and remembered device of the child at once and moves the revocation line; the child's progress is untouched | `withdraw_sign_in_consent` |
| A new approved version is a new consent: the old one no longer counts, the parent sees "the wording has changed" and agrees again. The old record is kept, marked withdrawn | `has_sign_in_consent`, `grant_sign_in_consent`, `account_overview` (`renewalRequired`) |
| **Every** active session is listed and can be ended, however many there are. Only ended and expired rows are limited to the latest 20 | `list_sessions` |
| Turning sign-in off (pause, remove) or withdrawing consent keeps the profile and all educational progress | `remove_sign_in`, tests |
| Privacy Policy link: the phrase "Privacy Policy" in the second paragraph links to `LAI_PRIVACY_POLICY_URL` (new tab, `noopener`) | panel |

### Production guard (not weakened)

- `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS` is now `("2026-12-20",)`: exactly the approved
  version. Production still refuses any other `LAI_CHILD_SIGN_IN_CONSENT_VERSION`, including
  `local-development` and any draft.
- New: with a consent version set, production also refuses to start unless
  `LAI_PRIVACY_POLICY_URL` is an `https://` address. The consent points at a Privacy Policy, so
  sign-in consent stays impossible until one is published.
- `local-development` and the placeholder `/privacy-policy` link are in `settings/local.py` only.
- Adding the version to the approved list is **not activation**. Real child sign-in additionally
  needs the child Cognito pool, `LAI_CHILD_IDENTITY_PROVIDER=cognito`, the two env values above, and
  the open items in section 5.

## 3. Finding: there is no Privacy Policy page

A search of the React app, its routes and the docs found **no published Privacy Policy** and no
page or route for one. `docs/platform/PARENT_CONSENT_PRIVACY_DESIGN.md` is an internal design and
review document, not a notice for parents. No policy text was invented. The link is driven by
`LAI_PRIVACY_POLICY_URL`, empty by default, with a placeholder only in local settings. **Owner
action:** publish the Privacy Policy and give its address at deploy time. Until then the consent
cannot be used in production.

## 4. Accuracy review: does the wording match what the code and docs show?

Checked against `main` at `c7ae4d90` plus this change. Mismatches and gaps are listed first; items
that match follow.

**Mismatches and gaps (owner and legal review needed)**

| # | Statement or area | What the code and docs show |
|---|---|---|
| M1 | "as described in its Privacy Policy" | There is no Privacy Policy (section 3). The consent refers to a document that does not exist yet |
| M2 | Collection and use | Independent sign-in also stores the child's **username** (parent chosen, unique across families), a Cognito identity (`sub`, provider username), the time the password was set, session and remembered-device records with a **coarse browser and system label** (for example "Chrome on Windows"; the raw user agent and the address are not stored), and audit events (action code and time only). The wording lists none of these. They must be in the Privacy Policy |
| M3 | Disclosure to others | The child's **password and username are held by Amazon Cognito** (the child user pool), outside Django. Other processors in the product are Bedrock, Polly, S3 and RDS (finding F6). The consent text does not mention any disclosure to a processor, and the Privacy Policy must |
| M4 | "personalize the learning experience" | The AI learner summary sends coarse mastery labels to the model (F11, on by default for a child, switchable by the parent). AI is on by default (F1). Neither has its own consent; whether this wording covers them is a legal question |
| M5 | "withdraw my consent" | Withdrawal ends every session and device at once but **leaves the child's login name and Cognito user in place**. Removing sign-in (a separate control) deletes them. The text does not say these are different actions |
| M6 | Proof of consent | Consent records and their audit events are deleted with the child (F2). After the child is deleted there is no record that consent was ever given |
| M7 | Retention | No retention period is stated for sign-in records beyond "ended sessions and devices are removed after a day"; AI audit and safety rows have no approved period (F3, F8) |
| M8 | "I am the parent or legal guardian" | The product does not verify this (section 6) |

**Matches the code (tested)**

| Statement | Evidence |
|---|---|
| Use their own username and password | `enable_sign_in`, `sign_in_with_password` |
| Manage their credentials | parent can change the username and reset the password (`PATCH` and `POST .../sign-in/password/`) |
| Review active sessions | "Signed-in devices", every active session listed (`list_sessions`, `TestApprovedConsentText`) |
| Remotely sign out devices | per-session sign-out, sign out of all devices, forget a remembered device |
| Disable independent sign-in | pause (`suspend`) and remove (`remove_sign_in`) |
| Withdraw consent | `DELETE .../consents/child-sign-in/`, immediate |
| Educational progress is kept when sign-in is disabled | tested with `WorldState` |

## 5. Production activation stays gated

The owner decision approves the wording. It does not authorize release. Still open: the published
Privacy Policy and its content (M1 to M3, M7), legal review of this feature (section 6),
finding F2, live authentication testing against the real child pool, and Owner QA of the sign-in
flow (Owner QA of #104 has **not** passed).

## 6. Parental verification against COPPA: gap write-up

**This is an engineering reading, not legal advice, and not a statement that the product is or is
not compliant. It needs owner and legal review.**

What COPPA's verifiable parental consent rule (16 CFR 312.5) asks, in summary: before collecting
personal information from a child under 13, the operator gives the parent direct notice of its
practices (312.4) and obtains consent by a method reasonably calculated, in light of available
technology, to ensure the person giving consent is the child's parent. The FTC rule lists
examples, such as a signed form, a payment transaction that gives the account holder notice, a
call to trained staff, a video conference, checking a government-issued ID against a database
(deleting it promptly), knowledge-based authentication, or a facial-recognition match to an ID.
The rule also gives the parent the right to review and delete the child's information and to
refuse further collection (312.6), and requires reasonable security and limited retention (312.8
and 312.10). Whether this product is within scope, which exceptions apply and which method is
enough are legal questions.

What the product does today:

| Step | What it proves |
|---|---|
| Parent has a Cognito account (email sign-up, confirmed address) | Control of an email address. Not that the holder is an adult or a parent |
| Recent sign-in before consenting (`RequiresRecentAuthentication`, password again within 5 minutes, ADR-043) | The person at the keyboard knows the account password and the session is not stale. A child who knows or sees the parent's password passes this |
| Unchecked, required checkbox and a recorded timestamp | An affirmative statement was made. **A checkbox alone is not verification** |
| The parent chooses the child's username and password | Nothing about parenthood |

Gaps (none is closed by this change):

1. **No verification of parent status or adulthood.** Nothing in the flow is one of the methods
   above, or an equivalent the legal reviewer accepts. The recent sign-in is a security control
   against a stale session, not a parental verification.
2. **Direct notice to the parent** (312.4) is the consent text plus a Privacy Policy that does not
   exist yet (section 3). The notice must say what is collected, how it is used, whether it is
   disclosed, and how to review and delete it.
3. **Parental review and deletion of the child's information** exists in part (sessions, devices,
   removing sign-in, deleting the child profile, clearing AI history) but there is no single
   "review everything we hold about my child" export. Whether that is needed is a legal question.
4. **Proof of consent does not outlive the child** (F2/M6).
5. **Retention** is not fully set (F3, F8, M7).
6. **Consent is not renewed over time**, only when the version changes materially.
7. **Applies beyond sign-in.** AI use, speech and the learner summary (F1, F11) collect or process
   child information with no separate consent record.

Decisions for the owner and legal review: whether and which verification method is required before
production use with real families (for example a payment-card check or a signed form); who may
approve a material text change (what counts as "material" is decided by a person, not by code);
what the retention periods are; and whether a time-limited pilot with known families is acceptable
in the meantime. Until then do not describe the feature as COPPA compliant.

## 7. Deploy-time items (listed, not applied)

- Publish the Privacy Policy; set `LAI_PRIVACY_POLICY_URL` (https) in the deployment.
- To activate later: set `LAI_CHILD_SIGN_IN_CONSENT_VERSION=2026-12-20`. Nothing is activated by
  this change; with it unset the feature stays closed.
- No migration. No Cognito or IAM change.
