# Proposal: rebuilding the scoring ledger versus permanently erasing progress (D6)

- **Status:** Proposed. For the owner to approve **before any code**. Docs only: no code, setting,
  migration or data changes, and `#212` (GE-109) stays held until the owner approves an option.
- **Ticket:** [#201 GE-100](https://trello.com/c/ZOB6w4DK); gates [#212](https://trello.com/c/yxKpjgWC).
- **Owner decision 2026-12-30 (D6):** items 1 to 3 of the economy proposal are approved, subject
  to supported deletion and correction requirements. Item 4a ("as built, with honest wording") is
  **not** approved. The owner asked for a solution that distinguishes **rebuilding** the scoring
  ledger from **permanently erasing** progress, where anything shown to a parent as permanently
  erased **must not silently return in reconciliation**, documented with its effects on
  achievements, the backpack, mastery and world state.
- **Author:** LAI-12. **Reviewer:** LAI-14. **Baseline:** `main` d0de17e4.
- Parent of this document: [economy proposal](2026-12-30-economy-rewards-scoring-progression.md)
  section 3, D6, and gap 3 in section 2.4.

## 1. The problem, stated exactly

Awards are **derived**. `reconcile_child` reads the child's server records (collectors), decides
awards under the active policy, and writes any that are missing, keyed by
`v1|kind|ref|currency|group`. That is what makes replay, backfill and a missed live hook safe.

`DELETE children/{id}/scoring/` (`ledger.erase_child_scoring`) deletes the child's ledger rows and
projection and nothing else. The source records stay. So the **next** reconcile, which runs
after live play and in the backfill, finds those sources again and writes the same awards back.
A parent who saw "your child's scoring record was erased" would silently get it back.

That is one operation doing two jobs. They need two names and two behaviours:

| | **Rebuild** | **Permanently erase** |
|---|---|---|
| Who | The system, or staff (`scoring_reconcile`, `scoring_verify_projections --rebuild`) | A parent, or staff on a support request |
| Purpose | Make the ledger and totals match the records, after an outage, a missed hook or a repair | Remove what the parent asked to be removed, and keep it removed |
| Effect on awards | May write missing awards; never changes an existing one | Removes the awards; the removed sources may **not** earn again |
| Reversible | Yes (it is derived) | **No.** Only a documented staff correction can undo it, with a reason |

## 2. What exists today (verified in code)

- Erase: `DELETE scoring/` removes `AwardLedgerEntry` rows and the `ProgressionProjection`. Nothing
  records that anything was erased.
- Rebuild: `reconcile_child` re-derives; `scoring_verify_projections --rebuild` recomputes the
  projection from the ledger. Neither knows about an erasure.
- Parent-supported deletes that already exist, each its own route and all child-scoped:
  the backpack and granted reward rules (`DELETE inventory`), world state and discoveries,
  quest progress, NPC relationships, story artifacts, learning preferences, the scoring record,
  and the whole child profile (cascade). A child profile delete removes ledger and projection by
  cascade.
- Not deletable by a parent today (checked by listing every `def delete` view in `lai/apps`): the
  server's `WorldChange` rows, `SkillEvidence`, `SkillProgress` and adventure sessions or
  attempts, except by deleting the child. These are what scoring and the learning insights read.
- Achievements and trophies are **not stored by scoring**: they are the child's inventory
  (keepsake and set-completion items), projected live. Stars, Learning Points and the ledger are
  stored by scoring.

## 3. Options

### Option A. Erasure tombstone: remember **what** was erased, not what it was (recommended)

Add one small child-owned record, `ScoringErasure`, written in the same transaction as the erase:

- `erased_at`;
- a set of **source hashes**: `sha256(source_kind | source_ref)` of every fact the collectors
  can derive for the child at that moment (not only the ones already in the ledger, and
  independent of the policy and currency, so it also works while scoring is off).

Behaviour:

- **Permanent erase** (parent, or staff on request): delete ledger and projection, write the
  tombstone, all in one transaction. The response says plainly what happened (section 6).
- **Reconcile** drops any fact whose source hash is in the tombstone, then decides as today.
  Sources the child has not done yet, new content, and anything after the erase earn normally.
- **Rebuild** (reconcile and `--rebuild`) is unchanged and never removes or writes a tombstone.
- **Staff correction** (`scoring_correct`) is unchanged. A staff-only, reasoned command to
  **clear** a tombstone is the one way back, for a parent who asks for their record to return.
- The tombstone holds only hashes of content ids: no names, free text or amounts. It is **not**
  "no personal data": the hashed source set is a retained activity record after a "permanent"
  erase, and a hash of a public catalogue id can be reversed with a dictionary of the catalogue.
  See section 10 (owner and legal question, inventory row, Privacy Policy facts in #606).
- It is deleted only with the child (cascade). A **second erase merges** into it: the new set
  of derivable sources is unioned with the existing one, and `erased_at` keeps the first value
  (a `last_erased_at` is added). Nothing deletes or shrinks it as a side effect.
- **Write-time check.** The tombstone is consulted in `reconcile.plan` **and** again inside
  `ledger.record_awards`, in the same transaction, after taking a row lock on the child's
  tombstone (or the child row). A reconcile planned before an erase therefore cannot write
  after it.

**Why hashes of the source, not of the full key:** the full key includes the currency and the
stacking group, so a tombstone made under today's policy would miss an award from a different
policy later. The source (kind and ref) is what the child did.

**Cost:** one table and a migration (needs owner approval), a small change in `reconcile.plan`, a
route response change, and tests. No change to the engine, policy, award keys or collectors.

### Option B. A time watermark

Store `erased_at` only. Reconcile drops facts whose `occurred_at` is on or before it.
Simpler, but **unsound**: stars and mastery milestones are computed from current state, not an
event, so their `occurred_at` is "now" and would re-appear on the next reconcile. Rejected.

### Option C. Erase the underlying progress too ("reset my child's progress")

Make "erase" delete the sources as well (quests, discoveries, inventory, evidence), so nothing is
left to derive. Cleanest meaning of "permanent", but it also removes the child's world, backpack
and the learning record, which the parent did not ask to lose, and parents cannot delete
`SkillEvidence` or `WorldChange` today. Larger change, higher risk. Offered as a **separate,
optional** flow, not as the meaning of "erase the scoring record".

### Option D. Keep the current behaviour and say so (4a)

Not approved by the owner. Listed only to be complete.

**Recommendation: A**, with C kept as a possible later "reset progress" flow if the owner wants
it. A is the smallest change that makes the promise true: what the parent erased does not come
back, nothing else is touched, and rebuilding stays safe.

## 4. Effects of Option A

| Area | Effect of a permanent scoring erase |
|---|---|
| Stars, Learning Points, ledger, projection | Gone. Not re-created for anything the child had already done. New play after the erase earns as normal |
| Achievements and trophies | **Unchanged.** They are the child's inventory, not scoring |
| Backpack and granted reward rules | **Unchanged** |
| Mastery (`SkillProgress`, `SkillEvidence`) | **Unchanged.** The learning insights and LAE still show it. Learning Points are only the points record of it, so erasing them does not erase mastery |
| World state, discoveries, quests, world changes | **Unchanged** |
| Learning insights and LAE analytics | **Unchanged.** If a parent wants mastery history gone, that is option C or deleting the child |
| Replay | A replay of an erased source earns nothing (the tombstone holds it), exactly as a replay earned nothing before |
| New policy version | No effect on tombstones (they are keyed by source, not policy) |
| Deleting the whole child | Cascades the tombstone with everything else |
| Backfill (#212) | Honors tombstones. A backfill never re-derives an erased source |
| Staff correction | Still works on later awards; clearing a tombstone is an explicit, reasoned, staff-only action |

## 5. What reconcile may and may not re-derive

**May:** facts from sources the child created after the erase; facts for a source with no
tombstone (new content, a new quest); awards missing because of an outage or a missed hook;
projections from the ledger.

**May not:** any fact whose source hash is in the child's tombstone, in any currency, under any
policy version, by live play, `scoring_reconcile` or backfill.

**Never:** change or delete a tombstone as a side effect of reconcile or rebuild.

## 6. Parent wording (accurate and plain)

Replace the current "erased" implication with two clear actions in the parent area:

- **Erase scoring record** (permanent). Confirmation: "This removes the stars and learning-point
  record for [child]. It will not be rebuilt. Adventures, the backpack, the world and the
  learning summary are not changed." After success: "The scoring record was erased. Adventures
  [child] has already played will not earn stars or learning points again. New adventures and
  new goals will earn as normal."
- Nothing in the interface describes rebuilding to a parent: it is a system and staff action.
- A parent who wants everything gone is pointed to deleting the child profile (already
  supported) or, if built, option C.

## 7. Supported deletion and correction requirements

1. A parent can erase a child's scoring record at any time without staff (exists; becomes
   permanent under option A).
2. Staff can erase on a support request with the same behaviour, a reason, and no child data in
   the log (a small staff command; part of the code step, owner to approve).
3. Staff corrections stay append-only with a reason (`scoring_correct`, exists).
4. Clearing a tombstone is staff-only, needs a reason, and writes a log line with counts only.
5. Child deletion removes the tombstone, the ledger and the projection.
6. No log line or response carries a child's name, free text or a source id (counts only).

## 8. Tests the code step must include (for LAI-14's review)

- Erase then reconcile: the erased sources do not return; new sources do.
- **Every collector kind** is covered: for each `SourceKind` a collector can emit, a fixture
  child with that source is erased and does not earn it back.
- Erase, more play, then erase again: the second erase merges (the first set is kept, the new
  sources are added), and nothing earned between returns after the second erase.
- **Race:** a reconcile planned before the erase and written after it writes nothing from the
  tombstoned sources (checked at write time).
- A child session cannot call the erase route (401); another family's parent gets 404.
- The parent confirmation and success text is asserted verbatim, including the replay sentence.
- Erase while scoring is **off**, then enable and backfill: erased sources do not return.
- Erase then replay an erased source: nothing awarded.
- Rebuild (`--rebuild`) and `scoring_reconcile` never create, change or remove a tombstone.
- Erase, then a new policy version: tombstones still hold.
- Another family's child cannot erase or read it (404, as today); a second erase is idempotent.
- Child deletion removes the tombstone.
- Clearing a tombstone requires the staff group and a reason; without either it refuses;
  afterwards reconcile re-derives.
- Mutants: reconcile ignoring the tombstone; the tombstone keyed by the full award key; the erase
  not writing a tombstone; rebuild deleting a tombstone; **the check only in `plan` and not in
  `record_awards`**; a collector kind omitted from the tombstone set; a second erase replacing
  instead of merging. Each must fail a test.

## 9. Order of work if the owner approves Option A

1. Owner approves this document (and the migration).
2. A small code PR: model and migration, `erase_child_scoring` writes the tombstone, `reconcile.plan`
   honors it, staff commands, parent wording, tests. No policy or flag change.
3. Only then **#212** (backfill adapters and dry run), which must call the same reconcile.

## 10. What this proposal did not verify

No code was changed or run for this document. The "no parent route deletes `WorldChange`,
`SkillEvidence` or `SkillProgress`" statement is from listing the `def delete` views in
`lai/apps`, not from a request-level test. The tombstone is **not** claimed to hold no personal data.

### Owner and legal question

After a "permanent" erase the tombstone still records that this child did these things, as hashed
catalogue ids. That is a retained activity record, and the hashes can be reversed with a
dictionary of the catalogue. Questions for the owner and legal review: (1) is retaining it
acceptable under the COPPA and privacy position, and for how long (it lasts until the child is
deleted); (2) is the Privacy Policy statement "erasing the scoring record keeps a list of which
activities were already counted, so they are not counted again" sufficient; (3) is an
alternative acceptable that stores no per-child set, such as a parent-chosen "stop counting past
play" cut-off that is cleared with the next erase. The data inventory gets a row for the
tombstone (category: activity record, retention: life of the child profile, deleted by profile
deletion), and the facts go to the Privacy Policy work in #606.
