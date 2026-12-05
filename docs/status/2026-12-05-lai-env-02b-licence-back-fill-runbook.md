# LAI-ENV-02b: legacy image licence back-fill runbook and owner decision D-5 (P2)

- Date: 2026-12-05
- Agent: LAI-14
- Ticket: Trello "[LAI-ENV-02b] Legacy image licence back-fill runbook and status" (continues
  LAI-ENV-02a, Trello #283, after the interrupted WSL job 6b0a2b43)
- Branch: `feature/lai-14-asset-management`, from `main` `21569647`. Not committed; left for
  integration review.
- Depends on: draft PR #268 (`feature/LAI-ENV-02a-image-licence-audit`), which holds the read-only
  `image_licence_audit` command, `apps/assets/licence_audit.py` and their tests. That code is not
  on this branch. LAI-17 combines the two at integration.
- Status: Development Complete (docs only). No code, no asset, no metadata and no AWS resource
  was changed. Nothing was imported, re-uploaded, published or bought.

## Changes

- `docs/ENVIRONMENT_ASSETS.md`
  - Section 6: the legacy remediation bullet now points to the runbook and to D-5.
  - New section 6.1, "Legacy licence back-fill runbook". This is the heading the docstrings of the
    command and `licence_audit.py` on PR #268 cite. It covers:
    1. running the report (`--in-use-only`, `--json`, `--status`), the summary, the five reason
       codes and the row and usage markers;
    2. the evidence the owner supplies, and what to do when there is none, or only an
       attribution licence (ADR-028);
    3. adding a new version with confirmed provenance through the Admin upload form. The same
       bytes are refused as `duplicate_version`, so the back-fill file must be byte-different (a
       fresh download, or a re-export or sanitized copy with the change recorded). Convert or
       Resize derivatives are not used for this;
    4. publishing the new version (the D-3 gate, `licence_required`) and making it the default,
       then repointing pinned (`[version]`) usages by hand;
    5. keeping the original `PUBLISHED` for rollback, with a note that rollback does not run the
       licence gate;
    6. re-running the report to check the result.

    No automatic import or rewrite of existing assets.
  - Section 9: new row **D-5, global `licence_required` enforcement: OPEN for the owner.** Options
    A to D and three questions are prepared. Nothing is decided. ADR-028 keeps CC-BY barred under
    every option.

## Consistency with PR #268

These were read from `origin/feature/LAI-ENV-02a-image-licence-audit` without a checkout:

- The flags, the summary fields, the order of `REASONS` and the row format match
  `image_licence_audit.py` and `licence_audit.py`.
- The runbook's steps follow that PR's test
  `test_the_runbook_back_fill_clears_the_in_use_list_and_keeps_the_original`:
  1. the same bytes give `duplicate_version`;
  2. a byte-different CC0 version is published and set as default;
  3. the original stays `PUBLISHED`, still listed, and no longer in use.
- Upload, publish, default and rollback behaviour was checked against `apps/assets/services.py`
  (`_refuse_unless_new_file`, `publish_version`, `set_default_version`, `rollback_to_version`,
  `republish_version`) and the Admin upload form (`admin.py` `UploadForm.provenance`) on this
  branch.

## Testing

- No file under `lai/apps/assets` changed, so no Python tests apply. Docs only.
- `python scripts/check_engineering_docs.py`: passed (75 governed documents, 780 relative links).

## Open

- **Owner: D-5.** Should `licence_required` become global, and when (`docs/ENVIRONMENT_ASSETS.md`
  section 9)? Any option other than A needs its own code ticket.
- Integration: merge PR #268 together with this branch. The runbook describes a command that
  exists only on #268.
- The back-fill itself (owner evidence, then new versions) has not started. It needs the report
  from a real environment, run by staff.
