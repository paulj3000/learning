# npc-2-treasure.spec stands alone (test reliability)

Status: Development Complete (not integrated, not owner accepted).
Branch: `test/tr2-npc2-standalone` from `origin/main` (`d17b530f`). Test only. Requested by LAI 05
after a candidate job ran npc-2 without npc-1 (its `npc-1-pip*` pattern matched no file).

## Cause

`npc-2-treasure.spec.ts` assumed `npc-1-admin.spec.ts` had run first against the same e2e Django,
leaving NPC release 3 ACTIVE. The e2e server seeds Pip and Quill READY but unpublished, so run
alone there was no managed Pip:
- "exactly one Pip…" failed on `expect(read.release).toBe(3)`, and the four serial tests after it
  did not run;
- "a model that fails to load…" failed on its `toEqual([[true, true]])`, because no managed Pip
  appeared.

Children were never shared: every test mints its own parent and child (`mintParent` uses a random
UUID).

## Change

- `support/npcRelease.ts` (new): `ensureActiveNpcRelease(browser, request, parent, childId, area)`. It reads
  the child's runtime NPCs for the area. When no release is active (status other than 200, or
  release 0), it signs in to Django Admin as `e2e-npc-publisher` and publishes from the validate
  page, as staff would. It returns the active release number.
- `npc-2-treasure.spec.ts`:
  - the serial describe's `beforeAll` ensures a release, and the first test checks that release
    instead of the literal 3;
  - the placeholder test ensures one too, so it can run on its own (`-g`).
  - The two fallback tests mock the NPC route and need nothing.
  - The quest test is tagged `@tablet`, so the tablet project (which runs only `@tablet` tests)
    checks that Pip's line after a stage reward stays a non-modal bubble there too. It needs #213
    (the quest test is stale on `main` without it), so #217 merges after #213.

Order: npc-2 alone or after npc-1 both work. Running npc-2 BEFORE npc-1 in one Django is still not
supported: npc-1 expects its first publish to be release 1. Alphabetical file order keeps npc-1
first.

## Results (local, isolated `lai_e2e` PostgreSQL, swiftshader WebGL, desktop)

- npc-2 alone on a fresh e2e Django: 6 passed, 1 failed, 1 did not run. The failure is the quest
  test, which is stale on `main` since #102 and is fixed by #213 (independent of this PR). Before
  this change, the same run had 2 failed and 4 did not run (LAI 05's job).
- npc-1 then npc-2: 18 passed, 1 failed, 1 did not run (npc-1 12 of 12; npc-2 the same stale
  quest test). The helper finds release 3 and publishes nothing.
- With #213: `git merge-tree` merges the two branches without a conflict (the helper is in its own
  module, so the import lines #213 rewrites are untouched). The combined run is LAI 05's.
- Tablet, with #213 merged locally (not pushed): npc-2 on its own on a fresh e2e Django, the quest
  test passed in 45 s, with the release published by the helper.
- LAI 05 (scratch merge onto the candidate, not pushed): npc-2 alone 8 of 8, npc-1 then npc-2 21
  passed, typecheck and prettier clean.
- oxlint and prettier are clean on both files.
