## LAI 05 TR2-09: Crocodile Creek owner acceptance package (2026-11-30)

Status: Ready for the owner's play-through. Developer verification is complete; nothing here is
owner acceptance. Nothing is merged to `main` and nothing is deployed. The evidence log is
[2026-11-30-tr2-09-crocodile-creek-candidate.md](2026-11-30-tr2-09-crocodile-creek-candidate.md).

### 1. Candidate

- Branch `integration/2026-12-01-crocodile-creek`, built from `main` `d17b530f`. Creek layout v7.
  Frozen at `4f374f7e` (2026-12-01): only fixes for defects found on the candidate go in. The
  commit that adds this update changes documentation only.
- PRs, in merge order (every head below is the PR's current head and is in the candidate):

| Order | Area | PRs (head) | Owner |
|---|---|---|---|
| 1 | Engine and contracts | #164 `15b1da1d`, #167 `0e9a31e2`, #181 `38caf803`, #183 `d2ca3518`, #188 `319b8bb7`, #185 `fdf209db`, #192 `2e61927b`, #189 `01d17fcc` | LAI 04 |
| 2 | Learning validation | #186 `121837ea` (tests and docs) | LAI 06 |
| 3 | Asset declarations | #178 `b11705e0` (code and docs, no binaries) | LAI 07 |
| 4 | Creek gameplay | #166 `f96439ca`, #184 `76125a97`, #190 `5ff50876`, #191 `1a3e5e9b`, #193 `7d9d17a5` | LAI 01 |
| 5 | Defect fixes | #195 `ce07dcea` (exit link, GitHub #194), #196 `40312e31` ("Not quite" kept), #203 `e8e85292` (a solved cove stage no longer reopens as practice) | LAI 01 |
| 6 | Treasure Cove acceptance (GitHub #198 part 2) | #205 `03bd375a` (five-stage cove spec), #213 `3524c1c1` (Pip speaks after stage rewards; npc-2 spec) | LAI 01 |
| 7 | Browser acceptance spec | `integration/tr2-crocodile-creek-completion` `01e372e2` and its extensions | LAI 05 |

Not in the candidate: #119 (family sign-in, its own step), #165 (roadmap), #212 and #214 (test
fixes targeting `main` directly), and every Priority 2 or engine PR not listed above.

The merge order is dependency order. Conflicts were resolved by keeping both sides; LAI 04 reviewed
the three engine resolutions (details in the evidence log).

### 2. Test results on `4f374f7e`

| Gate | Result |
|---|---|
| Typecheck, lint (pre-existing warnings only), Prettier, ruff check and format (1535 files) | Pass |
| Docs check (69 documents, 757 links), ADR check (79 decisions) | Pass |
| Production build | Pass |
| Engine (`npm run test:engine`) | 911 passed |
| Vitest, the full suite | 6885 passed (614 files) |
| Django on PostgreSQL 18: `assets`, `audio`, `regions`, `game_sessions`, `progression`, `scoring`, `npcs` | 3915 passed |
| `makemigrations --check` | No changes (no migration in the candidate) |
| Browser: `crocodile-creek.spec.ts`, desktop and tablet | 33 passed, 4 skipped (fixme), 0 failed |
| Browser: `treasure-rush.spec.ts`, desktop and tablet | 10 passed, 1 skipped, 0 failed |
| Browser: `npc-1-admin.spec.ts` then `npc-2-treasure.spec.ts` (desktop; the tablet project runs only `@tablet` tests, one in npc-1) | 21 passed (12 + 8 desktop, 1 tablet) |
| Earlier, on `fe11a9e9`: Django, every app | 6098 passed, 3 skipped |
| Baseline on `main` `d17b530f`: Django, every app; `tests/deploy` | 6010 passed, 3 skipped; 300 passed, 6 skipped |

A first combined job ran `npc-2-treasure.spec.ts` without `npc-1-admin.spec.ts` (a file pattern
in the job matched nothing): 2 failed and 4 did not run. That was the job, not the candidate:
npc-2 needs the release that npc-1 publishes in the same test server (both spec headers say so;
LAI 01 confirmed). Run in the documented order, both passed 21 of 21. Pip's line after a stage reward is a
non-modal bubble (no dialog), asserted by `npc-2-treasure.spec.ts` on desktop (it has no `@tablet` test).

Environment: a loaded VirtualBox host, swiftshader WebGL, an isolated `lai_e2e` database and
seeded test parents only (no real accounts, no child data). No live AWS calls. The full Django
suite and `tests/deploy` ran on `main`; the candidate changes no deploy script and no app outside
the six above.

### 3. Creek acceptance checklist

Browser-verified (developer) means the acceptance spec passed on the candidate. The owner column is
for the play-through.

| # | Check | Browser-verified | Owner |
|---|---|---|---|
| 1 | Realm Explorer launches Treasure Rush; the creek opens with no scene or WebGL errors | Yes | ☐ |
| 2 | Enter the creek; "Go back to Treasure Cove" opens the cove; Leave island opens the realms | Yes | ☐ |
| 3 | Walk and jump with the keys; camera View; full screen; a 375 px phone and a tablet | Yes | ☐ |
| 4 | L1 number stones: a jump-landing in order answers (LAND); a wrong order says "Not quite" | Yes | ☐ |
| 5 | L1 by the reed-walk posts and the action button (the no-jump route), same reward | Yes | ☐ |
| 6 | L2 pattern pads by bouncing on the drums (BOUNCE), or by the action button | Yes | ☐ |
| 7 | L3 grotto bells by a head bump (BUMP), or by the action button; the chest opens; one Pearl | Yes | ☐ |
| 8 | Falling in the water: a splash, back on the last checkpoint, nothing lost | Yes | ☐ |
| 9 | Reload resumes at the checkpoint and keeps the Pearl; replay is practice and grants nothing | Yes | ☐ |
| 10 | Doubloons: "Doubloons: N of 20", kept across a reload, never granted twice | Yes | ☐ |
| 11 | Crates by stomp or action; the secret tunnel and cavern; the cavern door waits for L2 | Yes | ☐ |
| 12 | The Bouncing Coconut (higher jump) and the high nest | Yes | ☐ |
| 13 | The rolling-log lane: a warning before it rolls; a touch returns the child to a checkpoint | Yes | ☐ |
| 14 | 5 to 10 minutes of play that is complete, enjoyable and accessible | No (owner only) | ☐ |
| 15 | Sound: cues and ambience (silent until the TR2-07 sounds are published; see section 5) | No | ☐ |

Not testable yet (fixme in the spec): the cove trail portal (owner decision, cove v11); a mid-air
key release onto a stone (the test cannot drive it reliably); Relaxed resting the logs (not in this
candidate); choosing Relaxed or Challenge in the app (no UI, GitHub #187).
Not covered by the browser run: a gamepad (the spec drives keys, the action button and touch
viewports only), and audio (silent until published). Both are part of the owner's play-through.

### 4. Learning verification

LAI 06's matrix, [TR2_CROCODILE_CREEK_LEARNING_MATRIX.md](../scoring/TR2_CROCODILE_CREEK_LEARNING_MATRIX.md)
(#186), checks the server side: every answer method (LAND, BOUNCE, BUMP, ACTION) earns the same;
Django is authoritative; falls and recoveries are never evidence; replay records nothing; rewards
are single and safe under concurrent submissions; motor and academic difficulty are independent.
The matrix was written before increments 3 and 4; its "not built" rows for BOUNCE, BUMP and the
doubloon count are now built on the candidate and pass in the browser (checklist 6, 7, 10). One
owner item from the matrix stands: the "earlier wrong answer" support rule counts within one visit.

### 5. Asset readiness

LAI 07's record, [TREASURE_RUSH_2_CREEK_ASSET_READINESS.md](../TREASURE_RUSH_2_CREEK_ASSET_READINESS.md)
(#178): the creek's models and 23 CC0 sounds are licensed and validated in local development only.
Nothing is in shared storage. In the browser the scene draws bundled models and stand-ins (logged
as "unavailable in the asset library (expected until it is published)"), and the sound cues stay
silent. Snappy is a stand-in (owner decision); the waterfall is a translucent plane until the
material runtime exists. Publishing to a shared environment needs the owner (TR2-07).

### 6. Known defects and follow-ups

| Item | Stream | Owner | State |
|---|---|---|---|
| A running jump from the bank overshoots the 1.2 m stones (standing jumps land) | TR2 tuning | LAI 04 | After the gate; owner sign-off |
| Relaxed does not rest the rolling logs | TR2 | LAI 01 | After #192 reaches `main` |
| Crate, power-up and log sound cues | TR2 | LAI 01 | Follow-up |
| No UI to choose Relaxed or Challenge | TR2 | Unassigned | GitHub #187 |
| `realm-explorer.spec.ts` and `p0-navigation.spec.ts` expect the pre-#104 wording | Owner MVP QA (not TR2) | LAI 05 | GitHub #198; PR #212 (test-only, CI green) |

Fixed on the candidate and browser-verified: #128 (straight-down landing), #194 (exit link), #197
(the doubloon count over the desktop View button), the log-lane recovery point, walls drawn the
size of their colliders, a bounce race on the pads. Checked and not a defect: the bank splash at
z 11.4.

### 7. Start it and test it locally

From a checkout of `integration/2026-12-01-crocodile-creek`, with the local PostgreSQL running (`make up`):

```sh
make migrate
cd lai
../.venv/bin/python manage.py seed_crocodile_creek     # create-only; upgrades an older layout to v7
../.venv/bin/python manage.py publish_crocodile_creek  # development only
cd ..
make runserver   # Django on DJANGO_DEV_PORT
make web         # React on http://localhost:5183
```

Sign in as a local test parent, choose a child, open the Realm Explorer, then Treasure Rush, then
`/island/<childId>/explore/crocodile-creek` (there is no cove portal yet).

Browser acceptance (its own Django and database, `lai_e2e`; set the `POSTGRES_*` variables for a
local PostgreSQL and `LAI_E2E_PYTHON` for a working Python):

```sh
cd react
npx playwright test -c playwright.acceptance.config.ts e2e/acceptance/crocodile-creek.spec.ts
```

### 8. Owner decisions needed

1. The play-through: accept, or not, the creek as a complete, enjoyable, accessible 5 to 10 minute
   experience (checklist 14). Later chapters wait on this, not on unit tests.
2. Merge authorization for the candidate's PRs to `main` (section 1), in the order above.
3. #196's Treasure Cove change: the "Not quite" line is kept when a wrong option is reopened
   (recommended).
4. Cove layout v11: the trail portal from Treasure Cove into the creek.
5. TR2-07: shared publication of the creek models and sounds, and the source-file transfer.
6. Snappy's model (asset readiness section 7).
7. Assigning GitHub #187 (the setting UI); merging #212 and #214 (test fixes for `main`, GitHub #198).
8. The learning matrix's open items: "courses completed" on the dashboard, the per-visit support
   rule, the "Mastery by area" skill list.

The roadmap (`docs/REALM_REDESIGN_ROADMAP.md`, PR #165) carries the full decision list, including
ADR-078 and the Priority 2 design decisions.
