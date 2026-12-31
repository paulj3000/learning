# Parent consent and child-data privacy design (LAI-0308, gate G9)

- **Status:** Proposed. Draft for owner and legal review, **not approved**. Gate G9 stays open
  until the owner closes it; nothing in this document closes it or approves any consent text.
- **Owner:** Project owner (approval); legal reviewer (requirements and wording)
- **Last reviewed:** 2026-12-16 (re-reconciled against `main` `5d1653fa`, section 2.1)
- **Related ADRs:** ADR-019 (gate G9), ADR-022, ADR-039, ADR-042, ADR-075 (Reserved, on
  `feature/family-child-authentication`)
- **Related tickets:** LAI-0308 (Trello #29), LAI-0301, LAI-0602, LAI-0707, LAI-0711, LAI-1103c,
  #119 (OD-2)
- **Canonical sources:** [DECISIONS.md](../DECISIONS.md) ADR-019 "Open gates";
  [DATA_MODEL.md](../DATA_MODEL.md); [AI_AND_CHILD_SAFETY.md](../AI_AND_CHILD_SAFETY.md);
  [PRIVACY_AND_SAFETY_REVIEW.md](../PRIVACY_AND_SAFETY_REVIEW.md);
  [CHILD_PHOTO_STORAGE.md](CHILD_PHOTO_STORAGE.md);
  [engineering/security-policy.md](../engineering/security-policy.md)

This is a product and engineering design, not legal advice. Legal review decides what the law
requires and may replace any part of it.

## 1. What gate G9 asks for

ADR-019 (owner, 2026-10-17): "`ParentConsent` privacy design (LAI-0308). Consent is a legal and
privacy matter, not a player-profile attribute; it must be designed and approved before the
migrated platform handles live children's data." It blocks Phase 11 data migration and any
production traffic with real family data.

To close G9 the owner needs three things, all prepared here for review and none approved:

1. A complete list of the child data the platform stores (section 3).
2. A consent design: which purposes need consent, how it is recorded, versioned and withdrawn,
   and what happens to data when it is withdrawn (section 4).
3. Answers to the open questions only the owner and legal review can give (sections 5 and 6).

## 2. Reconciliation against `main` (2026-12-05)

Checked on `main` at `21569647` and on the local tracking ref of
`origin/feature/family-child-authentication` (`1d737a23`, #119, not merged).

| Item | On `main` | On #119 (not merged) |
|---|---|---|
| `ParentConsent` model | **Absent.** Only a field list in [DATA_MODEL.md](../DATA_MODEL.md) "ParentConsent" (`parentProfileId`, `consentType`, `version`, `granted`, `grantedAt`, `revokedAt`); never implemented in either backend | Present, deliberately narrow: `users.ParentConsent(ChildOwnedModel)` with `parent`, `purpose` (only `CHILD_INDEPENDENT_SIGN_IN`), `policy_version`, `granted_at`, `withdrawn_at`; one live consent per child and purpose; migration `0009_child_sign_in` |
| Consent enforcement | None. No route checks consent | Fails closed: no credential or child session without a live consent for `LAI_CHILD_SIGN_IN_CONSENT_VERSION`; production refuses any version not in `LAI_APPROVED_CHILD_SIGN_IN_CONSENT_VERSIONS` (empty) |
| Consent text | None | `docs/platform/CHILD_SIGN_IN_CONSENT_DRAFT.md`, draft, OD-2, owner and legal review pending |
| Consent audit trail | None | `users.ChildAccountEvent` (`CONSENT_GRANTED`, `CONSENT_WITHDRAWN`, action and time only) |
| Retention periods for AI audit and safety rows | Not approved; `ai_retention` refuses without one (LAI-0707, LAI-0711) | Unchanged |
| Tracker | `LAI-0308` unchecked; G9 open in `DECISIONS.md`, `architecture-rules.md`, the 2026-12-04 LAI 05 readiness reports | Unchanged |

**Verdict: not superseded.** #119 covers one consent purpose and says itself that "more purposes
arrive with the full consent design (LAI-0308, gate G9)". On `main` the platform records no
consent for anything. Production use with real family data stays blocked.

**Why this branch adds no model.** #119 is active, unmerged work that already defines
`users.ParentConsent` and the next users migration. A second model or migration here would collide
with it and restart work already in progress. The design below extends #119's shape; the code
lands after #119 merges and after the owner approves this design (section 7).

### 2.1 Re-reconciliation against `main` `5d1653fa` (2026-12-16, LAI-09, QA Stabilization Sprint)

This is the original 2026-12-05 design (PR #274, `e9d70022`), replayed onto `5d1653fa` and
re-checked line by line. Nothing in the table above has changed on `main`:

- `ParentConsent` and `ConsentPurpose` are still absent.
- No route checks consent.
- #119 is still open and unmerged (head `1d737a23`). LAI-13 is rebuilding it on a replacement
  branch, which will own `users.ParentConsent` and the next users migration. The rule in section 2
  still holds: this branch adds no model and no migration.

**Verdict: still not superseded.** G9 stays open.

Since 2026-12-05, `main` has gained:

- one child-linked model, `education.LearningPreferences` (LAI-AI-03), now in section 3.1;
- the parent's adaptive-learning switch, which also gates the AI learner summary;
- AI cost controls and per-route kill switches (LAI-AI-17);
- independent parent account deletion (AMP-03, `users.deletion.delete_parent_account`).

Each one is taken into account in sections 5 and 8.

## 3. Child data inventory

Every product model that holds a row about one child, directly or one hop away. "Content" means
something a child made or that describes them beyond game state; "metadata" means ids, codes,
counts and times. Deletion is the LAI-0602 cascade from `ChildProfile` unless the row says
otherwise. `lai/apps/users/tests/test_child_data_inventory.py` fails when a child-linked model is
added without a row here, so this list cannot silently fall behind the schema.

### 3.1 On `main`

| Model | What it holds | Kind | Retention today |
|---|---|---|---|
| `users.ChildProfile` | Nickname (free text, 30 chars), age band, avatar key, interests (closed list), reading mode, AI on/off, companion choice, avatar customisation on/off (parent switch, default off) | Content (nickname) and settings | Until the parent deletes the child |
| `users.ChildPhoto` | Metadata of an optional parent-uploaded photo; the image itself is in the private child photo bucket | **Content, most sensitive item** (photo of a child under 8) | Until replaced or deleted; noncurrent S3 versions expire after 7 days ([CHILD_PHOTO_STORAGE.md](CHILD_PHOTO_STORAGE.md) section 5) |
| `characters.ChildAvatarSelection` | The parts a child chose for the look of their avatar (slot to part key, from a closed published list; no free text, no photo) | Settings | Lifetime of the child (cascades when the child is deleted) |
| `characters.AvatarChangeEvent` | Who (parent or child) changed the child's avatar look or the customisation switch, what kind of change, and when; no part keys and no free text | Metadata | Lifetime of the child (cascades when the child is deleted) |
| `personal_island.ChildIslandSelection` | The look a child confirmed for one landmark site on their island (slot id and a variant key from a closed published list, plus a revision number; no free text, no photo). Whether a site is available is derived from existing records and never stored here | Settings | Lifetime of the child (cascades when the child is deleted) |
| `personal_island.ChildIslandSettings` | The parent's switch for whether the child's own session may change how their island looks (one on or off value, off by default) | Settings | Lifetime of the child (cascades when the child is deleted) |
| `personal_island.ChildIslandSettingsAudit` | That the parent changed that switch, from what to what, and when; no free text | Metadata | Lifetime of the child (cascades when the child is deleted) |
| `audio.ChildAudioSettings` | Saved audio mix (master and channel levels) | Settings | Lifetime of the child |
| `game_sessions.ChildGameplaySettings` | Platforming setting chosen by the parent | Settings | Lifetime of the child |
| `game_sessions.AdventureSession` | One play-through: adventure, step, status, times | Metadata | Lifetime of the child |
| `game_sessions.AdventureAction` | One attempt at one step (one hop, through the session) | Metadata | Lifetime of the child |
| `game_sessions.ChallengeAttempt` | A server-generated challenge: a snapshot of what the child was shown, the answer and the result | Learning record | Lifetime of the child |
| `game_sessions.PuzzleAttempt` | Puzzle attempts and results | Learning record | Lifetime of the child |
| `game_sessions.GameLaunchTicket` | Short-lived, single-use grant to open one region for one child | Metadata | Expires |
| `game_sessions.GameBrowserSession` | Game runtime credential: one parent, one child, one region | Metadata | Expires |
| `game_sessions.CoopSession` | Household co-op session, host parent (no child column; listed with its participants) | Metadata | Lifetime of the host parent |
| `game_sessions.CoopParticipant` | Which child took part in a co-op session | Metadata | Lifetime of the child |
| `education.SkillEvidence` | Evidence of a skill from an attempt | Learning record | Lifetime of the child |
| `education.SkillProgress` | Mastery per learning objective | Learning record | Lifetime of the child |
| `education.LearningPreferences` | The parent's learning-profile settings for one child: adaptive play on or off, preferred modality and session pace (closed choices, no free text). Off withholds the child's evidence from the AI learner summary | Settings | Lifetime of the child |
| `education.StoryArtifact` | A story the child made (title, scenes from curated choices); parent-viewable and parent-deletable | **Content** | Until the parent deletes it or the child |
| `analytics.LearningHistoryEntry` | Aggregated daily activity for one child: evidence count, correct count, skills and subjects practiced, realm slugs. Derived entirely from `SkillEvidence`; no free text (DS9 LAE) | Learning record | Lifetime of the child |
| `analytics.SubjectSnapshot` | All-time per-subject aggregation: evidence count, correct count, skills practiced and mastered, last practiced date. Derived entirely from `SkillProgress`; no free text (DS9 LAE) | Learning record | Lifetime of the child |
| `analytics.LearningRecommendation` | Evidence-based adventure recommendation: adventure slug, subject slug, skill code, reason code, priority. Computed from `SkillProgress` and the catalog; no free text (DS9 LAE) | Learning record | Lifetime of the child (stale rows deactivated, not deleted) |
| `scoring.AwardLedgerEntry` | Points and awards earned | Game state | Lifetime of the child |
| `scoring.ProgressionProjection` | Derived progression totals | Game state | Lifetime of the child |
| `scoring.ScoringErasure` | Activity record (hashed catalogue ids): which sources were already counted before a parent erased the scoring record, so they are not counted again. No name, free text or amount. Staff only, not exported. Hashes of public catalogue ids can be matched with a dictionary, so this is retained activity data, not "no personal data" (owner and legal question open) | Game state | Lifetime of the child; also removed by the staff clear |
| `inventory.InventoryItem` | Items the child holds | Game state | Lifetime of the child |
| `inventory.GrantedRule` | Rewards already granted (idempotency) | Game state | Lifetime of the child |
| `quests.QuestProgress` | Quest stage per child | Game state | Lifetime of the child |
| `progression.WorldChange` | Changes the child made to the world | Game state | Lifetime of the child |
| `progression.WorldState` | What the child discovered and where they last stood in the game world (not a real location) | Game state | Lifetime of the child |
| `progression.StoryProgress` | Story position | Game state | Lifetime of the child |
| `progression.NpcRelationship` | Relationship level with authored characters | Game state | Lifetime of the child |
| `regions.CastleVisitState` | Castle visit state | Game state | Lifetime of the child |
| `regions.CastleEventShown` | Display counter for ambient castle events | Game state | Lifetime of the child |
| `npcs.NpcConversationState` | Position in authored dialogue | Game state | Lifetime of the child |
| `seasons.SeasonalCompletion` | Seasonal events completed | Game state | Lifetime of the child |
| `ai.AIInteractionAudit` | One AI turn: route, model, intent code, validation and safety result, latency. Never text | Metadata about AI processing of the child's context | **No approved period**; `ai_retention` refuses to delete without one (LAI-0707) |
| `ai.SafetyEvent` | A safety disposition for a turn and its review status | Metadata, sensitive | **No approved period**; open events are kept until reviewed |
| `ai.AIUsageCounter` | Per-child and per-family request counters | Metadata | Pruned after two days |
| `speech.ApprovedUtterance` | Text the server approved to be spoken to the child (from a validated AI turn) | Server-generated text addressed to a child | Short-lived (`expires_at`); `speech_cleanup` not scheduled in production |
| `speech.SpeechClip` | Generated MP3 metadata; child-scoped clips carry `owner_child_id` (plain id, not a foreign key) | Generated audio for a child | Expires; child deletion removes them best effort after the database delete (`speech.services.purge_child`); a storage failure leaves them to expiry |
| `speech.SpeechUsage` | Per-child daily speech counts and sizes, never text | Metadata | No period set |

Parent-side, not child data but in the same privacy review: `users.ParentAccount` (Cognito `sub`,
display name, time zone; no email), `users.AuthSessionAnchor` (SHA-256 of a session id and its
`auth_time`). No model stores a child's birth date, legal name, email, contact details, location,
child-typed free text, or recorded voice.

### 3.2 Added by #119 (not merged)

| Model | What it holds | Kind |
|---|---|---|
| `users.ParentConsent` | Consent per child and purpose, policy version, granted and withdrawn times | Consent record |
| `users.ChildAccountEvent` | Audit of parent changes to sign-in and consent: action code and time | Audit metadata |
| `users.ChildCredential` | The child's sign-in in the child Cognito pool: issuer, `sub`, opaque provider username, parent-chosen login name, status, revocation line | **Identifier of the child** |
| `users.ChildDevice` | A remembered device: SHA-256 of a cookie, created and last-used times; no device name, user agent or IP | Metadata |
| `users.ChildPlaySession` | A child gameplay session: SHA-256 of a cookie, expiry, revocation | Metadata |

Amazon Cognito (child pool) holds the child's login name and password outside Django.

## 4. Proposed consent design (for approval)

### 4.1 Principles

1. **Fail closed.** A purpose that needs consent does not run without a live consent to the
   currently approved text. No approved text means nobody can consent and the feature stays off
   (the pattern #119 already uses).
2. **Per child, per purpose, per text version.** A new text version needs a new consent; an old
   consent is withdrawn, never silently upgraded.
3. **Given by an authenticated parent with a recent sign-in** (`RequiresRecentAuthentication`,
   ADR-043), through the owning parent's child-scoped route only (deny-by-default, CLAUDE.md
   section 10).
4. **Withdrawal is as easy as consent** and takes effect at once.
5. **Records are append-only** apart from `withdrawn_at`; the consent and its audit event never
   carry names, login names, tokens or free text.
6. **Consent is not a player-profile attribute** (G9 wording): it is its own model, never a flag
   on `ChildProfile`.

### 4.2 Model

Extend #119's `users.ParentConsent` rather than fork it. Add purposes to `ConsentPurpose` only as
the owner approves each one. Proposed candidates:

| Purpose | Covers | Today on `main` | Proposed rule (owner decides) | Effect of withdrawal |
|---|---|---|---|---|
| `CHILD_PROFILE_DATA` | Creating a child profile and keeping its progress and learning records (section 3.1 except the rows below) | Created with no consent record | Required before the first child profile is created, and for existing (migrated) profiles before their next use | Profile paused (`active = false`); deletion stays the parent's separate, explicit action |
| `CHILD_INDEPENDENT_SIGN_IN` | Child's own sign-in (#119) | Not on `main` | As #119: required; text in `CHILD_SIGN_IN_CONSENT_DRAFT.md` | Ends every session and remembered device (implemented on #119) |
| `AI_COMPANION` | Sending the child's authored context (age band, intent, step ids) to the AI model, and the audit and safety rows that result | `ChildProfile.ai_enabled` **defaults to on**, no consent record | Opt-in: `ai_enabled` effective only with a live consent | AI off at once (existing kill switch); existing audit rows follow the approved retention |
| `CHILD_PHOTO` | Optional profile photo | Opt-in by the upload action and field copy; no consent record | Required before the first upload | Photo deleted (existing `photos.delete_all_child_photos`) |
| `SPOKEN_AUDIO` | Generating speech of AI text addressed to the child (`ApprovedUtterance`, child-scoped `SpeechClip`) | No consent record | Owner decides whether it is part of `AI_COMPANION` or separate | Child-scoped clips and utterances deleted |

Proposed additions to the #119 model, each needing approval:

- A `notice_version` (the privacy notice the parent saw) alongside `policy_version`, if legal
  review asks for both.
- A link from `ChildAccountEvent` (or a general consent event) to the consent row, if legal review
  needs to prove which text a past consent referred to.

### 4.3 Configuration

One approved-version setting per purpose, following #119: `LAI_<PURPOSE>_CONSENT_VERSION` in the
environment, checked in production against a reviewed, in-code tuple of approved versions. Empty
by default, so a new environment starts with every consented feature off.

### 4.4 Existing families (Phase 11)

Amplify data imported under `amplify_import` has no consent record. Proposal: imported profiles
start paused for any consented purpose, and the parent is asked to consent at first sign-in after
cutover. The owner decides this together with gates G1 and G5.

## 5. Findings for the owner and legal review

Each is a question or a risk found on `main`. None is decided here.

| # | Finding | Evidence | Decision needed |
|---|---|---|---|
| F1 | AI processing is on by default for every new child, with no recorded consent | `lai/apps/users/models.py` `ai_enabled = models.BooleanField(default=True)` | Opt-in or opt-out for AI; whether consent gates it |
| F2 | Consent records and their audit events are deleted with the child: #119's `ParentConsent` and `ChildAccountEvent` are `ChildOwnedModel` (CASCADE), and also cascade from the parent | #119 `lai/apps/users/models.py` | Must proof of consent outlive the data it covered? If so, keep a minimal record without the child row (for example parent id, purpose, version, times) for an approved period |
| F3 | No approved retention period for AI audit and safety rows | `LAI_AI_AUDIT_RETENTION_DAYS` unset; [AI_SERVICE.md](../AI_SERVICE.md) section 12 has a recommendation | Approve periods (LAI-0711) |
| F4 | Child deletion removes child-scoped speech clips only best effort (`purge_child` after the database delete; a storage error is logged and left to expiry), unlike photos, which block the deletion. Expired clips are removed by `speech_cleanup`, which is not scheduled in production | `lai/apps/users/deletion.py`; `lai/apps/speech/services.py`; [LAI-LAMBDA-012-production-rollout.md](../processing/LAI-LAMBDA-012-production-rollout.md) D4 | Whether expiry is an acceptable fallback for erasure, and scheduling `speech_cleanup` |
| F5 | Photo encryption and erasure of noncurrent object versions | [CHILD_PHOTO_STORAGE.md](CHILD_PHOTO_STORAGE.md): SSE-KMS and version-delete rights left to G9 | SSE-S3 or SSE-KMS; whether a 7-day noncurrent version is acceptable after erasure |
| F6 | Processors the privacy notice must name | Amazon Cognito (parent and child pools), Amazon Bedrock (AI), Amazon Polly (speech), Amazon S3 (photos, speech), Amazon RDS (database) | Notice wording; where data is stored (G1) |
| F7 | `DATA_MODEL.md` field list for `ParentConsent` is parent-scoped (`parentProfileId`, `consentType`, `granted`); #119 is child-scoped | [DATA_MODEL.md](../DATA_MODEL.md) "ParentConsent" | Confirm per-child consent; update `DATA_MODEL.md` when the model lands on `main` |
| F8 | No automated inactivity retention for child profiles | [PRIVACY_AND_SAFETY_REVIEW.md](../PRIVACY_AND_SAFETY_REVIEW.md) section 7 | Accept for a time-bounded pilot only, or set a period |
| F9 | The child's nickname is the one free-text field about a child, and the child sign-in login name (#119) is a second; both are parent-chosen and copy says not to use the real name, but nothing enforces it | `ChildProfile.nickname`; `CHILD_SIGN_IN_CONSENT_DRAFT.md` | Whether guidance is enough |
| F10 | Deleting a parent account removes every Django row, but the Cognito user is deleted by the client afterwards: Django has no Cognito administrator right. If that client call fails, the parent's Cognito identity (sign-in email) outlives the account | `lai/apps/users/deletion.py` `delete_parent_account` docstring | Accept, or add a server-side or scheduled Cognito clean-up (an IAM change, gate G7) |
| F11 | The AI learner summary sends coarse mastery labels for the child's skills to the model. The parent can switch it off (`LearningPreferences.adaptive_enabled`), but no consent is recorded, and it is on by default | `lai/apps/ai/services/learner.py`; `education.LearningPreferences` | Whether `AI_COMPANION` consent covers the learner summary, or it needs a purpose of its own |
| F12 | A speech file URL is a short-lived bearer link (a signed token, 15 minutes by default), because an `<audio>` element cannot send a bearer header. Anyone holding the link can fetch the clip until it expires. Clips made from a child's own text are keyed per child and never shared between children | `lai/apps/speech/services.py`; `LAI_SPEECH_URL_TTL_SECONDS` | Whether this is acceptable for audio addressed to a named child |

Questions for legal review only, as listed in `CHILD_SIGN_IN_CONSENT_DRAFT.md` and extended:
which laws apply where the product is offered (for example COPPA, GDPR Article 8 and national
ages of digital consent, the UK Age Appropriate Design Code); whether an authenticated parent with
a recent sign-in is enough verification of the parent; whether consent must be renewed
periodically; accessibility and language requirements for consent screens; and whether learning
records (section 3.1) need their own purpose.

## 6. G9 closure checklist (owner actions; none done)

- [ ] Legal review of sections 3 to 5 and of `CHILD_SIGN_IN_CONSENT_DRAFT.md` (#119 OD-2).
- [ ] Owner decides the consent purposes in section 4.2 and findings F1 to F12.
- [ ] Owner approves retention periods (F3, LAI-0711) and photo encryption and erasure (F5).
- [ ] Approved consent texts and privacy notice written and reviewed.
- [ ] Code change (after #119 merges): approved purposes, enforcement, tests (section 7).
- [ ] Owner records the G9 decision in `docs/DECISIONS.md` and ticks LAI-0308 in
  `tasks/TASK_TRACKER.md`.

Until every box is ticked by the owner, the platform must not handle real family data in
production, and Phase 11 migration stays blocked.

## 7. Implementation plan after approval (not started)

1. Wait for #119 to merge; it owns `users.ParentConsent` and migration `0009`.
2. Add approved purposes to `ConsentPurpose`, a general grant and withdraw service in
   `apps.users` (generalizing #119's `grant_sign_in_consent` and `withdraw_sign_in_consent`), the
   per-purpose version settings and production checks, and the enforcement points: profile
   creation, the AI routes (`ai_enabled` effective only with consent), photo upload, speech.
3. Address F2 if the owner decides consent proof must outlive the child.
4. Tests: fail-closed without an approved version, new version needs new consent, withdrawal
   effects per purpose, tenant isolation (another family's child gives one answer), recent
   sign-in required, no names or tokens in records or logs.
5. Update `DATA_MODEL.md`, `PRIVACY_AND_SAFETY_REVIEW.md` and this document.

No AWS change, data migration or deployment is part of this plan; each would need its own
approval (gate G7).

## 8. Status of each finding on `main` `5d1653fa` (2026-12-16)

None is resolved. Every finding still needs an owner or legal decision, and none is superseded.

| # | Status | Evidence on `5d1653fa` |
|---|---|---|
| F1 | **Open** | `ChildProfile.ai_enabled` still `default=True` (`lai/apps/users/models.py:209`). Enforced server-side in the shared AI turn pipeline and in speech (`ai/services/pipeline.py`, `speech/integration.py`); the open question is consent and default |
| F2 | **Open** | Depends on #119, which is still unmerged; the LAI-13 replacement inherits the question |
| F3 | **Open** | `LAI_AI_AUDIT_RETENTION_DAYS` still unset by default (`config/settings/base.py:489`); `ai_retention` still refuses without it. The parent can clear a child's AI history at any time (`DELETE .../ai/history/`) |
| F4 | **Open** | `delete_child_profile` still purges speech best effort (`users/deletion.py:57`). No production timer for `speech_cleanup` or `ai_retention` (`docs/processing/LAI-LAMBDA-012-production-rollout.md` D4 and P4). Speech is off by default (`LAI_SPEECH_PROVIDER=disabled`), and clips expire after `LAI_SPEECH_CLIP_TTL_HOURS` (24) |
| F5 | **Open** | Child photo bucket still SSE-S3 (`infra/lib/childPhotoStorageStack.ts:76`) with 7-day noncurrent expiry |
| F6 | **Open** | Processors unchanged (Cognito, Bedrock, Polly, S3, RDS) |
| F7 | **Open** | `DATA_MODEL.md` updated in this PR to point here; the model is decided with #119's replacement |
| F8 | **Open** | No inactivity retention job exists |
| F9 | **Open** | Unchanged |
| F10 | **Open (new)** | See section 5 |
| F11 | **Open (new)** | See section 5 |
| F12 | **Open (new)** | See section 5 |

## 9. Coverage of the areas the design must address

| Area | Where it is addressed | Today on `main` |
|---|---|---|
| AI consent | 4.2 `AI_COMPANION`, F1, F3, F11 | Parent switch only, on by default, enforced server-side; no consent record |
| Child authentication (#119) | 3.2, 4.2 `CHILD_INDEPENDENT_SIGN_IN`, F2, F9 | Not on `main`; the replacement branch inherits this design |
| Data retention | 3.1 "Retention today", F3, F4, F5, F8 | AI audit and safety rows have no approved period; usage counters pruned after 2 days; speech clips 24 h, utterances 60 min |
| Account deletion | F4, F10; `users/deletion.py` | Child and parent deletion with a recent sign-in; photos block deletion until removed; speech best effort; Cognito user deleted by the client |
| Speech and audio data (Polly) | 4.2 `SPOKEN_AUDIO`, F4, F6, F12 | Text-to-speech only, of approved text. No child audio is ever recorded or stored. Off unless `LAI_SPEECH_PROVIDER` is set |
| Consent withdrawal | 4.1 principle 4, 4.2 "Effect of withdrawal" column | Nothing to withdraw on `main`. The nearest controls are the AI switch, adaptive play off, clearing AI history, photo deletion and child deletion |
| Tenant isolation | 4.1 principle 3, section 7 step 4 | Every child route resolves the child through the signed-in parent (deny by default, 404). Existing coverage: `test_tenant_isolation.py` and the per-feature cross-family tests. Once draft PR #494 merges, `lai/apps/users/tests/test_route_isolation_sweep.py` also sweeps every route and method. Any consent route must follow the same pattern and join that sweep |

G9 stays **open**. This document turns on no consent feature and approves no text; only the owner
and legal review can do either.
