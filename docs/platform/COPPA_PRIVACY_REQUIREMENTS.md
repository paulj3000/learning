# COPPA and privacy: outstanding requirements register

- **Status:** Draft register for owner and legal review. **This is an engineering reading of the
  repository. It is not legal advice and it does not say the product is, or is not, compliant with
  COPPA, GDPR or any other law.** No policy text is written here. Nothing here approves a consent
  text, closes gate G9 or authorizes a release.
- **Owner:** project owner (decisions), legal reviewer (requirements and wording)
- **Written:** 2026-12-30 (LAI-14), checked against `main` `e2aa8595`
- **Builds on, and does not replace:** [PARENT_CONSENT_PRIVACY_DESIGN.md](PARENT_CONSENT_PRIVACY_DESIGN.md)
  (data inventory, findings F1 to F12, G9 checklist), [CHILD_SIGN_IN_G9_CONSENT.md](CHILD_SIGN_IN_G9_CONSENT.md)
  (approved wording version `2026-12-20`, accuracy review M1 to M8, parental verification gap),
  [CHILD_SIGN_IN_CONSENT_DRAFT.md](CHILD_SIGN_IN_CONSENT_DRAFT.md),
  [../PRIVACY_AND_SAFETY_REVIEW.md](../PRIVACY_AND_SAFETY_REVIEW.md) and
  [../AI_AND_CHILD_SAFETY.md](../AI_AND_CHILD_SAFETY.md).
- **Who reads it:** the owner (decisions in section 6), the legal reviewer (section 5), and the agent
  who builds the Privacy Policy page (section 4).

## 1. The rule this register protects

**Production child sign-in stays OFF until the privacy review and the legal review are complete.**
The owner approved the consent *wording* on 2026-12-20. That approval is not a release
authorization (see section 5 of `CHILD_SIGN_IN_G9_CONSENT.md`).

What enforces it today, and what does not:

| Control | State on `main` | What it is |
|---|---|---|
| `LAI_CHILD_SIGN_IN_CONSENT_VERSION` | Empty by default (`base.py`). Feature closed until set | Deploy-time setting |
| `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS` | `("2026-12-20",)` | Code: production refuses any other version |
| `LAI_PRIVACY_POLICY_URL` | Empty by default. `config.settings.local` points it at `/privacy-policy` | Production refuses to start with a consent version set unless this is an `https://` address (`production.py`) |
| Legal review complete | **Not a code check** | Nothing in code knows whether legal review happened |

**Finding.** The version `2026-12-20` is already in the approved tuple. A deployment that sets that
one version and any `https://` address starts with child sign-in on, whether or not legal review is
done and whether or not the page at that address says anything correct. The gate is therefore
deploy-time discipline. The owner should decide whether to keep it that way or to require a second,
explicit setting (for example a "legal review recorded" flag the owner sets) before production
accepts the version. Do not set either variable in any deployed environment until section 6 is
answered.

## 2. Scope: who is a child here

Every child profile is aged 3 to 8 (`AgeBand` Sprouts, Pathfinders, Explorers), so every child is
under 13. No model stores a child's birth date, legal name, email, contact details, location or
recorded voice (inventory in `PARENT_CONSENT_PRIVACY_DESIGN.md` section 3, enforced by
`test_child_data_inventory.py`, which fails when a child-linked model has no inventory row). The
parent account is the contracting party; a parent has no email in Django (Cognito holds it).

Open for legal: which jurisdictions apply (COPPA is United States; whether GDPR, the UK Age
Appropriate Design Code or state laws apply depends on where families live and where the product is
offered), and whether use in a school setting is in scope. The repository does not decide this.

## 3. Requirements register

**Reading the table.** *State* is what I checked on `main`; "per design doc" means taken from
`PARENT_CONSENT_PRIVACY_DESIGN.md` section 8 (2026-12-16) and not re-run. *Decide* is who must
answer. The COPPA citations are the ones the existing G9 documents already use; legal confirms them.

