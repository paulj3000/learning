import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CAE-02 "centralized": characters are built, animated and disposed in one place. This reads the
 * source (comments stripped) and fails when a new file makes its own character animator or mixer,
 * or a second caller builds an NPC runtime or a player avatar. A new exception must be added to
 * the lists below on purpose, with a reason.
 */
const SRC = join(__dirname, '..', '..', '..');

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name === 'node_modules') continue;
      sources(path, out);
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      out.push(path);
    }
  }
  return out;
}

function code(path: string): string {
  return readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

const files = sources(SRC).map((path) => ({ path: relative(SRC, path), text: code(path) }));
const using = (pattern: RegExp) => files.filter((f) => pattern.test(f.text)).map((f) => f.path);

describe('character code is centralized', () => {
  it('only the engine, the player avatar and named exceptions make animators or mixers', () => {
    expect(using(/\bnew AnimationMixer\(/).sort()).toEqual([
      'features/island-map/three/extensions/regionPlay/regionPlayScene.ts', // a chest prop, not a character
      // Props and collectibles (not characters) keep their idle mixer here. The manifest NPCs
      // use it only on the flag-off path; with the flag on they go through buildCharacter (see
      // manifestNpcCharacter.engine.test.ts). Owner decision 12 keeps the flag off by default.
      'features/island-map/three/runtime/createLocationEngine.ts',
      'features/island-map/three/sandboxScene.ts', // the developer sandbox's single demo NPC
      'features/npc-manager/animation/npcAnimator.ts', // the one animator
    ]);
    expect(using(/(?<!function )\bcreateNpcAnimator\(/).sort()).toEqual([
      'features/island-map/three/playerAvatar.ts', // the flag-off path and the placeholder
      'features/npc-manager/engine/characterInstance.ts', // the flag-on path, for NPCs and the player
      'features/npc-manager/engine/createNpcRuntime.ts', // the flag-off path and the placeholder
    ]);
  });

  it('one host builds every NPC scene and one engine builds the player avatar', () => {
    expect(using(/(?<!function )\bcreateNpcRuntime\(/)).toEqual([
      'features/npc-manager/host/useNpcSceneHost.tsx',
    ]);
    expect(using(/(?<!function )\bcreatePlayerAvatar\(/)).toEqual([
      'features/island-map/three/runtime/createLocationEngine.ts',
    ]);
  });

  it('NPCs and the player share one character builder', () => {
    expect(using(/\bbuildCharacter\(/).sort()).toEqual([
      'features/island-map/three/playerAvatar.ts',
      'features/island-map/three/runtime/createLocationEngine.ts', // the manifest NPCs
      'features/npc-manager/engine/createNpcRuntime.ts',
      'features/npc-manager/engine/npcCharacter.ts',
      'features/npc-manager/preview/mountCharacterPreview.ts', // the admin and picker preview
    ]);
  });

  it('realms do not import the loader or animator of a character directly', () => {
    const realm = files.filter(
      (f) => f.path.startsWith('features/island-map/three/') && !f.path.includes('/assets/'),
    );
    const offenders = realm
      .filter((f) =>
        /npc-manager\/(animation|engine\/characterInstance|api\/npcModelLoader)/.test(f.text),
      )
      .map((f) => f.path)
      .sort();
    // playerAvatar is the player's own renderer; the rest of the realm code stays out.
    expect(offenders).toEqual(['features/island-map/three/playerAvatar.ts']);
  });
});
