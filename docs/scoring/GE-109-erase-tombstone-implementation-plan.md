# GE-109 / #212: implementation plan for Option A (erasure tombstone)

- **Status:** Plan only. **No code.** It starts the moment the owner approves Option A of
  [the D6 proposal](../decisions-proposals/2026-12-30-scoring-erase-vs-rebuild.md) (#613, merged;
  the owner has not decided). If the owner picks another option, this plan is replaced.
- **Author:** LAI-12. **Reviewer:** LAI-14. **Baseline:** `main` 73aed4b6.
- **Rule:** a permanently erased source must never silently return in reconciliation. The
  production backfill stays a separate owner approval, after a dry run and verification (D10).
- **Delivery:** two small PRs, in order. (1) the tombstone and the erase; (2) the backfill dry-run
  adapters that honour it. Nothing changes a flag, a deployed policy or live data.

## 1. Data model (one table, one migration; the migration needs the owner's approval)

`apps.scoring.ScoringErasure`, child-owned like the other scoring tables (the `ChildOwnedModel`
base, so `child` is a foreign key; one row per child comes from a `UniqueConstraint` on `child`,
not a one-to-one; `for_child`; cascade delete with the child):

| Field | Meaning |
|---|---|
| `child` | foreign key (base class), `UniqueConstraint(child)`: one tombstone per child |
| `source_hashes` | `ArrayField` of text: `sha256(source_kind + "|" + source_ref)`, hex, sorted, unique |
| `first_erased_at`, `last_erased_at` | set on the first erase; `last_` on every erase |
| `erase_count` | small integer, staff-only, never shown to a parent |

No names, free text, amounts, currencies, policy ids or session ids. `source_ref` contents were
checked in every collector (`collectors.py`, `realms.py`): they are authored ids (adventure and
step slugs, region and chest or puzzle or pickup ids, learning objective codes, quest and world
slugs, reward rule ids, `region/n` for stars), never a session, attempt or other per-child id.
`SECRET_DISCOVERED` from `discoveries()` reads the child's saved world state, but
`WorldState.discovered_objects` has one writer, `record_discovery` (`discoveries.py:121`), which
raises `UnknownDiscovery` for any id outside the authored catalogue (`discoveries.py:96`), so a
client cannot write an arbitrary string there. Rows written before `record_discovery` existed are
not assumed to be authored; the test below is what holds the line. Deleted only by deleting the
child (cascade) or by the staff clear command. No other code path deletes or shrinks it.

## 2. Erase (parent route and staff command)

`ledger.erase_child_scoring(child)` becomes, in one transaction:

1. take the child-row lock (section 4);
2. hash `(source_kind, source_ref)` of **both** every fact from `collectors.collect(child)` (every
   collector, including `register_collector` extras, so no kind can be missed) **and** every
   ledger row about to be erased, so an entry whose source no longer collects (a retired quest, an
   unpublished area) cannot come back later;
3. upsert the tombstone, **merging** (union with the existing set; `first_erased_at` kept);
4. delete ledger rows and the projection as today (`erase_for_child`);
5. return counts only (entries deleted, sources recorded).

Idempotent and atomic. Works while `LAI_SCORING_ENABLED` is off (it needs no policy). A second
erase after more play unions in the new sources and never removes an earlier one.

`DELETE children/{id}/scoring/` returns 200 with `{"erasedEntries": n}` (was 204) so the client can
show the parent text; a child session still gets 401, another family's parent 404. Staff command
`manage.py scoring_erase_child <child-id> --reason "<text>"`: same function, requires the staff
group and a non-empty reason, logs counts only (no child id, no name).

## 3. Reconcile honours the tombstone (read side)

`reconcile.plan(child, policy)` drops facts whose hash is in the tombstone before `rules.decide`,
for every currency and every policy version (the hash is of the source, not the award key).
`scoring_reconcile` (including the dry run), live play hooks and the #212 backfill all call
`plan`, so one place covers them. Rebuild (`scoring_verify_projections --rebuild`) works from the
ledger and never reads or changes the tombstone.

## 4. Write-time check under a row lock (the race)

`plan` alone is not enough: a reconcile planned before an erase could write after it. So:

- Add one lock helper `ledger._lock_child_scoring(child)`: `select_for_update` on the child's
  profile row (the row already exists, so there is nothing new to create). **One lock order,
  everywhere: child row, then ledger entry, then projection.** `record_awards`, the staff
  reversal `record_correction` (`ledger.py`, which today locks the entry and then the projection),
  and `erase_child_scoring` all take the child row first.
- `record_awards` takes that lock first, loads the tombstone hashes, and skips any `Planned`
  whose source hash is in it, in the same transaction as the insert.
- `erase_child_scoring` takes the same lock, so an erase and a write are serialised: either the
  write lands before the erase (and is then erased) or after it (and is skipped).
- A writer that blocked on the lock while an erase ran finds the projection gone: `_lock_projection`
  creates or recreates it as it does for a first award, and the tombstone check then skips the
  erased sources, so nothing stale is written.

