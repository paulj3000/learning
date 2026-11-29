# Child sign-in: parental consent text (DRAFT for owner and legal review)

- **Status:** **Draft. Not approved.** Prepared for owner and legal review under OD-2 of ADR-075
  (2026-11-29). This text is not shown to anyone, and no version of it is listed in
  `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS`, so production refuses it. It is not legal
  advice: legal review decides what the law requires and may replace any of it.
- **Owner:** project owner (approval), legal reviewer (requirements and wording)
- **Last reviewed:** 2026-11-29
- **Related:** ADR-075, [FAMILY_CHILD_AUTHENTICATION.md](FAMILY_CHILD_AUTHENTICATION.md) section 8,
  LAI-0308 (gate G9)

## How the text is used

The parent sees this text in the family dashboard before turning on a child's own sign-in, and
gives consent per child. Django records the parent, the child, the purpose
(`CHILD_INDEPENDENT_SIGN_IN`), the text's version and the time (`ParentConsent`). A new version
needs a new consent. Withdrawing consent ends the child's sessions and remembered devices at once.
Going live takes three steps, in this order:

1. Legal review approves the wording and confirms the consent and privacy requirements (below).
2. A reviewed code change adds the approved version id to
   `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS`.
3. The owner sets `LAI_CHILD_SIGN_IN_CONSENT_VERSION` to that id in the environment.

## Draft text (version id proposed: `child-sign-in-2026-12-draft`)

> **Let [child's nickname] sign in on their own**
>
> You can give [child's nickname] their own username and password, so they can start their
> adventures without your account. You stay in charge.
>
> **What we keep.** The username you choose, when the sign-in was set up and changed, and when
> [child's nickname] signs in and out. Their password is kept by our sign-in provider, Amazon
> Cognito, and never by us. We never ask your child for their real name, email address, phone
> number or location. The username should not be their real name.
>
> **What your child can do.** Play their own adventures and see their own progress. They cannot
> change their password or username, see or change anything about your account or another child,
> talk to other people, or change any setting.
>
> **What you can do at any time.** Change the username or password, pause or remove the sign-in,
> sign them out on every device, choose whether "remember me" may be used, and withdraw this
> consent. Withdrawing ends every sign-in at once. Your child's progress stays unless you delete
> their profile.
>
> **How long we keep it.** Sign-in records last as long as the sign-in. Ended sign-in sessions are
> deleted after a day. Everything is deleted when you delete the child's profile.
>
> [ ] I am [child's nickname]'s parent or legal guardian, and I agree to let them sign in on their
> own as described here.

Copy rules applied: readable aloud, no em dashes, children are never called "users", no claim of
safety or compliance that has not been reviewed.

## For legal review to confirm

These are questions, not conclusions:

- Which parental consent rules apply where the product is offered (for example COPPA in the
  United States, GDPR Article 8 and national ages of digital consent in the EU and UK, and the
  UK Age Appropriate Design Code), and whether a sign-in by the child is a new collection of
  personal information that needs verifiable parental consent, or is covered by the account
  consent the parent already gave.
- Whether the parent's existing signed-in account (email ownership, recent sign-in) is enough
  verification of the parent, or whether a stronger method is required.
- Whether sign-in times and remembered-device records count as personal information about the
  child, and whether the retention above is acceptable.
- Whether the privacy notice must name Amazon Cognito as a processor holding the child's
  password and username.
- Whether consent must be renewed periodically or only when the text changes (today: only when
  the version changes).
- Accessibility and language requirements for the consent screen.

## Not decided here

The consent screen's design, the full privacy notice, and any other consent purposes (AI
features, voice, photos) stay with LAI-0308 (G9).
