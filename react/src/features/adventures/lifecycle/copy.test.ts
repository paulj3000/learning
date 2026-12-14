import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENTRY_COPY, entrySpeechLines } from './copy';

/**
 * LAI-ADV-LIFECYCLE-01b: the entry dialog's narration. Django seeds the same lines (ids and texts)
 * from `lai/apps/speech/adventure_entry_speech.json` (LAI-ADV-LIFECYCLE-01a); a line the server
 * does not have is a 404 and silence for a Sprout.
 */
const SERVER_LINES = resolve(process.cwd(), '../lai/apps/speech/adventure_entry_speech.json');

describe('the adventure entry narration lines', () => {
  // The server file arrives with LAI-ADV-LIFECYCLE-01a (#490); until both are on one branch there
  // is nothing to compare, and once they are this runs on every build.
  it.skipIf(!existsSync(SERVER_LINES))(
    'match lai/apps/speech/adventure_entry_speech.json exactly',
    () => {
      const server = JSON.parse(readFileSync(SERVER_LINES, 'utf-8')) as {
        lines: { id: string; text: string }[];
      };
      expect(server.lines).toEqual(entrySpeechLines());
    },
  );

  it('use ids Django accepts for a speech line (lowercase words joined by hyphens)', () => {
    for (const line of entrySpeechLines()) {
      expect(line.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('are unique, and the copy has no em dashes', () => {
    const lines = entrySpeechLines();
    expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
    for (const value of Object.values(ENTRY_COPY)) {
      const text = typeof value === 'function' ? value('The Moonlight Bridge') : value;
      expect(text).not.toContain('—');
    }
  });
});