| # | Area | State on `main` | Gap or open point | Decide | Source |
|---|---|---|---|---|---|
| R1 | **Notice to parents** (312.4) | The consent text exists (`child_consent_text.py`, version `2026-12-20`). **No Privacy Policy page or route exists** in `react/src`. The text links to `LAI_PRIVACY_POLICY_URL`, which is empty | Notice must say what is collected, how it is used, who receives it and how to review and delete it | Owner writes, legal approves | M1, `CHILD_SIGN_IN_G9_CONSENT.md` s3 |
| R2 | **Verifiable parental consent** (312.5) | A Cognito email account, a password re-entry within 5 minutes (ADR-043), an unchecked required checkbox and a timestamp | None of these proves the person is a parent or an adult. A checkbox alone is not verification | Owner and legal choose a method, or accept a time-limited pilot with known families | M8, G9 s6 |
| R3 | **Wording matches what is collected** | Approved wording lists none of: child username, Cognito identity, password-set time, coarse browser and system label per session, audit events | The Privacy Policy must carry them | Owner and legal | M2 |
| R4 | **Disclosure to processors** | Child password and username are held by Amazon Cognito (child pool). Other processors: Amazon Bedrock (AI), Amazon Polly (speech), Amazon S3 (photos, speech), Amazon RDS. Consent text mentions none | Name each processor and its purpose. Confirm the provider terms (no training on the data, region, retention) and that agreements exist. **Not verifiable from the repository** | Owner and legal confirm with AWS terms | M3, F6 |
| R5 | **Scope of consent** | AI is on by default for every new child (`ChildProfile.ai_enabled` default True). The AI learner summary sends coarse mastery labels to the model and is on unless the parent switches it off. Neither has its own consent record | Whether the sign-in wording covers AI and the learner summary, or each needs its own consent | Owner and legal | M4, F1, F11 |
| R6 | **Withdrawal** | Withdrawing consent ends every session and device at once but leaves the login name and the Cognito user. "Remove sign-in" deletes them | The wording must explain the two actions or merge them | Owner | M5 |
| R7 | **Proof of consent** | `ParentConsent` is a child-owned model (`users/models.py:564`) and cascades with the child; its audit events too | After a child is deleted there is no record that consent was given. Whether proof must outlive the child, and for how long | Owner and legal | M6, F2 |
| R8 | **Retention** (312.10) | `LAI_AI_AUDIT_RETENTION_DAYS` is unset (`base.py:517`), so `ai_retention` refuses to delete. Safety events have no period. No inactivity retention job for child profiles. Speech cleanup and AI retention have no production timer (per design doc) | Owner sets a period per data class. The Privacy Policy must not state a period that is not decided and implemented | Owner and legal | M7, F3, F4, F8 |
| R9 | **Parental review and deletion** (312.6) | Parents can list and end sessions and devices, pause or remove sign-in, withdraw consent, clear a child's AI history, delete a story, delete the child profile (cascade). Parent account deletion removes every Django row | **No single "show me everything held about my child" export.** If the Cognito deletion call fails after a parent account is deleted, the Cognito user may remain (F10). Speech clips are purged best effort (F4) | Legal says whether an export is required; owner decides F10 and F4 | G9 s6 gap 3, F4, F10 |
| R10 | **Data minimization** | The nickname and the child login name are free text chosen by the parent. Copy says not to use a real name, but nothing enforces it | Whether to enforce (blocklist, warning) or accept | Owner | F9 |
| R11 | **Photos** | An optional parent-uploaded photo of a child is the most sensitive item. The bucket uses SSE-S3; noncurrent versions expire after 7 days | Encryption choice and erasure of old versions | Owner and legal | F5 |
| R12 | **Speech links** | A speech file URL is a bearer token valid 15 minutes by default, because an audio element cannot send a header | Accept or shorten | Owner | F12 |
| R13 | **No child free text, audio, names or identifiers in logs** | The AI audit stores codes and results, never text (`AIInteractionAudit`). Several suites assert on captured logs (`caplog`) in the AI, children API, game launch and question studio tests. DS9 removed `child_id` from a signals log line during review of #596 | **I did not verify a repository-wide guard.** The rule is policy plus selected tests, not one enforced check. A log-content scan, or an owner decision to accept the current tests, is open | Owner | CLAUDE.md s13 |
| R14 | **Authorization** | Deny-by-default child-session route allowlist (`CHILD_SESSION_ROUTES`); the three parent-dashboard analytics routes are denied to child sessions (re-verified in #596); child progress is never publicly readable | Keep tested on every new route | Engineering | `users/child_session.py` |
| R15 | **No advertising, no sale of data, no child-to-child contact, no public profiles** | Out of scope for MVP (CLAUDE.md s12); no such feature found in the inventory | Legal confirms the notice can say so | Owner and legal | CLAUDE.md s12 |
| R16 | **Incident and breach process** | **Not found in the repository.** `security-policy.md` covers secure handling and secrets | A breach notification procedure and contact, if required | Owner and legal | none |
| R17 | **Parent contact for privacy requests** | **Not found.** No privacy contact address or process is recorded | The notice normally names a way to reach the operator | Owner | none |

## 4. What the Privacy Policy page must be accurate about (for LAI-12)

The page text is the owner's and legal's to write. The agent building the page supplies the route,
the layout and accessibility, and must not invent a sentence of policy. These are facts the text
must be consistent with. Where a fact is undecided the page must say nothing, and the owner must
decide first.

1. **Route.** A public page at the path the setting names (local uses `/privacy-policy`). Production
   needs an `https://` address in `LAI_PRIVACY_POLICY_URL`. No React route exists today.
2. **Who:** the operator and a privacy contact (R17, not yet decided).
3. **Data held about a child** (from the inventory): nickname, age band, avatar choice and look,
   interests from a closed list, reading mode, companion choice; play records and learning evidence
   (attempts, results, mastery by skill); game state (items, quests, world changes); stories the
   child made; optional parent-uploaded photo; with sign-in on, the child's login name, a Cognito
   identity, session and device records with a coarse browser label, and audit events (action and
   time). **Not held:** birth date, legal name, email, contact details, location, recorded voice, a
   child-typed message.
4. **AI and speech:** AI is on by default and the parent can turn it off per child; the model gets
   a bounded context and coarse mastery labels unless the parent switches the learner summary off;
   AI audit rows hold codes, never text; speech is generated server-side, short-lived and expires.
5. **Processors:** Amazon Cognito, Amazon Bedrock, Amazon Polly, Amazon S3, Amazon RDS (R4). The
   legal reviewer confirms how each is described.
6. **What a parent can do today:** review and end sessions and devices, pause or remove sign-in,
   withdraw consent, clear AI history, delete a story, delete the child profile, delete the parent
   account. **What they cannot:** export everything held (R9).
7. **Retention:** state nothing until R8 is decided and built.
8. **No claim of compliance, certification or safety guarantee** unless legal approves it.
9. **Readable by a parent:** plain language, accessible, no em dashes in user-facing copy (CLAUDE.md).

## 5. What legal review must cover

1. Whether COPPA applies as the product is offered, and which other regimes (R2 and section 2).
2. The parental verification method for production (R2).
3. Whether the sign-in consent is enough for AI, speech, the learner summary and analytics, or each
   needs its own (R5).
4. Whether the notice and consent wording are sufficient, including M1 to M8 (R1, R3, R4, R6).
5. Retention periods and whether proof of consent must outlive the child (R7, R8).
6. Whether a parent export is required (R9), and the Cognito deletion failure case (F10).
7. Processor terms with AWS for Bedrock, Polly, Cognito, S3 and RDS (R4).
8. Photo handling (R11) and the nickname and login name free text (R10).
9. Breach notification duties and the privacy contact (R16, R17).
10. Whether a time-limited pilot with known families is acceptable meanwhile (`G9` s6).

## 6. What the owner must confirm or decide

1. Keep production child sign-in OFF until sections 5 and 7 are complete. (Recorded here as the
   standing rule; the owner confirms.)
2. Whether to add a code check that requires an explicit "legal review recorded" setting (section 1).
3. Who writes the Privacy Policy text, and who in legal approves it. The page waits for this.
4. R2: the verification method, or a pilot limited to known families.
5. R5: one consent or several.
6. R7 and R8: the retention period for each data class, and whether consent proof outlives the child.
7. R9: whether an export is required and, if so, scope and format.
8. R10: enforce or accept the free-text fields.
9. R11, R12: the photo encryption and the speech link lifetime.
10. R13: accept the current log tests or ask for a repository-wide guard.
11. R16, R17: the breach process and the privacy contact.

## 7. Before production child sign-in is allowed

All of these, in order, each recorded by the owner:

- [ ] Legal review of sections 3 to 5 complete.
- [ ] Privacy Policy published at an `https://` address and matching section 4.
- [ ] Items R2, R5, R7, R8 decided and, where they change code, built and tested.
- [ ] M1 to M8 each closed or accepted in writing by the owner.
- [ ] Live authentication tested against the real child pool (not done; this repository has not
      called live AWS).
- [ ] Owner QA of the sign-in flow passed (it has not).
- [ ] The owner sets `LAI_CHILD_SIGN_IN_CONSENT_VERSION` and `LAI_PRIVACY_POLICY_URL` in the
      deployed environment, themselves or by an explicit instruction.

## 8. What this register does not do

It writes no policy and no legal conclusion. It changes no code, setting, consent record or gate.
It does not mark any item done. It did not call live AWS and it did not read any secret. R13 and R16
mark places where I looked and found no guard or document; they are not findings of compliance or
non-compliance.
