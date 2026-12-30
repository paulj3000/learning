import { describe, expect, it } from 'vitest';
import { pendingLook } from './previewLook';
import type { AvatarOptions } from './avatarOptions';
import type { ServedAppearance } from '../npc-manager/engine/servedAppearance';

const BASE: ServedAppearance = {
  key: 'fox',
  baseRef: 'ada@1',
  rig: {
    key: 'lai-humanoid',
    version: 1,
    joints: {},
    sockets: {},
    socketOffsets: {},
    clips: { required: [], optional: [], names: {}, libraryRef: null },
  },
  parts: [{ slot: 'hat', key: 'none', kind: 'COLOUR', ref: null, colour: '#000000', socket: null }],
};

const OPTIONS: AvatarOptions = {
  slots: [
    {
      slot: 'hat',
      defaultKey: 'none',
      options: [
        { key: 'none', label: 'No hat', locked: false, lockedHint: null, part: null },
        {
          key: 'sun',
          label: 'Sun hat',
          locked: false,
          lockedHint: null,
          part: { kind: 'MESH', ref: 'hat@1', colour: null, socket: 'head' },
        },
        {
          key: 'crown',
          label: 'Crown',
          locked: true,
          lockedHint: 'Finish the story',
          part: { kind: 'MESH', ref: 'crown@1', colour: null, socket: 'head' },
        },
      ],
    },
    {
      slot: 'top',
      defaultKey: 'plain',
      options: [{ key: 'plain', label: 'Plain', locked: false, lockedHint: null, part: null }],
    },
  ],
};

describe('pendingLook', () => {
  it('swaps the chosen slot for the option part and leaves the base untouched', () => {
    const look = pendingLook(BASE, OPTIONS, { hat: 'sun' });
    expect(look.parts).toEqual([
      { slot: 'hat', key: 'sun', kind: 'MESH', ref: 'hat@1', colour: null, socket: 'head' },
    ]);
    expect(BASE.parts[0].key).toBe('none');
  });

  it('keeps the base for an option without part data, a locked option or an unknown key', () => {
    for (const hat of ['none', 'crown', 'missing']) {
      expect(pendingLook(BASE, OPTIONS, { hat }).parts).toEqual(BASE.parts);
    }
  });

  it('adds a part for a slot the base does not show yet, and ignores empty choices', () => {
    const withTop: AvatarOptions = {
      slots: [
        ...OPTIONS.slots,
        {
          slot: 'face',
          defaultKey: 'a',
          options: [
            {
              key: 'a',
              label: 'A',
              locked: false,
              lockedHint: null,
              part: { kind: 'COLOUR', ref: null, colour: '#ffcc00', socket: null },
            },
          ],
        },
      ],
    };
    const look = pendingLook(BASE, withTop, { face: 'a' });
    expect(look.parts.map((p) => p.slot).sort()).toEqual(['face', 'hat']);
    expect(pendingLook(BASE, withTop, {}).parts).toEqual(BASE.parts);
  });
});
