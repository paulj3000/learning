# My Island placeholder lighthouse: provenance record

Status: LAI-11, MLI-06, 2026-12-31. Owner decision D5 (approved, relayed by the manager): generate
an ORIGINAL placeholder lighthouse for local development and QA. This record is for LAI-14 (asset
record review) and LAI-13 (licensing and safety review). Neither has reviewed it yet.

| Field | Value |
|---|---|
| Asset id | `island-lighthouse-placeholder` |
| File | `react/public/models/island-lighthouse-placeholder.gltf` (self-contained glTF 2.0, one buffer as a `data:` URI) |
| Created by | This project (LAI-11 agent session), 2026-12-31 |
| Method | Generated in code by `islandLighthousePlaceholder()` in `scripts/generate-world-assets.ts`, from the project's own primitive builders (`buildCylinderPrimitive`, `buildConePrimitive`) and flat colours. Run with `npm run assets:generate`. |
| Third-party source | None. No download, no scan, no marketplace, no AI-generated model, no existing model file was opened or copied. |
| Licence | `original` (the manifest's own term for a project-made asset). Nothing is owed to anyone. |
| Attribution owed | None. |
| Size and polygon budget | 376 triangles (budget: under 500), 8 flat-colour parts, no textures, about 29 KB. About 4.9 m tall, 2.8 m wide at the base ring, to stand on one site plate (4 m square). |
| Placeholder marking | A bright magenta base ring marks it as an engineering placeholder, so it is never mistaken for the production model. |
| Where it shows | Only in a non-production build (`import.meta.env.PROD` is not true), only with `VITE_LAI_MY_ISLAND_ENABLED=true`, only when the snapshot says the lighthouse is `built` with the pending D5 reference. |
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

Not done: no Django asset record exists for it (the asset library is not touched by this PR), the
licence ledger `docs/ASSET_LICENCES.md` is not edited (it records third-party files), and no
visual check was made in a browser. UNVERIFIED: how it looks in WebGL.

Note: re-running the generator rewrites many existing model files (the committed files differ
from fresh output). This PR commits only the new file and leaves the others untouched.
