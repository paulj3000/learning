import { describe, expect, it } from 'vitest';
import { parseAvatarOptions } from './avatarOptions';

const answer = (part: unknown) => ({
  slots: [
    {
      slot: 'hat',
      defaultKey: 'none',
      options: [
        { key: 'none', label: 'No hat', locked: false },
        { key: 'sun', label: 'Sun hat', locked: false, part },
      ],
    },
  ],
});

describe('option part data (optional, read-only)', () => {
  it('keeps a well-formed part and treats an older server as having none', () => {
    const parsed = parseAvatarOptions(
      answer({ kind: 'MESH', ref: 'asset-1', colour: null, socket: 'head' }),
    );
    const [none, sun] = parsed!.slots[0].options;
    expect(none.part).toBeNull();
    expect(sun.part).toEqual({ kind: 'MESH', ref: 'asset-1', colour: null, socket: 'head' });
  });

  it('drops a part with an unknown kind or a bad shape without dropping the option', () => {
    for (const bad of [{ kind: 'NOPE' }, 'x', 7, [], { ref: 'a' }]) {
      const sun = parseAvatarOptions(answer(bad))!.slots[0].options[1];
      expect(sun.key).toBe('sun');
      expect(sun.part).toBeNull();
    }
  });
});
