## LAI-13: NGE + DS9 combined integration plan and engine matrix

**Status:** Read-only analysis plus local dry run. Nothing merged, nothing pushed to either integration branch.
**Inputs:** `integration/nge-phase3` @ 88ef3958 (PR #549, draft), `integration/deep-space-nine` @ f9c676b9 (PR #561, draft), main @ 3ad87984. Owner QA baseline f0b9f4a5 is an ancestor of both and was not touched.

### 1. Gates (kept distinct)

Development Complete, Independent Review Complete, CAE Integration Complete, DS9 Integration Complete, Combined NGE+DS9 Integration Complete, Owner QA Complete (owner only), Authorized for Main Merge, Production Ready. This document claims none of them.

### 2. CI finding on DS9 f9c676b9: real, trivial, fixed in #572

Run 50223933133 failed in seconds, before any test ran.
- `npm run adr:check`: ADR-095 registry title had an extra "for Deep Space Nine".
- `ruff format --check`: 4 Markdown docs with Python code blocks (3 NBDE-00 docs, 1 QPE-00 status file).

Fix: draft PR #572 (base DS9, SHA 631e59c4, docs only). DS9's Django job has not been shown green on GitHub since; its local "9222 passed" claim is unverified by CI.

### 3. Branch topology

NGE is 99 ahead of main and 0 behind. DS9 is 42 ahead and 8 behind. They share merge-base 5f871cec, so neither contains the other.

### 4. Dry-run merge (NGE + DS9), local throwaway worktree

| Check | Result |
|---|---|
| Conflicts | 2, both keep-both: `lai/apps/quests/urls.py` (NGE `dad/next/` vs DS9 QPE-04 objectives and quest-journal routes), `docs/DECISIONS.md` (NGE ADR-086..088 vs DS9 ADR-091..096) |
| ADR numbers | No collision. NGE to 090, DS9 adds 091..096, ADR-097 free for CAE |
| Migrations | NGE adds none. DS9 adds 4 (analytics 0001, cape 0001/0002, living_world 0001). No overlap; `makemigrations --check` clean |
| `manage.py check`, `ruff check`, `ruff format`, `adr:check` | Clean once the #572 fixes are present |
| Pytest (npcs, quests, analytics, living_world, cape, education, regions, game_sessions, users, progression) | 4764 passed, 5 skipped, 1 failed |

**Combined-only defect:** `education/tests/test_ale_levels.py::test_no_caller_keeps_its_own_copy_of_known` fails because DS9's LAE (`analytics/services.py:205`) keeps a literal `(PROFICIENT, MASTERED)`. NGE's guard forbids that copy. Fix: `ale_levels.is_known(level)`. With it: guard plus analytics 100 passed. This can land only after the merge, since `ale_levels` exists only on NGE.

### 5. Flags

| Flag | Default | Engine |
|---|---|---|
| `LAI_WSE_ENABLED` | off, defined in `base.py` | WSE |
| `LAI_ALE_ENABLED`, `LAI_EML_ENABLED`, `LAI_DAD_ENABLED`, `LAI_DAD_AI_SELECTION_ENABLED` | off by `getattr(..., False)`, not defined in settings | ALE, EML, DAD |
| `LAI_LIFECYCLE_START_BACKSTOP` | off | lifecycle |
| QPE, NBDE, LWE, OIE, LAE, CAPE | no flag found | DS9 |

Risk: DS9 engines have no kill switch. DS9 adds child-session routes (`quest-journal/`, 4 `analytics/*` reads, `objectives/.../complete/`) that are live whenever merged. Owner decision needed on whether DS9 engines need flags before production. The undefined NGE flags work but are undocumented in settings, so a settings or deploy-config pass is advisable.

### 6. Eleven-engine matrix

| Engine | Branch | ADR | Code | Flag | Wiring state |
|---|---|---|---|---|---|
| ALE | NGE | 086 | `education/ale.py` | `LAI_ALE_ENABLED` | real port; `nge_adapters` stub unused |
| WSE | NGE | 087 | `game_sessions/wse.py` | `LAI_WSE_ENABLED` | real; stub unused |
| EML | NGE | 088 | `regions/mechanics.py` | `LAI_EML_ENABLED` | real; stub unused |
| DAD | NGE | 089 | `quests/dad` | `LAI_DAD_ENABLED` | real; "nothing calls them yet" |
| (NGE layering) | NGE | 090 | n/a | n/a | n/a |
| QPE | DS9 | 091 | `quests/qpe_service.py` | none | `npcs/qpe_adapter` catalog adapter, not registered |
| NBDE | DS9 | 092 | `npcs/` | none | LWE hook is a no-op; nothing calls `get_hook` |
| LWE | DS9 | 093 | `living_world` | none | models and API; hook unregistered |
| OIE | DS9 | 094 | `game/src/interaction` | none | game-side registry |
| LAE | DS9 | 095 | `analytics` | none | child reads; fix needed (section 4) |
| CAPE | DS9 | 096 | `cape` | none | registry, batches, preview |
| CAE | pending | 097 (LAI-09 reserves) | n/a | n/a | branches at f9c676b9 baseline |

Adapter stubs: no non-test code calls any `get_*_adapter`, `set_*_adapter`, `get_hook` or `get_adapter`. Completing them is wiring that changes behaviour, so it needs an owner or manager decision on which engine consumes first.

### 7. Proposed strategy

1. Merge #572 into DS9 (manager).
2. CAE branches rebase on or merge DS9 and go through LAI-14 review.
3. Build the combined branch as a new branch off DS9, never directly on either integration branch: merge NGE, keep both for the 2 conflicts, apply the LAE `is_known` fix, then run full gates at integration only.
4. NGE PR #549 CI red is the castle lectern flake; test-only fix #567 awaits the manager's OK.
5. Owner QA stays on f0b9f4a5 throughout. Never merge #549 or #561 into main.

### 8. Not done and not claimed

No full suite, frontend, Playwright or live check was run on the merged tree. The merged tree was run only through the 10 backend apps above, with local DB `lai_lai13`. GitHub CI on #572 is not yet observed.

### 9. Addendum: main now contains DS9 (incident, 2026-12-20)

PR #572 was merged into main (`c2c3b5dc`) by the merge-gate script, carrying DS9 into main. `integration/deep-space-nine` is restored at `3b4e416c`. Whether main keeps DS9 is an owner decision; this plan stays valid either way.

Read-only check after the incident (NGE head is now `b253b7bd`, moved from the `88ef3958` analysed above):

| Question | Result |
|---|---|
| Is DS9 `3b4e416c` an ancestor of main? | Yes |
| NGE vs main | 45 behind, 100 ahead, merge-base `897426af` |
| Conflicts merging NGE into main | The same 2 (`quests/urls.py`, `docs/DECISIONS.md`), both keep-both |
| LAE `is_known` fix | Still needed in either case: the NGE guard test meets DS9's LAE code wherever they meet |

- **If main keeps DS9:** NGE merges into main (or a branch off it) with the same 2 resolutions plus the LAE fix. The "NGE into DS9 first" step is moot, and NGE must not reach main without the owner's separate authorization.
- **If main reverts DS9:** the strategy in section 7 applies unchanged.
- Section 4 numbers were measured on NGE `88ef3958`, not re-run on `b253b7bd`.

### 10. NPC acceptance failures on clean baselines (owner decision 6)

CAE-02 reported 2 failures in `npc-2`, `npc-3`, `npc-4` (desktop) and said it had not checked a pristine baseline. Reproduced here on clean detached worktrees, flag off, own databases `lai_e2e_lai13a` and `lai_e2e_lai13b`, ports 8781/5181 and 8782/5182.

| Baseline | Result |
|---|---|
| `integration/deep-space-nine` `3b4e416c` | 16 passed, 2 failed, 2 did not run (identical to the CAE-02 figures) |
| main `254a84b0` | 14 passed, 3 failed, 3 did not run |

**Both CAE-02 failures are pre-existing and are not caused by CAE.** They fail on both clean baselines with the same assertions:
1. `npc-2-treasure.spec.ts:345` "a model that fails to load stands as a placeholder you can still talk to": the managed Pip is a placeholder (`[[true, true]]` holds), but `entityVisible('cove-pip')` is still `true` where the spec expects `false`. Read: the legacy Pip stays visible beside the placeholder. Not yet confirmed as a product defect or a stale spec; the NPC owner (LAI-10) decides.
2. `npc-3-castle.spec.ts:172` "accepting the offer goes to the castle quest flow": after "I have lots of ideas!" the button "Yes, I will help!" never appears (90 s timeout at line 185). Cause not established.

**A third failure, a regression on main only:** `npc-2-treasure.spec.ts:214` fails on main `254a84b0` (`aria-pressed` is `false` where the helper expects `true`, `support/coveStages.ts:152`), passes on DS9 `3b4e416c`, passes on main at `23bb1b0b`, and fails at `897426af`. Pinned to the merge of #569 (CC21, "a choose-answer quiz opens with nothing chosen"). The acceptance helper still assumes a pre-selected choice. T139 is not the cause. Needs a spec or helper update by the #569 owner.

Repro (per baseline worktree): `cd react && LAI_E2E_POSTGRES_DB=lai_e2e_<own> LAI_E2E_DJANGO_PORT=<own> LAI_E2E_VITE_PORT=<own> ../node_modules/.bin/playwright test -c playwright.acceptance.config.ts --project=desktop npc-2-treasure npc-3-castle npc-4-a11y`. This machine lacked `libnspr4`, `libnss3` and `libasound2`; they were unpacked from signed apt packages into a scratch folder and put on `LD_LIBRARY_PATH` (no root, no system change).

Not run: tablet project, the CAE branches themselves (CAE-02's own numbers match the DS9 baseline), flag on.
