import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CHARACTER_ANIMATION_FALLBACKS,
  CHARACTER_ANIMATION_STATES,
  CHARACTER_LOOPING_STATES,
} from './vocabulary';

/**
 * The mirror test the animation-vocabulary doc names: the client's 18 states, looping set and
 * fallback chains must equal `lai/apps/characters/vocabulary.py`, read as text so no Python runs.
 */
const PY = readFileSync(resolve(__dirname, '../../../lai/apps/characters/vocabulary.py'), 'utf8');

function tuple(name: string): string[] {
  const match = new RegExp(`${name}\\s*=\\s*\\(([^)]*)\\)`).exec(PY);
  if (!match) throw new Error(`${name} not found in vocabulary.py`);
  return [...match[1]!.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]!);
}

describe('CAE animation vocabulary mirror', () => {
  it('has the same 18 states in the same order', () => {
    const server = [...tuple('EXISTING_STATES'), ...tuple('NEW_STATES')];
    expect(server).toHaveLength(18);
    expect([...CHARACTER_ANIMATION_STATES]).toEqual(server);
  });

  it('loops the same states', () => {
    const block = /LOOPING_STATES\s*=\s*frozenset\(\{([^}]*)\}\)/.exec(PY)!;
    const server = [...block[1]!.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]!).sort();
    expect([...CHARACTER_LOOPING_STATES].sort()).toEqual(server);
  });

  it('has the same fallback chain for every state', () => {
    const body = /FALLBACKS[^=]*=\s*\{([\s\S]*?)\n\}/.exec(PY)![1]!;
    const server: Record<string, string[]> = {};
    for (const line of body.split('\n')) {
      const row = /"([a-z_]+)":\s*\(([^)]*)\)/.exec(line);
      if (row) server[row[1]!] = [...row[2]!.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]!);
    }
    expect(Object.keys(server).sort()).toEqual([...CHARACTER_ANIMATION_STATES].sort());
    for (const state of CHARACTER_ANIMATION_STATES) {
      expect([...CHARACTER_ANIMATION_FALLBACKS[state]]).toEqual(server[state]);
    }
  });
});
