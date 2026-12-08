# LAI-NAV-03 M-SEC-1: chapter records review (owner decision D5, option C)

- **Status:** Proposed changes for the owner's review; nothing applied to any deployed database
- **Branch:** `fix/LAI-NAV-03-firepeak-np-direct-entry` (#289)
- **Decision:** D5, option C (owner, 2026-12-08). LAI 05 inspects the local database read-only. The
  owner reviews these records in Django Admin before any deployed import. Admin-modified records
  are never replaced automatically, and conflicts are reported.

## What #289 changes

#289 changes one exported field on each of eight adventures: `locationSlug`. It moves each chapter
from its story-only pseudo-location to the secret Place it belongs to. Nothing else changes: titles,
steps, versions, age bands and every `WORLD_CHANGE` step payload (the saved-progress keys) are
identical to `main`. This was checked field by field against `main`'s `content/exported/adventures.json`.

| Record (`catalog.Adventure`, key `slug`) | Field | Old | New |
|---|---|---|---|
| `dragon-chapter-1-broken-path` | `locationSlug` | `ember-mountain` | `dragons-sanctuary` |
| `dragon-chapter-2-whispering-forest` | `locationSlug` | `ember-mountain` | `dragons-sanctuary` |
| `dragon-chapter-3-dragon-tracks` | `locationSlug` | `ember-mountain` | `dragons-sanctuary` |
| `dragon-chapter-5-save-the-dragon` | `locationSlug` | `ember-mountain` | `dragons-sanctuary` |
| `dino-chapter-1-fossil-dig` | `locationSlug` | `fossil-ridge` | `fossil-ridge-camp` |
| `dino-chapter-2-footprint-trail` | `locationSlug` | `fossil-ridge` | `fossil-ridge-camp` |
| `robot-chapter-1-gather-parts` | `locationSlug` | `robot-repair-reef` | `bolts-workshop` |
| `robot-chapter-2-build-it-back` | `locationSlug` | `robot-repair-reef` | `bolts-workshop` |

The dragon story has no chapter 4 adventure. The export manifest also stops listing
`ember-mountain`, `fossil-ridge` and `robot-repair-reef` as story-only locations;
`castle-secret-passage` stays.

### Database columns `load_content` would write, per export-owned row

- `location_slug`: old to new, as in the table.
- `location`: `NULL` to the Place row with the new slug. None of the old slugs has a `Location`
  record; all three new ones do.
- `source`: the stored export body, whose `locationSlug` changes.
- `published_revision`: a new published `IMPORT` revision (ADR-047).
- `world` is unchanged: it comes from the pack's `adventureSlugs`, which #289 does not touch.

## The safeguard (already in place, now tested for this change)

`apps/catalog/importer.py` never changes a row with `authority = DJANGO` (published in Admin). If
the export differs, it counts a conflict, lists it in the release report (`conflicts`), and keeps
the exported body as a draft revision for an administrator to review (ADR-047). Two tests in
`apps/catalog/tests/test_authoring.py` pin this case:

- `test_an_export_owned_chapter_moves_to_its_place`: an export-owned story chapter moves from a
  story-only slug to a Place.
- `test_a_django_owned_chapter_is_never_moved_by_an_import`: an Admin-published chapter keeps its
  old `location_slug` and has `location` `NULL`. The report lists `adventure tale` as a conflict,
  and the move waits as an `IMPORT` draft.

If a chapter is Django-owned, it stays on its story-only slug after an import. The Place page
(client content) still lists it and it still starts: session start does not check the URL's Place.
However, Django's Place catalog does not count it until an administrator publishes the move in Admin.

## Local result (LAI 05, 2026-12-08)

LAI 05 read the owner's local development database (release `ad97832c0724`, schema 3) and found:

- None of the eight is Admin-modified. Each is `authority` `EXPORT`, with a single `IMPORT`
  revision, which is the published one. The database has no Admin revisions.
- All three target Places exist.
- No `WorldChange` uses an old or a new slug.
- A `load_content --dry-run` of the schema 4 candidate export, run on a disposable copy, reported
  no conflicts. Its only Place changes were exactly these eight.

The deployed records are still to be reviewed by the owner in Admin before any deployed import.

## Read-only inspection (local database)

```python
from apps.catalog.models import Adventure

SLUGS = [
    "dragon-chapter-1-broken-path",
    "dragon-chapter-2-whispering-forest",
    "dragon-chapter-3-dragon-tracks",
    "dragon-chapter-5-save-the-dragon",
    "dino-chapter-1-fossil-dig",
    "dino-chapter-2-footprint-trail",
    "robot-chapter-1-gather-parts",
    "robot-chapter-2-build-it-back",
]
for row in Adventure.objects.filter(slug__in=SLUGS).values_list(
    "slug", "authority", "location_slug", "location__slug", "published_revision__origin"
):
    print(row)
```

Expected for an untouched database: `authority` `EXPORT` and a story-only `location_slug` on every
row. Any `DJANGO` row is a conflict for the owner to review in Admin. A deployed check must use the
same read-only query, only with the owner's authorization; a dry-run import writes, then rolls back.
