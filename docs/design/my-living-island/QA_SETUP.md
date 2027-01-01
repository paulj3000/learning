# My Living Island: local Owner QA setup (draft, in progress)

Status: Draft. Local QA only. Merged to `main`; not released; no deployed flag. Written by
LAI-10; the screens and the placeholder lighthouse are LAI-11's and LAI-14's, so those rows are
marked "to be confirmed" until their heads settle. Nothing here enables a flag anywhere but your
own machine. Do not claim Owner QA passed from this note.

## 1. What you are testing

A child who has finished **Pip's Missing Treasure** (Treasure Cove) can open **My Island**, see the
lighthouse as "ready", pick one of three looks, and see it "built". Four more landmarks exist as
definition-only and are never available. Nothing the island does changes scoring, XP, coins,
stars or any other progress (decisions D1 to D15 in `OWNER_DECISIONS.md`).

## 2. Build the local stack (the branch under test)

Check out `main` (the whole My Living Island Phase 1 stack is merged there).

```bash
make up                         # local PostgreSQL on 127.0.0.1:5432 (Makefile target `up`, checked)
# The server flag is ON by default in code (owner decision 2026-12-31); set LAI_MY_ISLAND_ENABLED=false to turn it off.
# The client flag is ON by default too (react/src/features/my-island/config.ts); set VITE_LAI_MY_ISLAND_ENABLED=false and rebuild to turn it off.
# The export below only makes the default explicit.
export VITE_LAI_MY_ISLAND_ENABLED=true
cd lai && python manage.py migrate
python manage.py seed_my_island            # dry run: says what it would do
python manage.py seed_my_island --apply    # writes; refuses a non-local database host
python manage.py check_island_rules        # expected: prints the four definition-only slots and exits 1 (by design)
make runserver                  # Django on 127.0.0.1:8010 (DJANGO_DEV_PORT, Makefile)
make web                        # Vite on 5183 (VITE_DEV_PORT), proxying /api
```

`seed_my_island` is excluded from `seed_all` on purpose (flag-off, local only). Set the server flag to `false`
and the client flag to `false` (the exact string), and the feature disappears: no link, every island route
answers 404 after sign-in. With no seeded template the snapshot is 404 as well.

## 3. Get a child who qualifies

Sign in as a parent, create a child, and play **Pip's Missing Treasure** to the end (Pirate
Builder Bay, Treasure Cove). A child who has not finished it sees the lighthouse "undeveloped".

## 4. What you should see (backend, available now)

| Check | Expected |
|---|---|
| Child has not finished the quest | Lighthouse `undeveloped`, no options |
| Child has finished it | Lighthouse `ready` with three options (`default`, `variant-a`, `variant-b`) |
| Pick `variant-a` | Lighthouse `built`; picking it again changes nothing |
| "Reset appearance" | Back to the default look; the lighthouse stays `built` |
| Parent clears all quests for the child (`DELETE .../quests/`) | Selection removed, lighthouse `undeveloped`; finishing the quest again shows `ready`, not the old choice |
| Score reset only (`DELETE .../scoring/`) | Island, quest and world change untouched |
| Another family's child, or an unknown child id | The same 404 as a sibling |
| Both flags explicitly off | Island routes 404; nothing in the child home |
| Child may change appearance (parent setting, default off) | Turning it on needs a recent sign-in; a child session cannot change the setting |

## 5. Screens, 3D scene and the lighthouse model (to be confirmed by LAI-11 and LAI-14)

- Where the entry is: a **My Island** section on the child home (Welcome Harbor) behind the client
  flag. The scene (#680), the snapshot fetch (#696) and the web default (#699) are merged; the link reads "Visit My Island" and goes to `/island/<childId>/explore/my-island`. Not yet seen in a browser.
- The island scene and its exit ("Back to Welcome Harbor"): to be confirmed.
- **Placeholder lighthouse:** an original, project-owned model marked as a placeholder. It is served in
  every build. On a production build (`vite build`) it is never rendered. On the local dev server
  (`make web`), which is what this QA uses, a child whose lighthouse is built sees it
  (`placeholderAllowed` in `react/src/features/my-island/islandSlotsScene.ts`). The LOW quality setting skips the model. Not yet seen in a
  browser. Provenance record: `docs/assets/ISLAND-LIGHTHOUSE-PLACEHOLDER-PROVENANCE.md`.
- **Production lighthouse:** supplied by the owner. The intake checklist (format, budget, licence
  evidence, how the placeholder is removed) is a separate short doc owned by LAI-11 and LAI-14.

## 6. Where the checklist is

The step-by-step Owner QA checklist is `OWNER_QA_CHECKLIST.md` in this folder; this note only
gets the local stack running and says what to expect.

## 7. Operations

Run `manage.py check_island_rules` after every content import and after any change to a published
or retired definition's rule. A content change that drops or renames a quest makes a rule
unjudgeable, and a parent's quest clear then fails closed (a safe 503) for children with a selection
in that slot until staff fix it.

## 8. Known limits at this stage

- No browser, Playwright or WebGL run has been done by LAI-10 for any of this.
- CI has not been confirmed on every head at the time of writing.
- Four landmarks are definition-only by design; they never become available in Phase 1.
- A parent's quest clear returns a safe 503 if a slot with a selection has an unjudgeable rule;
  `check_island_rules` lists those slots.
