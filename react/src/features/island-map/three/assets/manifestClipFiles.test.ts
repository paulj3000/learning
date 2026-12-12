import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { QUILL_CLIP_STATES } from '../extensions/castleTale/useCastleNpcs';
import { ASSET_MANIFEST, getAssetManifestEntry } from './manifest';

/**
 * LAI-16 (`docs/assets/ASSET-ADOPTION-REPORT.md` section 5): every clip the bundled catalogue
 * declares is really authored in the file it names. `manifest.test.ts` checks the names against
 * the vocabulary only. A declared clip the file lacks never plays, and nothing warns: the
 * location engine leaves the NPC frozen (`createLocationEngine.ts` `loopIdle`) and the NPC
 * animator falls back silently. So the declaration must match the file.
 */
const PUBLIC_DIR = resolve(process.cwd(), 'public');
const GLB_MAGIC = 0x46546c67; // "glTF"
const JSON_CHUNK = 0x4e4f534a; // "JSON"

interface GltfDocument {
  animations?: { name?: string }[];
}

/** The glTF JSON of a `.gltf` file, or of a `.glb` file's first (JSON) chunk. */
function readGltfDocument(bytes: Buffer, url: string): GltfDocument {
  if (!url.endsWith('.glb')) return JSON.parse(bytes.toString('utf8')) as GltfDocument;
  if (bytes.readUInt32LE(0) !== GLB_MAGIC) throw new Error(`${url} is not a GLB`);
  const length = bytes.readUInt32LE(12);
  if (bytes.readUInt32LE(16) !== JSON_CHUNK) throw new Error(`${url} has no JSON chunk first`);
  return JSON.parse(bytes.subarray(20, 20 + length).toString('utf8')) as GltfDocument;
}

function authoredClips(url: string): string[] {
  const bytes = readFileSync(join(PUBLIC_DIR, url.replace(/^\//, '')));
  return (readGltfDocument(bytes, url).animations ?? []).map((clip) => clip.name ?? '');
}

describe('bundled clip declarations', () => {
  it('reads animation names from both file formats', () => {
    // npc-pip is a .gltf with clips; foliage-tree is an imported .glb without any.
    expect(authoredClips(getAssetManifestEntry('npc-pip').url)).toContain('Idle');
    expect(getAssetManifestEntry('foliage-tree').url).toMatch(/\.glb$/);
    expect(authoredClips(getAssetManifestEntry('foliage-tree').url)).toEqual([]);
  });

  it('declares only clips the file really authors', () => {
    const missing = ASSET_MANIFEST.flatMap((entry) => {
      const authored = new Set(authoredClips(entry.url));
      return entry.clips.filter((clip) => !authored.has(clip)).map((clip) => `${entry.id}:${clip}`);
    });
    expect(missing).toEqual([]);
  });

  it("gives Quill every clip the castle's scripted gestures play", () => {
    const declared: readonly string[] = getAssetManifestEntry('npc-quill').clips;
    expect(Object.keys(QUILL_CLIP_STATES).filter((clip) => !declared.includes(clip))).toEqual([]);
  });
});
