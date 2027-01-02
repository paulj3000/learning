# One command to set up a database: `manage.py seed_all`

Owner request, 2026-12-30: "Create a python3 manage.py command / task which will do ALL of the
seeding. This is for set up purposes." Not a ticket yet; the Trello card is the manager's.

```bash
cd lai
python manage.py migrate            # or let seed_all do it (step 1)
python manage.py seed_all --dry-run # the steps, in order; writes and reads nothing
python manage.py seed_all           # what the e2e harness does for local setup
python manage.py seed_all           # again: every step reports unchanged
```

## Seed and publish are different

- **Seed** creates the rows a command owns when they do not exist. It never edits and never
  deletes: a staff edit made in Django Admin survives every rerun. Regions are created **DRAFT**
  (invisible to children). NPC Manager characters are created **READY with no release**, so the
  runtime keeps serving its legacy NPCs.
- **Publish** makes seeded content live.
  - **Region publish** (`publish_*`, stage `publish`) is local development only: each command refuses
    unless `DEBUG` is on and the database is on loopback. `seed_all` runs them by default,
    exactly as the e2e harness does, so a local island has its Realms. `--seed-only` leaves
    the regions DRAFT.
  - **NPC release publish** (stage `release`) is `seed_npc_* --publish`: it freezes **every READY
    character**, including staff edits made since the last release, into a new active release.
    `seed_all` does **not** do this unless you pass `--publish`. (The harness does not either.)
    The command names any other staff content that would ship.

## Safety

- Refuses unless `DEBUG` is on **and** the database is on loopback. `--allow-nonlocal-i-understand`
  overrides it; the local-only steps (region publishers, environment fixture) are then skipped,
  never forced.
- `--dry-run` is allowed anywhere: it lists the steps and touches nothing.
- Stops at the first failure with a non-zero exit; the remaining steps print `not run`.
- Per-step summary: `ran`, `unchanged`, `skipped`, `failed`, `not run`. `-v 2` shows each step's own
  output (rows and keys only, never child data). An unexpected error is named by its type only.
- No AWS call and no secret: speech, AI and storage follow the settings (fake providers locally).
  The sound steps create cues only where audio **already exists** in the Asset Library.
- Licence and consent gates are untouched. Ada and Bo (ADR-098, limited-use reference humanoids)
  are seeded only by `--with cae-reference`, which runs the existing `seed_cae_reference` with the
  repository's generated fixtures. That step is local only (skipped, never forced, with the
  override flag), the command itself refuses S3, DEBUG off and a remote database, and it never
  confirms a licence. The owner does not confirm one either: ADR-098 and the owner's 2026-12-21
  decision permit the unconfirmed limited-use assets in development and Owner QA, and the player
  identities (FOX to Ada, OWL to Bo) link in the one run with `licence_confirmed_at` left empty.
  The step reports `unchanged` only once both identities are linked and AVAILABLE; if one is not
  (for example a partial earlier run), the step runs again and reports `ran`. The ADR-098 exception
  (`LAI_ALLOW_LIMITED_USE_REFERENCE_ASSETS`) is on only in `config.settings.local`. Under any
  other settings the gate stays closed: the files are stored but stay "awaiting owner licence",
  nothing is linked, and the step reports `ran` every time. That is the gate working, not an error.
- Staff groups (`ensure_*_roles`) **reset** a group to exactly its listed permissions, which would
  remove hand-made grants. `seed_all` therefore runs one only while none of its groups exist. If
  all exist the step is `unchanged`; if only some exist it is reported `partial` (naming the
  missing groups), nothing is run, and no group is reset. To create the rest, or to reset on
  purpose, run the command yourself.
