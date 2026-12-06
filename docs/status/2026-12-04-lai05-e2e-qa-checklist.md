## LAI 05: end-to-end QA checklist for production readiness (2026-12-04, `main` `9dbbc6e2`)

Status: Prepared, not run. Browser and Playwright runs happen only at authorized merge or release
readiness; the owner's play-through is the acceptance. Use local development with synthetic test
parents and children only: no real children's accounts, personal information or production
credentials. Setup and seeding: `docs/status/2026-12-01-owner-qa-main-setup.md` (on `main` through
#165).

Columns: **Spec** is the browser acceptance spec in `react/e2e/acceptance/` that covers the row
(Playwright projects `desktop` and `tablet`; a phone width is set inside the specs that need it).
"Manual" rows have no automated coverage. Record per row: `main` SHA, browser and device,
viewport, pass or fail, and the GitHub issue for a failure.

### 1. Parent portal and authentication

| # | Check | Expected | Spec |
|---|---|---|---|
| P1 | `/` signed out, at phone, tablet and desktop widths | Sign-up and sign-in offered and working; no Amplify calls | `p0-navigation` |
| P2 | Sign up, confirm (`/confirm`), sign in, sign out | Each step works with a test parent; a wrong code or password gives a calm message | Manual (live Cognito) |
| P3 | Forgot password (`/forgot-password`) | Code sent, new password accepted | Manual (live Cognito) |
| P4 | `/home`: create a child (up to three), edit, choose avatar and age band | A fourth child is refused politely; age band drives content | Manual |
| P5 | `/home/children/:childId/dashboard` | Activity by skill, no raw transcripts; "progress from Django" after play | `integration`, `realm-explorer` |
| P6 | Cross-family isolation | A parent cannot reach another family's child through the app or the API | `integration` |
| P7 | Settings (`/home/settings`): voice, microphone, AI, retention | Saved and applied; no play-time limit anywhere (ADR-053) | Manual |
| P8 | Django down or slow | A friendly error, not an endless wait | `p0-navigation` |
| P9 | `/admin` from the app | Goes to Django Admin (`AdminMoved`); staff authoring only there | Manual |
| P10 | Child sign-in (#119, after it merges) | The child signs in with their own parent-managed sign-in; sibling and other-family access refused (#238); pause after 10 failures | Manual; Django tests in #119 and #238 |

### 2. Child portal and cross-adventure navigation

| # | Check | Expected | Spec |
|---|---|---|---|
| C1 | Profile select, Realms, Places and back, at each width | Every link works both ways; no dead ends | `p0-navigation` |
| C2 | `/island/:childId/realms`: filter, preview, lock | Filters without reload; a locked Realm shows its lock and hint and has no way in | `realm-explorer` |
| C3 | Direct Realm Explorer and Realm URLs on a fresh page | Load without going through the menu | `p0-navigation` |
| C4 | Treasure Cove from the Realm page | Launches in 3D; leaving returns to the Realms without a question | `realm-explorer`, `treasure-rush` |
| C5 | Crocodile Creek from Treasure Rush | The full checklist in `2026-11-30-tr2-09-creek-acceptance-package.md` section 3 | `crocodile-creek` |
| C6 | Storykeeper Castle: Pathfinder enters the 3D castle; a Sprout gets the card adventure first | As described; the 3D castle is a plainly worded second option for a Sprout | `p0-navigation`, `npc-3-castle` |
| C7 | Firepeak: trail map, stages, lava recovery, finish | GitHub #218, #219, #220 fixed; the finish button fits the stage | `firepeak` |
| C8 | North Pole (`/island/:childId/realms/...`) | Plays to the end; progress saved | **Manual** (no browser spec) |
| C9 | Heart and the remaining Phaser worlds (Bolt's Workshop, Clockwork Harbor, Dragon's Sanctuary, Fossil Ridge Camp, Pirate Builder Bay, Wonderwild Forest, Castle Writing Room) | Each opens and exits back to the island; bug fixes only (ADR-020) | Manual |
| C10 | Adventure log, Quest Journal, Library, Travel (`/log`, `/quests`, `/library`, `/travel`) | Completed missions and creations listed; travel goes to the chosen place | Manual |
| C11 | Pip and the other NPCs | Talk prompt, one live line, choices labelled, exits never covered | `npc-1-admin` then `npc-2-treasure`, `npc-3-castle`, `npc-4-a11y` |
| C12 | Leave island, adult exit | Reachable by keyboard and touch with any panel open | `portal-adult-exit`, `npc-4-a11y` |
| C13 | Reload in the middle of any realm | Resumes at the checkpoint; nothing granted twice | `crocodile-creek`, `treasure-rush` |
| C15 | Featured adventure on child Home (#263, after it merges) | A Pathfinder sees Treasure Cove featured; one click opens `/island/:childId/explore/treasure-rush-cove`; with an open session the card says "Keep going"; no nav overlap at 320, 375, 768 and 1440 px; staff change it in Django Admin | Manual (no spec yet) |
| C14 | Environment images (opt-in; no shipped scene uses them yet) | Test materials, sprites, decals, sky and particles draw; a missing image falls back to the authored shape | `environment-assets` |

### 3. Browsers, devices and responsive layout

| # | Check | Expected | Spec |
|---|---|---|---|
| R1 | Chrome desktop (1280 and wider) | All of sections 1 and 2 | `desktop` project |
| R2 | Tablet (iPad-class, portrait and landscape), touch only | Large controls; action button route through every puzzle | `tablet` project (`@tablet` tests only), manual for the rest |
| R3 | Phone at 375 px | No overflow or overlap; the 3D HUD fits | `realm-explorer`, `crocodile-creek` (layout); manual play |
| R4 | Safari on iPad and iPhone, Firefox and Edge desktop | Sign-in, Realms and one 3D realm work; WebGL starts or a friendly fallback shows | **Manual** (Playwright runs Chromium only) |
| R5 | A low-power device (4 cores or 4 GB) | The LOW render tier is chosen; play stays smooth | Manual (Wave H) |
| R6 | Gamepad | Move, jump and action in one 3D realm | Manual |
| R7 | Full screen and the camera View button | Exits stay uncovered | `npc-4-a11y`, `crocodile-creek` |

### 4. Accessibility (AP-10)

| # | Check | Expected | Spec |
|---|---|---|---|
| A1 | axe on the Realm Explorer, the dialogue panel and the parent pages | No WCAG 2.1 AA violations | `npc-4-a11y` (dialogue); manual axe elsewhere |
| A2 | Keyboard only | Every control reachable, a visible focus ring, no trap | `realm-explorer`, `npc-4-a11y` |
| A3 | Screen reader (VoiceOver on iPad, NVDA on Windows) | Named dialogs, one live line, labelled choices; sign-in forms announced | Semantics in `npc-4-a11y`; **a real reader pass is manual** (also a #119 item) |
| A4 | Reduced motion | No transitions in panels; the 3D camera calm | `realm-explorer`, `npc-4-a11y` |
| A5 | Muted, captions | Captions shown, no speech requested | `npc-4-a11y` |
| A6 | Non-jump route in every jumping realm | Each puzzle solvable by the action button, same reward | `crocodile-creek`, `treasure-rush` |
| A7 | Child-facing copy | Readable aloud; no em dashes; no time pressure or shaming | Manual |

### 5. Running the automated part (at authorized readiness only)

From `react/`, with a local PostgreSQL and the `POSTGRES_*` variables set (the specs use their own
`lai_e2e` database): `npx playwright test -c playwright.acceptance.config.ts e2e/acceptance/<spec>`.
Run `npc-1-admin.spec.ts` before `npc-2-treasure.spec.ts` in the same run. On a 4-core machine
the LOW render tier is chosen; `environment-assets.spec.ts` pins its tier.

### 6. Known gaps

- No browser spec for North Pole, the Phaser worlds, the adventure log or the parent settings.
- No cross-browser run (Safari, Firefox) and no real screen reader in CI.
- Live Cognito (sign-up, confirm, recovery, child sign-in) is checked only by hand.
