## LAI 16: asset adoption and missing-asset report (2026-12-12, `feature/lai-16-performance`)

**Status: Report complete (documentation only). Not owner acceptance.**

- Baseline `main` `8c888709`. Master card ENG-V1-00; asset row "realm adoption" of
  `docs/engineering/ENGINE-COMPLETION-MATRIX.md` (branch `claude/happy-hopper-nfj7c3`).
- Report: [`docs/assets/ASSET-ADOPTION-REPORT.md`](../assets/ASSET-ADOPTION-REPORT.md). It covers
  Treasure Rush, Storykeeper Castle, Firepeak, North Pole, Crocodile Creek and Welcome Harbor:
  hard-coded paths, missing ids and binaries, audio, duplicates, sizes, animation maps, collision
  and disposal, with file:line evidence.
- Main findings:
  - no React path bypasses the registry, and every placed id is declared;
  - 67 unique served-realm ids have no model binary;
  - 33 of the 107 declared cues have a file, in local development only;
  - `npc-pip-pirate` is over budget (3.3 MB, 73,642 triangles);
  - Orion and the Pip pirate variant have no Talk clip, and Chatty is frozen;
  - the parsed glTF and audio caches are never released;
  - an instanced-mesh geometry leaks when its load resolves after dispose.
- Method: scripts over `manifest.ts`, the region scene JSON and the Django declarations (with the
  cue modules evaluated), and glTF JSON reads of the bundled files. No runtime heap measurement:
  that is queue item 3.
- **Not done:** no code change, no AWS or S3, and no asset fetched or imported. Checks:
  `make docs-check` only.
- Next: validation tests (item 2); disposal (item 3) is per-realm opt-in to LAI-13's loader API, measured in its `stats()` shape; and
  registry adoption one realm at a time (item 4).