## 5. Staff clear (the only way back)

**All-or-nothing until D6 item 4a is approved:** clearing removes the whole tombstone for the
child; there is no per-source or partial restore, and no "undo this one erase". A finer restore
is part of the architecture the owner has not approved.

`manage.py scoring_clear_erasure <child-id> --reason "<text>"`: staff group and a reason
required; deletes the tombstone; the next reconcile re-derives. Logs counts only. A parent asking
for their record to return goes through staff.

## 6. Parent wording and API contract

- Confirmation: "This removes the stars and learning-point record for [child]. It will not be
  rebuilt. Adventures, the backpack, the world and the learning summary are not changed."
- Success: "The scoring record was erased. Adventures [child] has already played will not earn
  stars or learning points again. New adventures and new goals will earn as normal."
- No UI describes rebuilding. Wording is asserted verbatim in a test. Avoid em dashes.
- Frontend: a small parent-only "Erase scoring record" control in the Learning progress panel,
  behind the usual confirm dialog; hidden for a child session (the route already refuses it).

## 7. Tests (each with the mutant that must fail it)

| Test | Mutant that must fail |
|---|---|
| erase then reconcile: erased sources do not return; new sources do | `plan` ignores the tombstone |
| every `SourceKind` a collector can emit is tombstoned (fixture per kind) | one kind omitted from the hash set |
| erase while scoring is off, then enable and backfill: nothing erased returns | tombstone written only when a policy is active |
| second erase merges: first set kept, new sources added; erase, play, erase again | second erase replaces the set |
| race: a reconcile planned before the erase and written after writes nothing from erased sources | check only in `plan`, not in `record_awards` |
| tombstone keyed by source, so a new policy version or another currency does not revive it | hash taken of the full award key |
| rebuild and `scoring_reconcile` never create, change or delete a tombstone | rebuild deletes the tombstone |
| child session cannot erase (401); other family 404; first erase of an empty child is idempotent | auth check removed |
| confirmation and success text asserted verbatim | text changed |
| staff erase and clear need the staff group and a reason; log carries counts only | reason or group check removed |
| deleting the child removes the tombstone, through `delete_child_profile` too | tombstone `SET_NULL` not cascade |
| a staff reversal after an erase of the same source does nothing (child row lock, then entry, then projection) | reversal locks entry then projection, not the child row first |
| a writer that blocked on the erase finds no projection and copes, writing nothing erased | `_lock_projection` assumes the row exists |
| every `source_ref` the collectors emit for a fully populated child fixture is an authored id (it exists in the catalogue or authored placements), so a future collector that uses a per-child id (a session or attempt id) fails | a collector emitting a row id as `source_ref` |
| a ledger entry whose source no longer collects is still tombstoned (retired quest fixture) | hash set from `collect()` only |
| `test_no_progress_model_is_exposed_on_the_admin` and `test_child_data_inventory` list the new model | model registered in admin, or missing from the inventory |
| no export or serializer exposes `ScoringErasure` | a serializer added |
| replay of an erased source awards nothing and stays playable | replay path ignores the tombstone |

## 8. Privacy inventory row and Privacy Policy fact (for #606 and LAI-14)

- **Inventory row:** category "activity record (hashed catalogue ids)"; purpose "stop erased awards
  being counted again"; contains no name, free text or amount; retention "life of the child
  profile", deleted by child deletion or the staff clear; visible to staff only; not exported.
- **Source refs:** authored ids only, enforced by the `source_ref` test in section 7. Data written
  before `record_discovery` existed is not assumed authored.
- **Honest limit:** the hashes can be reversed with a dictionary of the public catalogue, so this
  is retained activity data, not "no personal data". The owner and legal question in the D6
  proposal (acceptable? alternative of a parent-chosen cut-off that stores no per-child set?)
  must be answered before the migration ships.
- **Privacy Policy fact:** "Erasing the scoring record keeps a private list of which activities
  were already counted, so they are not counted again. It is deleted when the child profile is
  deleted."

## 9. Dry-run backfill (second PR, after the first merges)

- `manage.py scoring_reconcile --dry-run` already counts without writing; the adapter honours
  the tombstone through `plan`, so a dry run reports "would record N, skipped M erased sources"
  (counts only).
- Output per run: children considered, facts, would-record, skipped-erased, would-record by
  currency. A second run reports 0 new. No write, no flag, no live data; any production backfill
  is a separate, explicit owner approval after Owner QA (D10).

## 10. What would change if the owner chooses differently

- Until item 4a is approved the staff clear is all-or-nothing (section 5).
- Option C (also erase the underlying progress) needs a different, larger plan and new parent
  routes for `SkillEvidence` and `WorldChange`.
- Option B is rejected (unsound for stars and mastery). Option D is not approved.

## 11. Not verified

This plan was written from reading `ledger.py`, `reconcile.py` and `collectors.py` on `main`
73aed4b6. The child-row lock ordering, the response status change from 204 to 200 and the
migration are design decisions to confirm in review, not tested facts.
