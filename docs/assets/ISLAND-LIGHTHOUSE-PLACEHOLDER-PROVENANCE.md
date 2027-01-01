# My Island placeholder lighthouse: provenance record

Status: LAI-11, MLI-06, 2026-12-31. Owner decision D5 (approved, relayed by the manager): generate
an ORIGINAL placeholder lighthouse for local development and QA. This record is for LAI-14 (asset
record review) and LAI-13 (licensing and safety review). LAI-13's licensing and safety read was done on PR #680 head `3e94c5f3`: accepted as a development placeholder only, not a publishing approval. LAI-14's record review of the asset itself was done on head `45edc6ce`.

| Field | Value |
|---|---|
| Asset id | `island-lighthouse-placeholder` |
| File | `react/public/models/island-lighthouse-placeholder.gltf` (self-contained glTF 2.0, one buffer as a `data:` URI) |
| Author | This project, LAI-11 agent session, for the owner |
| Created on | 2026-12-31 |
| creationRecord | Generator function `islandLighthousePlaceholder()` in `scripts/generate-world-assets.ts`; PR #680 (`feature/MLI-06-island-host`), commit `ddcb6295` (cite the PR and the file path if history is rewritten); regenerate with `npm run assets:generate` (from the repository root; the generator writes minified JSON and the committed file is then formatted with Prettier like the other models, JSON-identical; the raw output is JSON-identical to the committed file; the committed file is Prettier-formatted, so it is NOT byte-identical to raw generator output: `npm run assets:generate` writes it unformatted, and Prettier must be applied before comparing bytes; verified by LAI-14). |
| Method | Generated in code by `islandLighthousePlaceholder()` in `scripts/generate-world-assets.ts`, from the project's own primitive builders (`buildCylinderPrimitive`, `buildConePrimitive`) and flat colours. Run with `npm run assets:generate`. |
| Third-party source | None. No download, no scan, no marketplace, no existing model file was opened or copied. The mesh is produced by deterministic project code (written by an AI coding agent session under the owner's direction); no generative model produced the geometry. |
| Licence | Project-made, like the other generated models (the manifest entry carries no `licence` field, by the manifest's own rule for generated originals). No third-party material was used and no third-party rights are known to apply; ownership is the project owner's, to be confirmed by the owner. |
| Attribution owed | None known. |
| Size and polygon budget | 376 triangles (budget: under 500), 8 flat-colour parts, no textures, about 29 KB. About 4.9 m tall, 2.8 m wide at the base ring, to stand on one site plate (4 m square). |
| Placeholder marking | A bright magenta base ring marks it as an engineering placeholder, so it is never mistaken for the production model. |
| Where it shows | Only in a non-production build (`import.meta.env.PROD` is not true), only while the web flag is on (`VITE_LAI_MY_ISLAND_ENABLED` is on unless set to `false`), only when the snapshot says the lighthouse is `built` with the pending D5 reference. |
| LOW render tier | The model is not fetched. The settled plate alone shows. |
| Production model | A later decision: openly licensed or original. Nothing is purchased, commissioned or requested from any artist. |
| Network | The model loads from the app's own `/models/` path. Nothing is fetched from another origin. |

## It ships in production builds (LAI-14 review point 1)
The file lives in `react/public/models/`, which Vite copies whole into every build, so the 29 KB
file is served in production even though nothing there loads it (the placeholder gate is off in a
production build, and the island itself needs the flag). Why this is acceptable for now: it is
original, contains no child data, is small, and is unreachable from any production code path.
Alternatives not taken: a build step that deletes it from `dist/` (new tooling, not approved) or
moving it outside `public/` (the shared asset loader and the manifest test serve and check
`/models/` paths). **Removal condition:** delete the file, its generator function, its manifest
entry and this record when the production lighthouse model replaces it (D5, later). **Owner-accepted 2026-12-31 (relayed by the manager): it is acceptable that the 29 KB placeholder
stays in production builds, unused, until the real model arrives.** The removal condition above
stands.

Committed file SHA-256 (Prettier-formatted bytes, as of PR #680 head `e12b5fcc`): `4a01851b1d0307e492c804bce7fe6e5d05e16561542ca49d07444dfed71b6bc7`.

## Django and the library (LAI-13 W3, and the manager's open question)
- It has NO Django asset library record (`apps.assets` Asset or AssetVersion). It is therefore not
  published through the licence gate, and it must never be published to children through the
  Django library without the `author`, `creationRecord` and `licenceEvidenceArchive` evidence the
  `original` rule requires (`lai/apps/assets/licence_audit.py`, `ORIGINAL_EVIDENCE_FIELDS`).
- The content export copies the whole `ASSET_MANIFEST` (`content-export/build.ts`), so a
  regenerated export lists it. `load_content` (`lai/apps/catalog/importer.py`, `_apply`) turns each
  entry into a catalog `ContentAsset` row only. It creates no `AssetVersion` and sets no
  `default_version`, and it never calls the publish gate. Read from the code; the placeholder is
  handled exactly like the other generated originals that already export. Its explicit
  `licence: 'original'` was removed from the manifest entry so that it does not become the one
  `ContentAsset` row with a licence of `original` and no evidence.
- `manage.py import_assets --from-bundled` (`lai/apps/assets/importer.py`, `import_bundled`) would
  otherwise upload every export-origin model with a bundled file as a validated, unpublished
  library version. The placeholder is on the explicit denylist `DEVELOPMENT_PLACEHOLDERS`, so it is
  reported as unresolved with the reason `development_placeholder` and no version is created
  (tested, dry run and real, whole bundle and by id). Remove the id from that constant when the
  production model replaces it. After `load_content` it has a definition with no version and no
  default version, and the resolver answers `unavailable` with no URL (tested).
- Served but never rendered in production: the placeholder gate is off in a production build, and
  no scene lists the model, so no scene preload fetches it (tested).

Not done: no Django asset record exists for it (the asset library is not touched by this PR),
and no visual check was made in a browser. UNVERIFIED: how it looks in WebGL. The licence ledger
`docs/ASSET_LICENCES.md` was updated for the generated-model count only (122 to 123); it records
third-party files and has no row for this one.

Note: re-running the generator rewrites many existing model files (the committed files differ
from fresh output). This PR commits only the new file and leaves the others untouched.