- Never runs, even with the override flag: the production settings module, or an S3-backed
  \`LAI_ASSET_STORAGE\`, \`LAI_SPEECH_STORAGE\` or \`LAI_CHILD_PHOTO_STORAGE\` (a dry run still lists).
- A failed step's error text can name rows, so only its type is printed. Add \`-v 2\` for the text.
- The \`ran\` and \`unchanged\` labels are read from a step's output after it finishes. They are a
  report only and gate nothing. Output showing something was created or published always wins,
  so a mixed run is \`ran\`.

## Options

| Option | Effect |
|---|---|
| `--dry-run` | List the steps and the command each would run. |
| `--only A B` / `--skip A B` | Step names from the table below. `--only` does not pull in what a step requires. |
| `--with dev-scoring-policy` | Opt-in steps. The scoring policy is a DRAFT built from provisional development fixtures, never economy-approved. It creates a new version each run on its own, so `seed_all` creates it once. |
| `--publish` | Pass `--publish` to the NPC release steps. |
| `--seed-only` | Skip the local region publishers. |
| `--allow-nonlocal-i-understand` | Run with `DEBUG` off or a database off this machine. |

## The steps, in dependency order

The one list is `STEPS` in `lai/apps/core/seed_registry.py` (name, command, args, purpose,
requires). A step requires only steps earlier in the list; a test fails otherwise.

| # | Step name | Command | Stage | Requires | Purpose |
|---|---|---|---|---|---|
| 1 | `migrate` | `migrate` | schema | none | Apply the schema. |
| 2 | `load-content` | `load_content` | content | `migrate` | Import the versioned content export (Realms, Places, adventures, quests, NPC catalog). |
| 3 | `roles-content` | `ensure_content_roles` | roles | `migrate` | Content authoring groups. |
| 4 | `roles-assets` | `ensure_asset_roles` | roles | `migrate` | Asset library groups. |
| 5 | `roles-sound` | `ensure_sound_roles` | roles | `migrate` | Sound library groups. |
| 6 | `roles-speech` | `ensure_speech_roles` | roles | `migrate` | Spoken dialogue group. |
| 7 | `roles-npc` | `ensure_npc_roles` | roles | `migrate` | NPC Manager groups. |
| 8 | `roles-studio` | `ensure_studio_roles` | roles | `migrate` | AI Question Studio staff groups. |
| 9 | `seed-treasure-rush` | `seed_treasure_rush` | seed | `load-content` | Treasure Cove 3D Area rows (DRAFT). |
| 10 | `publish-treasure-rush` | `publish_treasure_rush` | publish | `seed-treasure-rush` | Validate and publish Treasure Cove (local development only). |
| 11 | `seed-crocodile-creek` | `seed_crocodile_creek` | seed | `publish-treasure-rush` | Crocodile Creek rows (DRAFT). |
| 12 | `publish-crocodile-creek` | `publish_crocodile_creek` | publish | `seed-crocodile-creek` | Publish Crocodile Creek (local development only). |
| 13 | `seed-firepeak` | `seed_firepeak` | seed | `load-content` | Firepeak Volcano rows (DRAFT). |
| 14 | `publish-firepeak` | `publish_firepeak` | publish | `seed-firepeak` | Publish Firepeak Volcano (local development only). |
| 15 | `seed-firepeak-heart` | `seed_firepeak_heart` | seed | `load-content` | The Heart of Firepeak rows (DRAFT). |
| 16 | `publish-firepeak-heart` | `publish_firepeak_heart` | publish | `seed-firepeak-heart` | Publish the Heart of Firepeak (local development only). |
| 17 | `seed-bolts-workshop` | `seed_bolts_workshop` | seed | `load-content` | Bolt's Workshop area and spawn point (DRAFT). |
| 18 | `publish-bolts-workshop` | `publish_bolts_workshop` | publish | `seed-bolts-workshop` | Publish Bolt's Workshop (local development only). |
| 19 | `seed-north-pole` | `seed_north_pole` | seed | `load-content` | North Pole village rows and character assets (DRAFT). |
| 20 | `publish-north-pole` | `publish_north_pole` | publish | `seed-north-pole` | Publish North Pole (local development only). |
| 21 | `import-castle-events` | `import_castle_events` | seed | `load-content` | Castle Director events (create-only; an edited event is never changed). |
| 22 | `seed-seasonal-events` | `seed_seasonal_events` | seed | `load-content` | The Christmas at the North Pole event (needs the North Pole Realm). |
| 23 | `seed-environment-fixture` | `seed_environment_fixture` | fixture | `roles-assets` | Original test textures and materials through the real publish path (local only). |
| 24 | `seed-speech-voices` | `seed_speech_voices` | seed | `migrate` | Starter voice profiles (keeper-quill, chatty, pirate-pip, narrator, tutor). |
| 25 | `seed-adventure-entry-speech` | `seed_adventure_entry_speech_lines` | seed | `seed-speech-voices`, `load-content` | Narration for the adventure entry dialog (synthesizes nothing). |
| 26 | `seed-castle-speech` | `seed_castle_speech_lines` | seed | `seed-speech-voices`, `load-content` | Storykeeper Castle narration lines (synthesizes nothing). |
| 27 | `seed-npc-pip` | `seed_npc_pip` | release | `seed-treasure-rush`, `seed-speech-voices` | Pirate Pip: character, dialogues (including the Pirate's Leap offer, TR17). (publish: `--publish`) |
| 28 | `seed-npc-quill` | `seed_npc_quill` | release | `load-content`, `seed-speech-voices` | Keeper Quill, Storykeeper's Castle. (publish: `--publish`) |
| 29 | `seed-npc-ember` | `seed_npc_ember` | release | `load-content` | Ember's castle visit. (publish: `--publish`) |
| 30 | `seed-npc-orion` | `seed_npc_orion` | release | `load-content` | Professor Orion, Storykeeper's Castle. (publish: `--publish`) |
| 31 | `seed-npc-firepeak` | `seed_npc_firepeak` | release | `seed-firepeak-heart`, `seed-speech-voices` | Heart of Firepeak NPCs. (publish: `--publish`) |
| 32 | `seed-npc-north-pole` | `seed_npc_north_pole` | release | `seed-north-pole`, `seed-speech-voices` | North Pole NPCs. (publish: `--publish`) |
| 33 | `seed-treasure-rush-sound` | `seed_treasure_rush_sound` | seed | `seed-treasure-rush`, `roles-sound` | Treasure Rush sound cues for audio that exists. |
| 34 | `seed-castle-sound` | `seed_castle_sound` | seed | `load-content`, `roles-sound` | Storykeeper Castle sound cues for audio that exists. |
| 35 | `seed-firepeak-sound` | `seed_firepeak_sound` | seed | `seed-firepeak-heart`, `roles-sound` | Heart of Firepeak sound cues and assignments for audio that exists. |
| 36 | `seed-north-pole-sound` | `seed_north_pole_sound` | seed | `seed-north-pole`, `roles-sound` | North Pole sound cues and assignments for audio that exists. |
| 37 | `seed-cae-reference` | `seed_cae_reference` | reference | `roles-assets`, `load-content` | Ada and Bo (limited-use reference humanoids), the lai-humanoid rig, parts, appearances. (opt-in `--with cae-reference`) |
| 38 | `seed-npc-cae-looks` | `seed_npc_cae_looks` | reference | `seed-cae-reference`, `seed-npc-pip`, `seed-npc-quill`, `seed-npc-orion` | CAE looks for Pirate Pip, Keeper Quill and Professor Orion on the reference bodies (create-only, keeps the legacy model; with the server flag off the NPC release is unchanged). (opt-in `--with cae-npc-looks`) |
| 39 | `scoring-dev-policy` | `scoring_load_dev_policy` | fixture | `migrate` | A DRAFT scoring policy from provisional development fixtures. Never economy-approved. (opt-in `--with dev-scoring-policy`) |

## Setup commands `seed_all` does not run

Each needs an input only an operator has, writes real child data, or reaches AWS. A test fails when
a new `seed_*`, `publish_*`, `ensure_*`, `import_*`, `backfill_*`, `add_*`, `load_*`, `migrate_*`,
`create_*` or `set_*` command is in neither the table above nor this one.

| Command | Why `seed_all` does not run it |
|---|---|
| `import_assets` | Needs a source (--from-bundled or --from-amplify) the operator names. |
| `import_sound_pack` | Needs a prepared sound pack on disk (--source). |
| `import_treasure_rush_environment` | Needs the licensed environment packs on disk (--source). |
| `import_treasure_rush_palm_trees` | Needs the Quaternius pack on disk (--source). |
| `import_amplify_profiles` | Imports an operator-supplied export of real parent and child data. |
| `migrate_amplify_asset_objects` | Copies objects out of the retired Amplify bucket (AWS). |
| `migrate_amplify_child_photos` | Copies child photos out of the retired Amplify bucket (AWS). |
| `create_admin_account` | Creates a staff login: needs a credential the operator chooses. |
| `set_admin_role` | Changes a named staff account's role: an operator decision. |
| `add_pip_pirate_variant` | Needs the owner's model file (--file); a one-off. |
| `backfill_castle_keepsakes` | Writes child progress records; an operator decision (--apply). |
| `backfill_bridge_repairs` | Writes child progress records; an operator decision (--apply). |
| `seed_npc_bolt` | DRAFT only (NBDE-16 phase 1): staff promote it; no runtime switch yet. |
| `seed_npc_harbor_master` | DRAFT only (NBDE-16 phase 1): staff promote it; no runtime switch yet. |
| `seed_npc_ticktock` | DRAFT only (NBDE-16 phase 1): staff promote it; no runtime switch yet. |
| `seed_my_island` | Flag-off, local only; dry run unless --apply. |

## Migrations that carry data

These run in `migrate` (step 1) and need nothing else: `avatars/0002_seed_identities`,
`catalog/0006_initial_content_revisions`, `education/0007_initial_challenge_revisions`,
`jobs/0003_contract_kinds`, `regions/0002_place_area_and_launch_points`,
`regions/0004_initial_area_copy_revisions`.

## The real order used today

- **e2e harness** (`tests/e2e/django_server.py`): migrate, `load_content`, Treasure Rush, Crocodile
  Creek, Firepeak, Heart of Firepeak (each seed then publish), `ensure_asset_roles`,
  `seed_environment_fixture`, `ensure_npc_roles`, `seed_speech_voices`,
  `seed_adventure_entry_speech_lines`, `seed_npc_pip`, `seed_npc_quill`. A test checks that this
  order is a subsequence of `STEPS` (the role groups are not an order). `seed_all` adds the rest.
- **README, local setup (step 7)**: `load_content`, then seed and publish Treasure Rush, Firepeak,
  Heart of Firepeak, North Pole. `seed_all` replaces that block.
- **Deployed environments** (`install-debug.sh`): not changed. Running `seed_all` on one needs
  `--allow-nonlocal-i-understand` and is an owner step.

## Adding a step (for example CAE, after PR #597)

1. Add one `Step(...)` to `STEPS` after everything it requires. Give it `requires`, `stage`, and
   `publish_args=("--publish",)` if it has a publish stage. If its command is not idempotent, give
   it `already_done`.
2. Add its command to the table above (a test checks).
3. If the command is a setup command you do not want run, add it to `EXCLUDED` with the reason.

CAE is entry `seed-cae-reference` (after PR #597). The NPC looks are entry `seed-npc-cae-looks` (`--with cae-reference cae-npc-looks`), the real
migration of Pirate Pip, Keeper Quill and Professor Orion; the e2e harness's `_pip_as_bo` is replaced
by it.
